'use client';

import React, { useState, useMemo } from 'react';
import { 
  Play, Database, ShieldCheck, HeartHandshake, RefreshCw, 
  Search, FileSpreadsheet, Eye, HelpCircle, Activity 
} from 'lucide-react';
import { ExecutionRecord } from '../types';

interface AdminDashboardProps {
  history: ExecutionRecord[];
  activeRecord: ExecutionRecord | null;
  onSelectRecord: (record: ExecutionRecord) => void;
  isProcessing: boolean;
}

const STEP_METADATA = {
  intent_extraction: { label: 'Intent Extraction', icon: Play, color: 'text-blue-400' },
  customer_lookup: { label: 'Customer CRM Search', icon: Search, color: 'text-indigo-400' },
  order_lookup: { label: 'Order History Lookup', icon: Database, color: 'text-purple-400' },
  policy_load: { label: 'Refund Policy Retrieval', icon: FileSpreadsheet, color: 'text-amber-400' },
  rules_validation: { label: 'Business Rules Engine', icon: ShieldCheck, color: 'text-emerald-400' },
  decision: { label: 'Decision Authorization', icon: HeartHandshake, color: 'text-pink-400' },
  response_generation: { label: 'Agent Response Form', icon: RefreshCw, color: 'text-teal-400' }
};

