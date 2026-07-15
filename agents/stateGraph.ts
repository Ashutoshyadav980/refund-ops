import { AgentState, Customer, Order, ReasoningLog, Message } from '../types';
import { searchCustomer, searchOrder } from '../tools/crm';
import { loadRefundPolicy } from '../tools/policy';
import { validateRefundRules } from '../tools/validator';

// Standard helper to calculate execution time
const getDuration = (start: number) => Date.now() - start;

// Helper to generate a unique log ID
const generateLogId = () => Math.random().toString(36).substring(2, 9);

// Simple helper to extract regex matches on the server-side
function regexExtract(text: string) {
  const emailRegex = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
  const orderRegex = /(?:ORD-)?(?:#)?(10\d{2})\b/gi;
  const phoneRegex = /\+?1?[-.\s]??\(?\d{3}\)?[-.\s]??\d{3}[-.\s]??\d{4}/g;

  const emails = text.match(emailRegex);
  const orders = text.match(orderRegex);
  const phones = text.match(phoneRegex);

  let orderId = undefined;
  if (orders && orders.length > 0) {
    // Extract numeric order part
    const match = orders[0].match(/\d+/);
    if (match) {
      orderId = `ORD-${match[0]}`;
    }
  }

  return {
    email: emails ? emails[0] : undefined,
    phone: phones ? phones[0] : undefined,
    orderId,
  };
}

// Function to call OpenAI API directly if API key is provided
async function callOpenAI(
  systemPrompt: string,
  userPrompt: string,
  apiKey: string
): Promise<string> {
  try {
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: 'gpt-4o-mini',
        messages: [
          { role: 'system', content: systemPrompt },
          { role: 'user', content: userPrompt },
        ],
        temperature: 0.2,
      }),
    });

    if (!response.ok) {
      const errText = await response.text();
      throw new Error(`OpenAI API error: ${response.status} - ${errText}`);
    }

    const json = await response.json();
    return json.choices[0].message.content || '';
  } catch (error) {
    console.error('Error calling OpenAI:', error);
    throw error;
  }
}

// Orchestrator class running the State Graph
export class SupportAgentGraph {
  private state: AgentState;
  private onStateUpdate: (event: { type: 'log' | 'token' | 'end'; data: any }) => void;

  constructor(
    userMessage: string,
    history: Message[],
    onStateUpdate: (event: { type: 'log' | 'token' | 'end'; data: any }) => void
  ) {
    this.state = {
      messages: [...history, { role: 'user', content: userMessage }],
      userMessage,
      extractedIntent: {},
      customer: null,
      order: null,
      refundPolicy: '',
      validationResults: null,
      decision: 'undecided',
      reason: '',
      logs: [],
      currentStep: 'idle',
      response: '',
    };
    this.onStateUpdate = onStateUpdate;
  }

  // Add log to state and emit SSE event
  private emitLog(
    step: ReasoningLog['step'],
    status: ReasoningLog['status'],
    message: string,
    data?: any,
    durationMs?: number
  ) {
    const log: ReasoningLog = {
      id: generateLogId(),
      step,
      status,
      message,
      data,
      durationMs,
      timestamp: new Date().toISOString(),
    };
    this.state.logs.push(log);
    this.state.currentStep = step;
    this.onStateUpdate({ type: 'log', data: { log, state: this.getPublicState() } });
  }

  // Get subset of state to prevent circular/huge updates over SSE
  private getPublicState() {
    return {
      extractedIntent: this.state.extractedIntent,
      customerId: this.state.customer?.id,
      customerName: this.state.customer?.name,
      orderId: this.state.order?.orderId,
      customer: this.state.customer,
      order: this.state.order,
      validationResults: this.state.validationResults,
      decision: this.state.decision,
      reason: this.state.reason,
      currentStep: this.state.currentStep,
    };
  }

