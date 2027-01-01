import React, { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import { useGym } from '../../context/GymContext';
import { buildPaymentsCsv, formatDisplayDate, formatINR } from '../../lib/gymLogic';
import { triggerCsvDownload } from '../../lib/storage';

export const PaymentsView: React.FC = () => {
  const { payments, stats, todayStr, showToast } = useGym();
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState<'all' | 'UPI' | 'Cash' | 'Card' | 'Bank Transfer'>('all');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payments.filter((p) => {
      if (methodFilter !== 'all' && p.method !== methodFilter) return false;
      if (!q) return true;
      return (
        p.studentName.toLowerCase().includes(q) ||
        p.studentId.toLowerCase().includes(q) ||
        p.receiptNo.toLowerCase().includes(q) ||
        p.type.toLowerCase().includes(q)
      );
    });
  }, [payments, search, methodFilter]);

  const filteredTotal = useMemo(
    () => filtered.reduce((sum, p) => sum + p.amount, 0),
    [filtered]
  );

  const handleExport = () => {
    triggerCsvDownload(`elevate-gym-payments-${todayStr}.csv`, buildPaymentsCsv(filtered));
    showToast(`Exported ${filtered.length} payment receipts to CSV`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Payments Ledger
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Complete history of admissions, due settlements, and renewal receipts.
          </p>
        </div>
        <button
          type="button"
          onClick={handleExport}
          className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
        >
          <Download className="h-4 w-4" />
          <span>Export CSV</span>
        </button>
      </div>

      {/* Compact Summary Row */}
      <div className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 sm:grid-cols-3">
        <div className="bg-white px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Total collected</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
            {formatINR(stats.totalFeesCollected)}
          </div>
        </div>
        <div className="bg-white px-5 py-4">
          <div className="text-xs font-medium text-slate-500">This month</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
            {formatINR(stats.monthlyRevenue)}
          </div>
        </div>
        <div className="bg-white px-5 py-4">
          <div className="text-xs font-medium text-slate-500">Pending dues</div>
          <div className="mt-1 font-mono text-2xl font-semibold text-amber-700 tabular-nums">
            {formatINR(stats.totalPendingDues)}
          </div>
        </div>
      </div>

      {/* Search & Method Filters */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full sm:max-w-sm">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search payments"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search student, receipt, or ID..."
            className="block w-full rounded-md border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
          />
        </div>

        <div className="flex items-center gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1">
          {(['all', 'UPI', 'Cash', 'Card', 'Bank Transfer'] as const).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => setMethodFilter(m)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                methodFilter === m
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {m === 'all' ? 'All Methods' : m}
            </button>
          ))}
        </div>
      </div>

      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center text-sm text-slate-500">
            No payment receipts match your search.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-medium text-slate-500">
                <tr>
                  <th className="px-4 py-3 whitespace-nowrap">Receipt</th>
                  <th className="px-4 py-3 whitespace-nowrap">Date</th>
                  <th className="px-4 py-3 whitespace-nowrap">Member</th>
                  <th className="px-4 py-3 whitespace-nowrap">Type</th>
                  <th className="px-4 py-3 whitespace-nowrap">Method</th>
                  <th className="px-4 py-3 whitespace-nowrap">Recorded By</th>
                  <th className="px-4 py-3 text-right whitespace-nowrap">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((pay) => (
                  <tr key={pay.id} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-mono text-xs font-medium text-slate-900 whitespace-nowrap">
                      {pay.receiptNo}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                      {formatDisplayDate(pay.date)}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="font-medium text-slate-900">{pay.studentName}</div>
                      <div className="font-mono text-xs text-slate-500">{pay.studentId}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-700 whitespace-nowrap">{pay.type}</td>
                    <td className="px-4 py-3 text-slate-700 whitespace-nowrap">{pay.method}</td>
                    <td className="px-4 py-3 text-slate-500 text-xs whitespace-nowrap">
                      {pay.recordedBy}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-sm font-semibold text-emerald-700 tabular-nums whitespace-nowrap">
                      {formatINR(pay.amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
        <span>{filtered.length} receipts shown</span>
        <span className="font-mono font-medium text-slate-800 tabular-nums">
          Subtotal: {formatINR(filteredTotal)}
        </span>
      </div>
    </div>
  );
};
