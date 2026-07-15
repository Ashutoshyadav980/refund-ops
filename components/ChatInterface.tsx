'use client';

import React, { useState, useRef, useEffect } from 'react';
import { Send, Bot, User, Database, UserCheck, Mail, Phone, MapPin } from 'lucide-react';
import { Message, Customer, Order, ValidationResults } from '../types';

interface ChatInterfaceProps {
  messages: Message[];
  isProcessing: boolean;
  onSendMessage: (text: string) => void;
  customer: Customer | null;
  order: Order | null;
  validationResults: ValidationResults | null;
}

const PRESETS = [
  {
    id: 's1',
    title: 'Scenario 1: Refund Approved',
    text: 'I received a damaged product 10 days ago.',
    desc: 'ORD-1001 (Alice Smith) - Physical item, defective, within 30 days.',
    color: 'hover:border-emerald-500/50 hover:bg-emerald-500/5'
  },
  {
    id: 's2',
    title: 'Scenario 2: Denied (Out of Window)',
    text: 'I purchased this product 65 days ago.',
    desc: 'ORD-1002 (Bob Jones) - Physical item, 65 days ago (limit is 30).',
    color: 'hover:border-rose-500/50 hover:bg-rose-500/5'
  },
  {
    id: 's3',
    title: 'Scenario 3: Denied (Gift Card)',
    text: 'I want to refund my gift card.',
    desc: 'ORD-1003 (Charlie Brown) - Gift card purchase, restricted by policy.',
    color: 'hover:border-amber-500/50 hover:bg-amber-500/5'
  },
  {
    id: 's4',
    title: 'Scenario 4: Denied (Duplicate)',
    text: 'I already received a refund.',
    desc: 'ORD-1004 (David Miller) - Refund already issued in CRM.',
    color: 'hover:border-indigo-500/50 hover:bg-indigo-500/5'
  }
];

