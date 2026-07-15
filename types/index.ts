export interface Message {
  role: 'user' | 'assistant';
  content: string;
}

export interface PreviousRefund {
  refunded: boolean;
  date: string | null;
}

export interface Order {
  orderId: string;
  purchaseDate: string; // ISO String
  deliveryStatus: 'delivered' | 'shipped' | 'processing' | 'pending';
  productName: string;
  productType: 'physical' | 'digital' | 'giftcard';
  price: number;
  isUsed: boolean;
  paymentStatus: 'paid' | 'refunded' | 'pending';
  previousRefund: PreviousRefund;
  description: string;
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  address: string;
  orders: Order[];
}

export interface ReasoningLog {
  id: string;
  step: 'intent_extraction' | 'customer_lookup' | 'order_lookup' | 'policy_load' | 'rules_validation' | 'decision' | 'response_generation';
  status: 'pending' | 'success' | 'failed';
  message: string;
  data?: any;
  durationMs?: number;
  timestamp: string;
}

export interface RuleChecks {
  within30Days: boolean;
  isDelivered: boolean;
  notUsed: boolean;
  notGiftCard: boolean;
  notDigital: boolean;
  notAlreadyRefunded: boolean;
  isPaid: boolean;
  issueEligible: boolean;
}

export interface ValidationResults {
  isEligible: boolean;
  checks: RuleChecks;
  reason: string;
}

export interface AgentState {
  messages: Message[];
  userMessage: string;
  extractedIntent: {
    email?: string;
    phone?: string;
    orderId?: string;
    issueType?: string;
  };
  customerId?: string;
  customerName?: string;
  orderId?: string;
  customer: Customer | null;
  order: Order | null;
  refundPolicy: string;
  validationResults: ValidationResults | null;
  decision: 'approved' | 'rejected' | 'undecided';
  reason: string;
  logs: ReasoningLog[];
  currentStep: string;
  response: string;
}

export interface ExecutionRecord {
  id: string;
  customerName: string;
  customerId: string;
  orderId: string;
  userMessage: string;
  decision: 'approved' | 'rejected' | 'undecided';
  reason: string;
  timestamp: string;
  durationMs: number;
  logs: ReasoningLog[];
  customer: Customer | null;
  order: Order | null;
  validationResults: ValidationResults | null;
}