  // Run the state graph
  public async run() {
    const apiKey = process.env.OPENAI_API_KEY;
    const isMock = !apiKey;

    // --- NODE 1: INTENT EXTRACTION ---
    const startIntent = Date.now();
    this.emitLog('intent_extraction', 'pending', 'Analyzing customer message for intent and entities...');
    
    // Artificial delay to show dashboard steps
    await new Promise((r) => setTimeout(r, 700));

    let email: string | undefined;
    let phone: string | undefined;
    let orderId: string | undefined;

    if (isMock) {
      // High-fidelity regex extraction
      const extracted = regexExtract(this.state.userMessage);
      email = extracted.email;
      phone = extracted.phone;
      orderId = extracted.orderId;
      
      // Fallback heuristics: If specific keywords match standard scenarios
      const text = this.state.userMessage.toLowerCase();
      if (!orderId) {
        if (text.includes('10 days ago') || text.includes('damaged product')) {
          orderId = 'ORD-1001'; // Alice Smith (damaged headphones)
        } else if (text.includes('65 days ago') || text.includes('office chair')) {
          orderId = 'ORD-1002'; // Bob Jones (outside 30 days window)
        } else if (text.includes('gift card') || text.includes('starbucks')) {
          orderId = 'ORD-1003'; // Charlie Brown (gift card) or ORD-1013
        } else if (text.includes('already received') || text.includes('duplicate')) {
          orderId = 'ORD-1004'; // David Miller (already refunded)
        }
      }
    } else {
      // Use OpenAI LLM to parse
      try {
        const systemPrompt = `You are an intent extraction API. Analyze the customer's support request and extract the following entity fields:
- email: string or null
- phone: string or null
- orderId: string or null (in format ORD-XXXX or raw numbers, convert raw numbers to ORD-XXXX, e.g. "1005" -> "ORD-1005")
- issueType: string (e.g. "refund_request", "delivery_delay", "other")

Return ONLY a valid JSON object matching this schema. Do not include markdown wraps like \`\`\`json.`;
        
        const resJsonText = await callOpenAI(systemPrompt, this.state.userMessage, apiKey);
        const parsed = JSON.parse(resJsonText.trim());
        email = parsed.email || undefined;
        phone = parsed.phone || undefined;
        orderId = parsed.orderId || undefined;
      } catch (err) {
        console.error('LLM Intent Extraction failed, falling back to regex:', err);
        const extracted = regexExtract(this.state.userMessage);
        email = extracted.email;
        phone = extracted.phone;
        orderId = extracted.orderId;
      }
    }

    this.state.extractedIntent = { email, phone, orderId, issueType: 'refund_request' };
    this.state.orderId = orderId;
    
    this.emitLog(
      'intent_extraction',
      'success',
      `Intent analysis complete. Extracted Order ID: ${orderId || 'None'}, Email: ${email || 'None'}`,
      this.state.extractedIntent,
      getDuration(startIntent)
    );

    // --- NODE 2: CUSTOMER LOOKUP ---
    const startCustomer = Date.now();
    this.emitLog('customer_lookup', 'pending', 'Searching CRM database for customer record...');
    await new Promise((r) => setTimeout(r, 800));

    let customer: Customer | null = null;
    if (orderId || email || phone) {
      customer = await searchCustomer({ orderId, email, phone });
    }

    if (customer) {
      this.state.customer = customer;
      this.state.customerId = customer.id;
      this.state.customerName = customer.name;
      this.emitLog(
        'customer_lookup',
        'success',
        `Customer profile found: ${customer.name} (${customer.id})`,
        { id: customer.id, name: customer.name, email: customer.email },
        getDuration(startCustomer)
      );
    } else {
      this.emitLog(
        'customer_lookup',
        'failed',
        'Customer search failed. Unable to identify customer profile from query details.',
        undefined,
        getDuration(startCustomer)
      );
    }

    // --- NODE 3: ORDER LOOKUP ---
    const startOrder = Date.now();
    this.emitLog('order_lookup', 'pending', 'Searching database for target order information...');
    await new Promise((r) => setTimeout(r, 700));

    let order: Order | null = null;
    if (orderId) {
      order = await searchOrder(orderId);
    } else if (this.state.customer && this.state.customer.orders.length > 0) {
      // Fallback: Use the customer's most recent order
      order = this.state.customer.orders[0];
      this.state.orderId = order.orderId;
    }

    if (order) {
      this.state.order = order;
      this.emitLog(
        'order_lookup',
        'success',
        `Order details retrieved: ${order.orderId} - ${order.productName} ($${order.price})`,
        order,
        getDuration(startOrder)
      );
    } else {
      this.emitLog(
        'order_lookup',
        'failed',
        'Order lookup failed. No order records match the criteria.',
        undefined,
        getDuration(startOrder)
      );
    }

    // --- NODE 4: POLICY LOAD ---
    const startPolicy = Date.now();
    this.emitLog('policy_load', 'pending', 'Loading official e-commerce refund policy guidelines...');
    await new Promise((r) => setTimeout(r, 600));

    const policy = await loadRefundPolicy();
    this.state.refundPolicy = policy;
    
    this.emitLog(
      'policy_load',
      'success',
      'Refund policy successfully loaded into context window memory.',
      { policySnippet: policy.substring(0, 150) + '...' },
      getDuration(startPolicy)
    );

    // --- NODE 5: RULES VALIDATION ---
    const startValidation = Date.now();
    this.emitLog('rules_validation', 'pending', 'Evaluating order details against refund rules checklist...');
    await new Promise((r) => setTimeout(r, 900));

    if (this.state.order && this.state.customer) {
      const validation = await validateRefundRules(this.state.order, policy, this.state.customer);
      this.state.validationResults = validation;
      
      this.emitLog(
        'rules_validation',
        'success',
        validation.isEligible 
          ? 'Validation checks complete. Request satisfies all policy criteria.'
          : `Validation checks complete. Violations detected: ${validation.reason}`,
        validation,
        getDuration(startValidation)
      );
    } else {
      this.state.validationResults = {
        isEligible: false,
        checks: {
          within30Days: false,
          isDelivered: false,
          notUsed: false,
          notGiftCard: false,
          notDigital: false,
          notAlreadyRefunded: false,
          isPaid: false,
          issueEligible: false,
        },
        reason: 'Refund checks failed: Missing customer or order record in memory.',
      };
      this.emitLog(
        'rules_validation',
        'failed',
        'Validation failed: Order or Customer details not available in agent state.',
        undefined,
        getDuration(startValidation)
      );
    }

    // --- NODE 6: DECISION ---
    const startDecision = Date.now();
    this.emitLog('decision', 'pending', 'Finalizing refund authorization decision...');
    await new Promise((r) => setTimeout(r, 800));

    if (this.state.validationResults?.isEligible) {
      this.state.decision = 'approved';
      this.state.reason = 'All checks passed.';
      this.emitLog(
        'decision',
        'success',
        'Refund request APPROVED. Refunding payment status in CRM.',
        { decision: 'APPROVED' },
        getDuration(startDecision)
      );
    } else {
      this.state.decision = 'rejected';
      this.state.reason = this.state.validationResults?.reason || 'Validation check failure.';
      this.emitLog(
        'decision',
        'success',
        `Refund request REJECTED. Reason: ${this.state.reason}`,
        { decision: 'REJECTED', reason: this.state.reason },
        getDuration(startDecision)
      );
    }

    // --- NODE 7: RESPONSE GENERATION ---
    const startResponse = Date.now();
    this.emitLog('response_generation', 'pending', 'Formulating customer response message...');

    let finalResponseText = '';

    if (isMock) {
      await new Promise((r) => setTimeout(r, 600));
      // Construct premium responses tailored to each demo scenario
      const customerName = this.state.customer?.name || 'Customer';
      if (this.state.decision === 'approved') {
        const orderId = this.state.order?.orderId || 'your order';
        const product = this.state.order?.productName || 'product';
        finalResponseText = `Dear ${customerName},

I have reviewed your request regarding your order **${orderId}** (${product}). 

According to our CRM record, the order was delivered within the 30-day refund window, and the product was reported as damaged/defective upon arrival. Therefore, I am happy to inform you that your refund has been **APPROVED**! 

The refund of **$${this.state.order?.price.toFixed(2)}** has been initiated back to your original payment method. You should see the credit reflect in your account in 3-5 business days. We apologize for any inconvenience caused.

Is there anything else I can assist you with today?`;
      } else {
        const orderId = this.state.order?.orderId || 'your order';
        const product = this.state.order?.productName || 'product';
        const denialReason = this.state.reason;

        // Customise wording slightly based on scenario
        let explanation = 'Your request does not satisfy our refund policy conditions.';
        if (denialReason.includes('outside the 30-day refund window')) {
          explanation = `Our records show that order **${orderId}** was purchased more than 30 days ago. Under Section 1 of our Refund Policy, refunds are strictly limited to the first 30 days from the purchase date.`;
        } else if (denialReason.includes('gift cards are non-refundable')) {
          explanation = `Our records show that order **${orderId}** consists of a Gift Card (${product}). According to Section 4 of our Refund Policy, gift cards are final sale and strictly non-refundable under any circumstance.`;
        } else if (denialReason.includes('order has already been refunded')) {
          explanation = `Our records show that a refund has already been processed for order **${orderId}** on ${new Date(this.state.order?.previousRefund.date || '').toLocaleDateString()}. We cannot process duplicate refund requests for the same purchase.`;
        } else if (denialReason.includes('digital products are non-refundable')) {
          explanation = `Our records show that order **${orderId}** is a digital product (${product}). Under Section 4 of our Refund Policy, digital goods and software download subscriptions are non-refundable.`;
        } else if (denialReason.includes('used products cannot be refunded')) {
          explanation = `According to our policy, products must be in their original, unused condition to qualify for a return. Since the item was marked as used in the return inspection, we are unable to approve a refund.`;
        } else if (denialReason.includes('not been delivered yet')) {
          explanation = `Your order **${orderId}** is currently in transit (shipping status: shipped). Under Section 2 of our policy, a refund cannot be initiated until the item has been delivered and inspected.`;
        }

        finalResponseText = `Dear ${customerName},

I have reviewed your refund request for order **${orderId}** (${product}). 

Unfortunately, I am unable to approve a refund at this time. 

**Reason for Denial:**
${explanation}

Every decision I make must strictly comply with our e-commerce refund policy guidelines. If you believe this is an error or have additional details, please let me know. Let me know if there's anything else I can help you with.`;
      }
    } else {
      // Call OpenAI to formulate the response
      try {
        const promptContext = `
Customer Name: ${this.state.customer?.name || 'Customer'}
Customer Email: ${this.state.customer?.email || 'N/A'}
Order ID: ${this.state.order?.orderId || 'N/A'}
Product Name: ${this.state.order?.productName || 'N/A'}
Product Type: ${this.state.order?.productType || 'N/A'}
Price: $${this.state.order?.price.toFixed(2) || '0.00'}
Decision: ${this.state.decision.toUpperCase()}
Denial Reason (if rejected): ${this.state.reason}
Checks Performed: ${JSON.stringify(this.state.validationResults?.checks || {})}
Refund Policy Text:
${policy}
        `;

        const systemPrompt = `You are a professional, helpful customer support agent for an e-commerce platform. Formulate a response to the customer regarding their refund request based on the provided customer context, the final decision (APPROVED or REJECTED), and the refund policy guidelines.
If the refund is APPROVED, explain that the refund has been initiated, mention the amount, and apologise for the trouble.
If the refund is REJECTED, be extremely polite, explain clearly that it has been denied and detail the reason matching the refund policy. Do not refer to internal JSON details, refer to the customer's order history and the policy sections. Always keep a professional support tone.`;

        finalResponseText = await callOpenAI(systemPrompt, promptContext, apiKey);
      } catch (err) {
        console.error('LLM Response formulation failed, using local template:', err);
        finalResponseText = `I apologize, I encountered a connection issue, but your request has been ${this.state.decision.toUpperCase()} because of: ${this.state.reason}`;
      }
    }

    this.emitLog(
      'response_generation',
      'success',
      'Response formulation complete. Ready to stream output.',
      { textLength: finalResponseText.length },
      getDuration(startResponse)
    );

    // Stream the final response text token by token (mimicking dynamic streaming)
    const tokens = finalResponseText.split(/(\s+)/); // split by words/spaces to feel natural
    for (const token of tokens) {
      this.state.response += token;
      this.onStateUpdate({ type: 'token', data: { token } });
      await new Promise((r) => setTimeout(r, 12)); // natural reading speed
    }

    // Terminate stream
    this.onStateUpdate({ type: 'end', data: { state: this.state } });
  }
}