export default function AdminDashboard({
  history,
  activeRecord,
  onSelectRecord,
  isProcessing
}: AdminDashboardProps) {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'approved' | 'rejected'>('all');

  // 1. Calculate Analytics
  const metrics = useMemo(() => {
    const total = history.length;
    if (total === 0) {
      return { total: 0, approvalRate: 0, avgLatency: 0 };
    }
    const approved = history.filter(r => r.decision === 'approved').length;
    const approvalRate = Math.round((approved / total) * 100);
    const avgLatency = Math.round(
      history.reduce((acc, r) => acc + r.durationMs, 0) / total
    );
    return { total, approvalRate, avgLatency };
  }, [history]);

  // 2. Filter Request History list
  const filteredHistory = useMemo(() => {
    return history.filter((item) => {
      const matchesSearch = 
        item.customerName.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.orderId.toLowerCase().includes(searchTerm.toLowerCase()) ||
        item.customerId.toLowerCase().includes(searchTerm.toLowerCase());
      
      const matchesFilter = 
        statusFilter === 'all' || 
        (statusFilter === 'approved' && item.decision === 'approved') ||
        (statusFilter === 'rejected' && item.decision === 'rejected');

      return matchesSearch && matchesFilter;
    });
  }, [history, searchTerm, statusFilter]);

  const activeLogs = activeRecord?.logs || [];

  return (
    <div className="flex flex-col h-full border border-zinc-800 bg-zinc-950 rounded-xl overflow-hidden shadow-xl text-zinc-300 font-sans">
      {/* Dashboard Top Analytics Header */}
      <div className="grid grid-cols-3 border-b border-zinc-800 bg-zinc-900/10 shrink-0">
        <div className="p-4 border-r border-zinc-800 flex flex-col justify-center">
          <span className="text-[10px] uppercase font-mono tracking-wider text-zinc-500">Processed Tickets</span>
          <span className="text-xl font-semibold text-zinc-100 mt-1 font-mono">{metrics.total}</span>
        </div>
        <div className="p-4 border-r border-zinc-800 flex flex-col justify-center">
          <span className="text-[10px] uppercase font-mono tracking-wider text-zinc-500">Refund Approval Rate</span>
          <span className="text-xl font-semibold text-zinc-100 mt-1 font-mono">{metrics.approvalRate}%</span>
        </div>
        <div className="p-4 flex flex-col justify-center">
          <span className="text-[10px] uppercase font-mono tracking-wider text-zinc-500">Avg Resolution Latency</span>
          <span className="text-xl font-semibold text-zinc-100 mt-1 font-mono">{metrics.avgLatency}ms</span>
        </div>
      </div>

      {/* Main body split */}
      <div className="flex-1 overflow-hidden flex flex-col md:flex-row min-h-0">
        {/* Left Column: Requests Log (Historical Tickets) */}
        <div className="w-full md:w-1/2 border-r border-zinc-800 flex flex-col h-full bg-zinc-950/20">
          <div className="p-4 border-b border-zinc-800 space-y-3 shrink-0">
            <div className="flex items-center justify-between">
              <h3 className="text-xs font-semibold text-zinc-200">Execution Registry</h3>
              {isProcessing && (
                <div className="flex items-center gap-1.5 text-[10px] text-zinc-400 font-mono">
                  <Activity size={10} className="text-blue-400 animate-pulse" />
                  <span>Processing...</span>
                </div>
              )}
            </div>
            
            {/* Search Input */}
            <div className="relative">
              <Search className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-zinc-500" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search name, ID or order..."
                className="w-full bg-zinc-900 border border-zinc-800 rounded-lg pl-8 pr-3 py-1.5 text-[11px] placeholder-zinc-500 focus:outline-none focus:border-zinc-700 transition-all font-sans text-zinc-200"
              />
            </div>

            {/* Filter Tabs */}
            <div className="flex gap-1.5">
              {(['all', 'approved', 'rejected'] as const).map((tab) => (
                <button
                  key={tab}
                  onClick={() => setStatusFilter(tab)}
                  className={`px-2.5 py-1 text-[10px] rounded-md font-semibold border capitalize cursor-pointer transition-all ${
                    statusFilter === tab
                      ? 'bg-zinc-800 border-zinc-700 text-zinc-200 shadow-sm'
                      : 'border-transparent text-zinc-500 hover:text-zinc-300'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          {/* List of Requests */}
          <div className="flex-1 overflow-y-auto">
            {filteredHistory.length === 0 ? (
              <div className="h-full flex items-center justify-center text-zinc-600 text-xs italic p-4">
                {searchTerm ? 'No search results match query.' : 'Awaiting refund requests...'}
              </div>
            ) : (
              <div className="divide-y divide-zinc-900">
                {filteredHistory.map((record) => {
                  const active = activeRecord?.id === record.id;
                  return (
                    <button
                      key={record.id}
                      onClick={() => onSelectRecord(record)}
                      className={`w-full text-left p-3.5 text-xs transition-all flex flex-col gap-1 cursor-pointer outline-none ${
                        active ? 'bg-zinc-900/60 border-l-2 border-zinc-400' : 'hover:bg-zinc-900/20'
                      }`}
                    >
                      <div className="flex justify-between items-center">
                        <span className="font-semibold text-zinc-200">{record.customerName}</span>
                        <span className={`px-2 py-0.5 rounded text-[9px] font-semibold border ${
                          record.decision === 'approved' 
                            ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-400' 
                            : 'bg-rose-500/10 border-rose-500/20 text-rose-400'
                        }`}>
                          {record.decision === 'approved' ? 'Approved' : 'Denied'}
                        </span>
                      </div>
                      <div className="flex justify-between items-center text-[10px] text-zinc-500 font-mono">
                        <span>{record.orderId}</span>
                        <span>{new Date(record.timestamp).toLocaleTimeString()}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right Column: Execution Audit Logs & Details */}
        <div className="flex-1 flex flex-col h-full overflow-hidden">
          {!activeRecord ? (
            <div className="flex-1 flex flex-col items-center justify-center p-6 text-center text-zinc-500 space-y-3">
              <HelpCircle size={32} className="text-zinc-700" />
              <div>
                <h4 className="text-xs font-semibold text-zinc-400">No Request Selected</h4>
                <p className="text-[10px] text-zinc-500 max-w-[200px] leading-normal mx-auto mt-1">
                  Select a request from the execution registry to inspect its logs and tool calls.
                </p>
              </div>
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto p-5 space-y-6">
              {/* Request Metadata Info */}
              <div className="border border-zinc-800 bg-zinc-900/10 p-4 rounded-lg space-y-2">
                <h4 className="text-[10px] font-semibold uppercase text-zinc-500 tracking-wider">Audit Metadata</h4>
                <div className="grid grid-cols-2 gap-4 text-xs font-mono">
                  <div>
                    <span className="text-zinc-500 block">Transaction ID</span>
                    <span className="text-zinc-200">{activeRecord.id}</span>
                  </div>
                  <div>
                    <span className="text-zinc-500 block">Process Latency</span>
                    <span className="text-zinc-200">{activeRecord.durationMs}ms</span>
                  </div>
                  <div>
                    <span className="text-zinc-500 block">Customer Target</span>
                    <span className="text-zinc-200">{activeRecord.customerName} ({activeRecord.customerId})</span>
                  </div>
                  <div>
                    <span className="text-zinc-500 block">Reasoning Nodes</span>
                    <span className="text-zinc-200">{activeRecord.logs.length} executed</span>
                  </div>
                </div>
              </div>

              {/* Node Execution Steps Timeline */}
              <div className="space-y-3">
                <h4 className="text-[10px] font-semibold uppercase text-zinc-500 tracking-wider">LangGraph Execution Path</h4>
                <div className="space-y-2.5 font-mono text-[10px]">
                  {activeLogs.map((log) => {
                    const meta = STEP_METADATA[log.step as keyof typeof STEP_METADATA];
                    const StepIcon = meta?.icon || Play;
                    
                    let statusColor = 'border-zinc-800 text-zinc-500';
                    if (log.status === 'success') {
                      statusColor = 'border-emerald-500 bg-emerald-500/10 text-emerald-400';
                    } else if (log.status === 'failed') {
                      statusColor = 'border-rose-500 bg-rose-500/10 text-rose-400';
                    } else if (log.status === 'pending') {
                      statusColor = 'border-blue-500 bg-blue-500/10 text-blue-400 animate-pulse';
                    }

                    return (
                      <div key={log.id} className="border border-zinc-900/80 rounded-lg p-3 space-y-2 bg-zinc-900/20">
                        <div className="flex items-center justify-between">
                          <div className="flex items-center gap-2">
                            <div className={`p-1.5 rounded border ${statusColor}`}>
                              <StepIcon size={12} />
                            </div>
                            <span className="font-semibold text-zinc-200">{meta?.label || log.step}</span>
                          </div>
                          <span className="text-zinc-500 font-mono text-[9px]">
                            {log.durationMs !== undefined ? `${log.durationMs}ms` : 'Pending'}
                          </span>
                        </div>
                        <p className="text-[10px] text-zinc-400 leading-normal pl-1 border-l border-zinc-800">
                          {log.message}
                        </p>

                        {/* Visual Tool Call Cards */}
                        {log.data && (
                          <div className="mt-2.5 bg-zinc-950 border border-zinc-900 rounded p-2.5 space-y-1.5">
                            <div className="flex items-center gap-1 text-[8px] uppercase tracking-wider text-zinc-500 font-mono">
                              <Eye size={10} className="text-zinc-400" />
                              <span>Tool Payload Log</span>
                            </div>
                            <pre className="text-[9px] text-emerald-400/90 whitespace-pre-wrap select-all leading-normal">
                              {JSON.stringify(log.data, null, 2)}
                            </pre>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
