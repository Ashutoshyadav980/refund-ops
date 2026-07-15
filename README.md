# RefundOps | AI E-Commerce Support Agent & Operations Console

**RefundOps** is a production-ready, fully functional vertical slice of an AI Customer Support Agent that processes or denies e-commerce refund requests based on customer history and business policies. 

Built using **Next.js 15 (App Router)**, **TypeScript**, **Tailwind CSS**, and **LangGraph**, it showcases an end-to-end agentic workflow. It features a ChatGPT-style support chat for customers and an internal Clerk/Stripe-inspired Operations Console for developers and support managers to inspect real-time agent reasoning, timelines, and JSON tool call payloads.

---

## 🚀 Key Features

*   **Inbox Interface (Zendesk-Style):** A conversational workspace with quick-preset chips to trigger test scenarios, coupled with a **live CRM Sidebar** that inspects customer profile data, requested order specifications, and validation checklists.
*   **Operations Console (Stripe-Style):** 
    *   **Analytics Header:** Tracks ticket volumes, approval ratios, and average latency.
    *   **Execution Registry:** A searchable registry to filter tickets by status (**All / Approved / Rejected**) and search by name, customer ID, or order number.
    *   **Audit Inspector:** Visual node timelines showing timings for each step and **interactive tool call boxes** displaying raw JSON inputs/outputs.
*   **LangGraph State Graph Backend:** Orchestrated in TypeScript using 7 state nodes. If an `OPENAI_API_KEY` is present, it uses GPT-4o-mini to extract intent and generate responses. If not, it falls back to a deterministic, high-fidelity **Agent Simulator** that mimics the exact node transitions, timing delays, and database lookups.
*   **SSE Streaming:** Streams logs, parameters, and response tokens via Server-Sent Events (SSE) for zero-lag UI updates.

---

## 🛠️ Technology Stack

*   **Framework:** Next.js 15 (App Router, Server Actions)
*   **Language:** React 19, TypeScript
*   **Styling:** Tailwind CSS (v4), Glassmorphism, Custom Animations
*   **Icons:** Lucide React
*   **Agent Engine:** Custom LangGraph State Graph orchestrator

---

## 📂 Folder Structure

```
refund-ops/
├── agents/
│   └── stateGraph.ts       # LangGraph state graph nodes & runner
├── app/
│   ├── api/
│   │   └── chat/
│   │       └── route.ts    # SSE streaming chat endpoint
│   ├── globals.css         # Styling system & animation declarations
│   ├── layout.tsx          # Fonts & global dark theme setups
│   └── page.tsx            # Main tabbed workspace manager
├── components/
│   ├── AdminDashboard.tsx  # Registry table, latency metrics, and JSON inspector
│   └── ChatInterface.tsx   # Chat bubble dialog & live Customer CRM Sidebar
├── data/
│   ├── crm_database.json   # Mock CRM Database (15 customer profiles)
│   └── refund_policy.md    # Strict e-commerce refund markdown rules
├── tools/
│   ├── crm.ts              # CRM query tools (Customer and Order searchers)
│   ├── policy.ts           # Policy document loader tool
│   └── validator.ts        # Business compliance validation tool
├── types/
│   └── index.ts            # Types for logs, checklists, CRM, and states
```

---

## ⚙️ Installation & Running Locally

### 1. Clone the project and navigate to the folder:
```bash
cd ai-chatbot
```

### 2. Install dependencies:
```bash
npm install
```

### 3. (Optional) Set up Environment Variables:
Create a `.env.local` file at the root:
```env
OPENAI_API_KEY=your_openai_api_key_here
```
*(Note: If no API key is specified, the application automatically runs in Simulator mode, executing the exact tool calls and timelines with no keys required.)*

### 4. Build the Webpack production bundle:
```bash
npm run build
```

### 5. Launch the production server:
```bash
npm run start
```
Open **[http://localhost:3000](http://localhost:3000)** in your browser.

---

## 🧪 Demo Scenarios to Verify

Use the quick preset chips in the chat window to execute the mandatory evaluation scenarios:

1. **Scenario 1: Approved**
   *   *Input:* `"I received a damaged product 10 days ago."`
   *   *Result:* Refund Approved. (ORD-1001 is inside the 30-day window, delivered, paid, physical type, and marked as defective).
2. **Scenario 2: Denied (Out of Window)**
   *   *Input:* `"I purchased this product 65 days ago."`
   *   *Result:* Refund Denied. (ORD-1002 was purchased 65 days ago, violating the 30-day policy limit).
3. **Scenario 3: Denied (Gift Card)**
   *   *Input:* `"I want to refund my gift card."`
   *   *Result:* Refund Denied. (ORD-1003 is a Gift Card, which is strictly non-refundable).
4. **Scenario 4: Denied (Duplicate)**
   *   *Input:* `"I already received a refund."`
   *   *Result:* Refund Denied. (ORD-1004 payment status is already `refunded` in the CRM database).
