'use client';

import React, { useState, useEffect } from 'react';
import { Bot, Inbox, Terminal } from 'lucide-react';
import ChatInterface from '../components/ChatInterface';
import AdminDashboard from '../components/AdminDashboard';
import { Message, ReasoningLog, ValidationResults, Customer, Order, ExecutionRecord } from '../types';

export default function Home() {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [userEmail, setUserEmail] = useState<string>('');

  const [activeTab, setActiveTab] = useState<'inbox' | 'operations'>('inbox');
  const [messages, setMessages] = useState<Message[]>([]);
  const [validationResults, setValidationResults] = useState<ValidationResults | null>(null);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [order, setOrder] = useState<Order | null>(null);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' } | null>(null);

  // Persistent registry history across session
  const [history, setHistory] = useState<ExecutionRecord[]>([]);
  const [activeRecord, setActiveRecord] = useState<ExecutionRecord | null>(null);

  // Check auth session on mount
  useEffect(() => {
    const loggedIn = localStorage.getItem('isLoggedIn') === 'true';
    if (!loggedIn) {
      window.location.href = '/login';
    } else {
      setIsAuthenticated(true);
      setUserEmail(localStorage.getItem('userEmail') || '');
    }
  }, []);

  const showToast = (message: string, type: 'success' | 'error') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4000);
  };

  const handleSendMessage = async (text: string) => {
    if (isProcessing) return;

    // 1. Reset current active details from previous run
    setValidationResults(null);
    setCustomer(null);
    setOrder(null);
    
    // Set a dummy active record for real-time visualization of the pending run
    setActiveRecord({
      id: 'TX-PENDING',
      customerName: 'Awaiting Lookup...',
      customerId: 'N/A',
      orderId: 'N/A',
      userMessage: text,
      decision: 'undecided',
      reason: '',
      timestamp: new Date().toISOString(),
      durationMs: 0,
      logs: [],
      customer: null,
      order: null,
      validationResults: null
    });

    // 2. Append User Message
    const updatedMessages: Message[] = [...messages, { role: 'user', content: text }];
    setMessages(updatedMessages);
    setIsProcessing(true);

    const finalState: {
      customer: Customer | null;
      order: Order | null;
      validationResults: ValidationResults | null;
      decision: 'approved' | 'rejected' | 'undecided';
      reason: string;
      logs: ReasoningLog[];
    } = {
      customer: null,
      order: null,
      validationResults: null,
      decision: 'undecided',
      reason: '',
      logs: [],
    };

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          message: text,
          history: messages,
        }),
      });

      if (!response.ok) {
        throw new Error(`Server returned status code: ${response.status}`);
      }

      const reader = response.body?.getReader();
      if (!reader) {
        throw new Error('Failed to initialize streaming response body reader.');
      }

      const decoder = new TextDecoder();
      let buffer = '';
      let accumulatedResponse = '';

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const parts = buffer.split('\n\n');
        buffer = parts.pop() || '';

        for (const part of parts) {
          if (!part.trim()) continue;

          const eventMatch = part.match(/^event:\s*(.*)$/m);
          const dataMatch = part.match(/^data:\s*(.*)$/m);

          if (eventMatch && dataMatch) {
            const eventType = eventMatch[1].trim();
            const dataStr = dataMatch[1].trim();

            try {
              const parsedData = JSON.parse(dataStr);

              if (eventType === 'log') {
                const { log, state } = parsedData;
                
                // Add unique logs to accumulator
                const filtered = finalState.logs.filter((l) => l.id !== log.id);
                const newLogs = [...filtered, log];
                finalState.logs = newLogs;

                // Update finalState fields dynamically
                if (state) {
                  if (state.decision) {
                    finalState.decision = state.decision;
                  }
                  if (state.reason) {
                    finalState.reason = state.reason;
                  }
                  if (state.validationResults) {
                    setValidationResults(state.validationResults);
                    finalState.validationResults = state.validationResults;
                  }
                  if (state.customer) {
                    setCustomer(state.customer);
                    finalState.customer = state.customer;
                  }
                  if (state.order) {
                    setOrder(state.order);
                    finalState.order = state.order;
                  }
                }

                // Update active record in real time to feed details to dashboard
                setActiveRecord({
                  id: 'TX-ACTIVE',
                  customerName: finalState.customer?.name || 'Processing...',
                  customerId: finalState.customer?.id || 'CUST-LOOKUP',
                  orderId: finalState.order?.orderId || 'ORD-LOOKUP',
                  userMessage: text,
                  decision: finalState.decision,
                  reason: finalState.reason,
                  timestamp: new Date().toISOString(),
                  durationMs: newLogs.reduce((acc, l) => acc + (l.durationMs || 0), 0),
                  logs: newLogs,
                  customer: finalState.customer,
                  order: finalState.order,
                  validationResults: finalState.validationResults
                });
              } else if (eventType === 'token') {
                const token = parsedData.token;
                accumulatedResponse += token;

                // Sync messages
                setMessages((prev): Message[] => {
                  const last = prev[prev.length - 1];
                  if (last && last.role === 'assistant') {
                    return [
                      ...prev.slice(0, -1),
                      { role: 'assistant', content: accumulatedResponse },
                    ];
                  } else {
                    return [
                      ...prev,
                      { role: 'assistant', content: accumulatedResponse },
                    ];
                  }
                });
              }
            } catch (err) {
              console.error('Error parsing SSE packet:', err);
            }
          }
        }
      }

      showToast('Agent execution completed successfully.', 'success');

      // Create persistent record and insert to history registry
      const record: ExecutionRecord = {
        id: 'TX-' + Math.random().toString(36).substring(2, 9).toUpperCase(),
        customerName: finalState.customer?.name || 'Anonymous',
        customerId: finalState.customer?.id || 'CUST-UNKNOWN',
        orderId: finalState.order?.orderId || 'ORD-UNKNOWN',
        userMessage: text,
        decision: finalState.decision,
        reason: finalState.reason,
        timestamp: new Date().toISOString(),
        durationMs: finalState.logs.reduce((acc, l) => acc + (l.durationMs || 0), 0),
        logs: finalState.logs,
        customer: finalState.customer,
        order: finalState.order,
        validationResults: finalState.validationResults
      };

      setHistory(prev => [record, ...prev]);
      setActiveRecord(record);

    } catch (err: unknown) {
      console.error('Connection error:', err);
      const errMsg = err instanceof Error ? err.message : 'Connection lost during agent session.';
      showToast(errMsg, 'error');
      
      setMessages((prev): Message[] => [
        ...prev,
        {
          role: 'assistant',
          content: 'I apologize, but I encountered a network error while executing the state graph. Please verify your connection and try again.',
        },
      ]);
    } finally {
      setIsProcessing(false);
    }
  };

  const handleResetHistory = () => {
    setMessages([]);
    setValidationResults(null);
    setCustomer(null);
    setOrder(null);
    setHistory([]);
    setActiveRecord(null);
    showToast('Conversation history and metrics reset.', 'success');
  };

  const handleSignOut = () => {
    localStorage.removeItem('isLoggedIn');
    localStorage.removeItem('userEmail');
    localStorage.removeItem('userName');
    window.location.href = '/login';
  };

  // Block rendering of UI components while verifying local session redirects
  if (!isAuthenticated) {
    return null;
  }

  return (
    <div className="flex flex-col min-h-screen bg-zinc-950 text-zinc-100 antialiased selection:bg-zinc-800 selection:text-white">
      {/* Vercel/Linear-inspired top banner navigation */}
      <header className="h-14 border-b border-zinc-800 bg-zinc-950 px-6 flex items-center justify-between shrink-0 sticky top-0 z-40">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-zinc-900 border border-zinc-800 text-zinc-300">
              <Bot size={15} />
            </div>
            <span className="text-xs font-semibold tracking-wide text-zinc-100">
              aether.ops
            </span>
          </div>

          <div className="h-4 w-px bg-zinc-800"></div>

          {/* Navigation Tab selectors */}
          <nav className="flex gap-1">
            <button
              onClick={() => setActiveTab('inbox')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'inbox' 
                  ? 'bg-zinc-900 border border-zinc-800 text-zinc-200 shadow-sm' 
                  : 'border-transparent text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <Inbox size={13} />
              Inbox
            </button>
            <button
              onClick={() => setActiveTab('operations')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all cursor-pointer ${
                activeTab === 'operations' 
                  ? 'bg-zinc-900 border border-zinc-800 text-zinc-200 shadow-sm' 
                  : 'border-transparent text-zinc-500 hover:text-zinc-300'
              }`}
            >
              <Terminal size={13} />
              Operations Dashboard
            </button>
          </nav>
        </div>

        {/* Profile and Settings Header elements */}
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-2.5">
            <span className="text-[10px] font-mono text-zinc-500 tracking-tight">{userEmail}</span>
            <button
              onClick={handleSignOut}
              className="px-2.5 py-1 rounded-md border border-zinc-800 bg-zinc-900/60 hover:bg-zinc-800 hover:text-zinc-200 text-zinc-400 text-[10px] font-semibold cursor-pointer transition-all"
            >
              Sign Out
            </button>
          </div>
          <div className="h-4 w-px bg-zinc-800"></div>
          <button
            onClick={handleResetHistory}
            className="px-3 py-1.5 rounded-lg border border-zinc-800 bg-zinc-900/40 hover:bg-zinc-900 text-zinc-400 hover:text-zinc-200 text-[11px] font-semibold cursor-pointer transition-all"
          >
            Clear Data
          </button>
        </div>
      </header>

      {/* Main Workspace Layout */}
      <main className="flex-1 p-4 md:p-6 overflow-hidden flex flex-col dashboard-grid max-w-7xl mx-auto w-full">
        {activeTab === 'inbox' ? (
          <div className="flex-1 h-full min-h-0">
            <ChatInterface
              messages={messages}
              isProcessing={isProcessing}
              onSendMessage={handleSendMessage}
              customer={customer}
              order={order}
              validationResults={validationResults}
            />
          </div>
        ) : (
          <div className="flex-1 h-full min-h-0">
            <AdminDashboard
              history={history}
              activeRecord={activeRecord}
              onSelectRecord={setActiveRecord}
              isProcessing={isProcessing}
            />
          </div>
        )}
      </main>

      {/* Toast Notification Pop-up */}
      {toast && (
        <div className={`fixed bottom-6 right-6 px-4 py-3 rounded-lg border shadow-lg flex items-center gap-2.5 z-50 text-[11px] font-semibold animate-in slide-in-from-bottom-5 duration-200 ${
          toast.type === 'success' 
            ? 'bg-zinc-900 border-zinc-800 text-emerald-400' 
            : 'bg-zinc-900 border-zinc-800 text-rose-400'
        }`}>
          <span className={`w-1.5 h-1.5 rounded-full ${toast.type === 'success' ? 'bg-emerald-500' : 'bg-rose-500'}`}></span>
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
}