export default function ChatInterface({
  messages,
  isProcessing,
  onSendMessage,
  customer,
  order,
  validationResults
}: ChatInterfaceProps) {
  const [input, setInput] = useState('');
  const scrollRef = useRef<HTMLDivElement>(null);

  // Auto-scroll on new message
  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isProcessing]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isProcessing) return;
    onSendMessage(input.trim());
    setInput('');
  };

  const triggerPreset = (text: string) => {
    if (isProcessing) return;
    onSendMessage(text);
  };

  return (
    <div className="flex flex-col lg:flex-row h-full border border-zinc-800 bg-zinc-950 rounded-xl overflow-hidden shadow-xl">
      {/* Column 1: Chat Window */}
      <div className="flex-1 flex flex-col min-w-0 h-full border-r border-zinc-800">
        {/* Chat Header */}
        <div className="px-5 py-4 border-b border-zinc-800 bg-zinc-900/30 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></div>
            <span className="text-xs font-semibold tracking-wide text-zinc-200">Customer Refund Assistant</span>
          </div>
          <span className="text-[10px] font-mono text-zinc-500">Session Active</span>
        </div>

        {/* Conversation Area */}
        <div className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          {messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-full text-center max-w-md mx-auto space-y-6">
              <div className="p-3 rounded-xl bg-zinc-900 border border-zinc-800 text-zinc-400">
                <Bot size={32} />
              </div>
              <div className="space-y-2">
                <h3 className="text-sm font-semibold text-zinc-100">Welcome to Customer Support</h3>
                <p className="text-xs text-zinc-400 leading-relaxed">
                  Submit your request naturally in the chat input below, or choose one of the predefined test scenarios to trigger the AI agent:
                </p>
              </div>

              {/* Predefined scenario presets */}
              <div className="grid grid-cols-1 gap-2 w-full">
                {PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    onClick={() => triggerPreset(preset.text)}
                    disabled={isProcessing}
                    className={`p-3 rounded-lg border border-zinc-800 text-left transition-all duration-150 cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed ${preset.color}`}
                  >
                    <div className="text-[11px] font-semibold text-zinc-300">{preset.title}</div>
                    <div className="text-xs font-medium text-zinc-200 italic mt-0.5">&ldquo;{preset.text}&rdquo;</div>
                    <div className="text-[10px] text-zinc-500 mt-1">{preset.desc}</div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {messages.map((msg, index) => (
                <div
                  key={index}
                  className={`flex gap-3 max-w-[85%] ${
                    msg.role === 'user' ? 'ml-auto flex-row-reverse' : 'mr-auto'
                  }`}
                >
                  <div
                    className={`w-7 h-7 rounded-full border flex items-center justify-center shrink-0 text-xs font-semibold ${
                      msg.role === 'user'
                        ? 'bg-zinc-800 border-zinc-700 text-zinc-100'
                        : 'bg-zinc-900 border-zinc-800 text-zinc-300'
                    }`}
                  >
                    {msg.role === 'user' ? <User size={12} /> : <Bot size={12} />}
                  </div>

                  <div
                    className={`px-4 py-2.5 rounded-xl text-xs leading-relaxed whitespace-pre-wrap ${
                      msg.role === 'user'
                        ? 'bg-zinc-900 border border-zinc-800 text-zinc-100 rounded-tr-none'
                        : 'bg-zinc-900/30 border border-zinc-800/60 text-zinc-300 rounded-tl-none'
                    }`}
                  >
                    {msg.content}
                  </div>
                </div>
              ))}

              {isProcessing && messages[messages.length - 1]?.role === 'user' && (
                <div className="flex gap-3 max-w-[85%] mr-auto items-start">
                  <div className="w-7 h-7 rounded-full border bg-zinc-900 border-zinc-800 text-zinc-400 flex items-center justify-center shrink-0 animate-pulse">
                    <Bot size={12} />
                  </div>
                  <div className="space-y-1.5 max-w-md w-60 bg-zinc-900/20 border border-zinc-800/55 p-3.5 rounded-xl rounded-tl-none animate-pulse">
                    <div className="flex items-center gap-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-zinc-400 animate-ping"></span>
                      <span className="text-[10px] text-zinc-400 font-mono">Agent reasoning...</span>
                    </div>
                    <div className="h-1.5 bg-zinc-800 rounded w-full"></div>
                    <div className="h-1.5 bg-zinc-800 rounded w-5/6"></div>
                  </div>
                </div>
              )}
              <div ref={scrollRef} />
            </div>
          )}
        </div>

        {/* Quick action chips when chat is active */}
        {messages.length > 0 && (
          <div className="px-5 py-2 border-t border-zinc-800/50 bg-zinc-950/20 overflow-x-auto flex gap-2 shrink-0">
            {PRESETS.map((p) => (
              <button
                key={p.id}
                onClick={() => triggerPreset(p.text)}
                disabled={isProcessing}
                className="px-2.5 py-1 text-[10px] border border-zinc-800 rounded-full hover:bg-zinc-900 text-zinc-400 hover:text-zinc-200 transition-all shrink-0 cursor-pointer disabled:opacity-40"
              >
                {p.title.split(':')[0]}
              </button>
            ))}
          </div>
        )}

        {/* Input box */}
        <form onSubmit={handleSubmit} className="p-4 border-t border-zinc-800 bg-zinc-900/10 shrink-0">
          <div className="flex gap-2">
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="e.g. I want a refund for Order #1005 because the item is defective"
              disabled={isProcessing}
              className="flex-1 bg-zinc-900 border border-zinc-800 rounded-lg px-4 py-2.5 text-xs text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-zinc-700 focus:ring-1 focus:ring-zinc-800 transition-all disabled:opacity-50 font-sans"
              id="chat-input"
            />
            <button
              type="submit"
              disabled={isProcessing || !input.trim()}
              className="px-4 bg-zinc-100 hover:bg-zinc-200 text-zinc-950 font-medium text-xs rounded-lg flex items-center justify-center transition-all cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed shrink-0"
            >
              <Send size={12} className="mr-1.5" /> Send
            </button>
          </div>
        </form>
      </div>

      {/* Column 2: Customer CRM & Policy Sidebar (Premium Zendesk-style sidebar) */}
      <div className="w-full lg:w-80 bg-zinc-950 flex flex-col overflow-y-auto">
        <div className="px-5 py-4 border-b border-zinc-800 bg-zinc-900/20 flex items-center gap-2 shrink-0">
          <Database size={14} className="text-zinc-400" />
          <h3 className="text-xs font-semibold text-zinc-300">Customer CRM Workspace</h3>
        </div>

        {!customer ? (
          <div className="flex-1 flex flex-col items-center justify-center p-6 text-center space-y-3">
            <UserCheck size={28} className="text-zinc-600" />
            <div>
              <h4 className="text-[11px] font-semibold text-zinc-400">No Profile Loaded</h4>
              <p className="text-[10px] text-zinc-500 mt-1 max-w-[200px] mx-auto leading-normal">
                When the agent executes the CRM tools, matching profiles and orders will inspect here.
              </p>
            </div>
          </div>
        ) : (
          <div className="p-5 space-y-6 text-xs flex-1">
            {/* Customer Section */}
            <div className="space-y-3">
              <h4 className="text-[10px] font-semibold uppercase text-zinc-500 tracking-wider">Customer Profile</h4>
              <div className="bg-zinc-900/40 border border-zinc-900 p-3 rounded-lg space-y-2">
                <div className="font-semibold text-zinc-200 text-xs">{customer.name}</div>
                <div className="text-[10px] text-zinc-400 font-mono">{customer.id}</div>
                <div className="border-t border-zinc-900/60 my-2"></div>
                <div className="space-y-1.5 text-[10px] text-zinc-400">
                  <div className="flex items-center gap-1.5">
                    <Mail size={10} />
                    <span className="truncate">{customer.email}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Phone size={10} />
                    <span>{customer.phone}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <MapPin size={10} />
                    <span className="truncate">{customer.address}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* Active Order Section */}
            {order && (
              <div className="space-y-3">
                <h4 className="text-[10px] font-semibold uppercase text-zinc-500 tracking-wider">Requested Order</h4>
                <div className="bg-zinc-900/40 border border-zinc-900 p-3 rounded-lg space-y-2">
                  <div className="flex justify-between items-start">
                    <span className="font-semibold text-zinc-200 text-xs truncate max-w-[140px]">{order.productName}</span>
                    <span className="font-mono text-zinc-300 font-bold">${order.price.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between items-center text-[10px] text-zinc-500 font-mono">
                    <span>{order.orderId}</span>
                    <span>{new Date(order.purchaseDate).toLocaleDateString()}</span>
                  </div>
                  <div className="border-t border-zinc-900/60 my-2"></div>
                  <div className="grid grid-cols-2 gap-2 text-[10px]">
                    <div>
                      <div className="text-zinc-500">Delivery Status</div>
                      <div className={`font-semibold capitalize mt-0.5 ${
                        order.deliveryStatus === 'delivered' ? 'text-zinc-300' : 'text-amber-400'
                      }`}>{order.deliveryStatus}</div>
                    </div>
                    <div>
                      <div className="text-zinc-500">Payment Status</div>
                      <div className={`font-semibold capitalize mt-0.5 ${
                        order.paymentStatus === 'paid' ? 'text-emerald-400' : 
                        order.paymentStatus === 'refunded' ? 'text-blue-400' : 'text-amber-400'
                      }`}>{order.paymentStatus}</div>
                    </div>
                    <div>
                      <div className="text-zinc-500">Usage Condition</div>
                      <div className="font-semibold text-zinc-300 mt-0.5">{order.isUsed ? 'Used' : 'New'}</div>
                    </div>
                    <div>
                      <div className="text-zinc-500">Type</div>
                      <div className="font-semibold text-zinc-300 mt-0.5 capitalize">{order.productType}</div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Active Checklist Section */}
            {validationResults && (
              <div className="space-y-3">
                <h4 className="text-[10px] font-semibold uppercase text-zinc-500 tracking-wider">Policy Checklist</h4>
                <div className="bg-zinc-900/20 border border-zinc-900 p-3 rounded-lg space-y-2 font-mono text-[10px]">
                  {[
                    { key: 'within30Days', label: 'Within 30 Days' },
                    { key: 'isDelivered', label: 'Item Delivered' },
                    { key: 'notUsed', label: 'Item Unused' },
                    { key: 'notGiftCard', label: 'Not Gift Card' },
                    { key: 'notDigital', label: 'Not Digital' },
                    { key: 'notAlreadyRefunded', label: 'No Prior Refund' },
                    { key: 'isPaid', label: 'Payment Paid' }
                  ].map((chk) => {
                    const checked = validationResults.checks[chk.key as keyof typeof validationResults.checks];
                    return (
                      <div key={chk.key} className="flex items-center justify-between">
                        <span className="text-zinc-400">{chk.label}</span>
                        <span className={checked ? 'text-emerald-400 font-bold' : 'text-rose-500 font-bold'}>
                          {checked ? '✔ PASS' : '✘ FAIL'}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
