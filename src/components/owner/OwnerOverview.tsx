import React, { useMemo } from 'react';
import {
  ArrowRight,
  CalendarClock,
  IndianRupee,
  UserPlus,
} from 'lucide-react';
import { useGym } from '../../context/GymContext';
import {
  calculateDues,
  calculateRemainingDays,
  formatDisplayDate,
  formatINR,
  getExpiryReminderLevel,
} from '../../lib/gymLogic';
import type { StudentRecord } from '../../types/gym';
import { Avatar } from '../Avatar';

interface OwnerOverviewProps {
  onNavigate: (tab: 'overview' | 'students' | 'plans' | 'payments', presetFilter?: string) => void;
  onOpenAddStudent: () => void;
  onOpenPayment: (student: StudentRecord) => void;
}

export const OwnerOverview: React.FC<OwnerOverviewProps> = ({
  onNavigate,
  onOpenAddStudent,
  onOpenPayment,
}) => {
  const { stats, students, payments, todayStr } = useGym();

  const expiryAlerts = useMemo(() => {
    return students
      .map((s) => ({
        student: s,
        level: getExpiryReminderLevel(s, todayStr),
        days: calculateRemainingDays(s.expiryDate, todayStr),
      }))
      .filter((x) => x.level !== null)
      .sort((a, b) => a.days - b.days);
  }, [students, todayStr]);

  const unpaidStudents = useMemo(
    () =>
      students
        .filter((s) => s.approvalStatus !== 'rejected' && calculateDues(s.totalFee, s.amountPaid) > 0)
        .sort((a, b) => calculateDues(b.totalFee, b.amountPaid) - calculateDues(a.totalFee, a.amountPaid))
        .slice(0, 5),
    [students]
  );

  const recentPayments = useMemo(() => payments.slice(0, 5), [payments]);

  const monthLabel = useMemo(() => {
    const [y, m] = todayStr.split('-').map(Number);
    return new Intl.DateTimeFormat('en-IN', { month: 'long', year: 'numeric' }).format(
      new Date(y, (m || 1) - 1, 1)
    );
  }, [todayStr]);

  const statTiles = [
    {
      label: 'Total registered',
      value: String(stats.totalStudents),
      detail: `${stats.todayAdmissions} admitted today`,
      onClick: () => onNavigate('students', 'all'),
    },
    {
      label: 'Active memberships',
      value: String(stats.activeMemberships),
      detail: 'Currently active',
      tone: 'text-emerald-700',
      onClick: () => onNavigate('students', 'active'),
    },
    {
      label: "Today's admissions",
      value: String(stats.todayAdmissions),
      detail: 'Direct owner admissions',
      onClick: () => onNavigate('students', 'all'),
    },
    {
      label: 'Total fees collected',
      value: formatINR(stats.totalFeesCollected),
      detail: 'All recorded receipts',
      mono: true,
      onClick: () => onNavigate('payments'),
    },
    {
      label: 'Pending dues',
      value: formatINR(stats.totalPendingDues),
      detail: 'Balance across members',
      mono: true,
      tone: stats.totalPendingDues > 0 ? 'text-amber-700' : 'text-slate-900',
      onClick: () => onNavigate('students', 'unpaid'),
    },
    {
      label: 'Monthly revenue',
      value: formatINR(stats.monthlyRevenue),
      detail: monthLabel,
      mono: true,
      onClick: () => onNavigate('payments'),
    },
  ];

  return (
    <div className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Gym Overview
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Live memberships, dues in Indian rupees, and renewal reminders for{' '}
            {formatDisplayDate(todayStr)}.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenAddStudent}
          className="inline-flex items-center gap-2 rounded-md bg-orange-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-orange-700 whitespace-nowrap shrink-0"
        >
          <UserPlus className="h-4 w-4" />
          <span>Add Student</span>
        </button>
      </div>

      {/* 6 Live Statistics Grid (single-level bordered flat surface, hairline dividers) */}
      <section
        aria-label="Gym live statistics"
        className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 lg:grid-cols-3"
      >
        {statTiles.map((tile) => (
          <button
            key={tile.label}
            type="button"
            onClick={tile.onClick}
            className="flex flex-col items-start bg-white px-5 py-4 text-left transition-colors hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-orange-500"
          >
            <span className="text-xs font-medium text-slate-500">{tile.label}</span>
            <span
              className={`mt-2 text-2xl font-semibold tracking-tight tabular-nums ${
                tile.mono ? 'font-mono text-xl sm:text-2xl' : 'font-display'
              } ${tile.tone ?? 'text-slate-900'}`}
            >
              {tile.value}
            </span>
            <span className="mt-1 text-xs text-slate-500">{tile.detail}</span>
          </button>
        ))}
      </section>

      {/* Expiry Reminders (7-day, 1-day, expired) */}
      <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
          <div className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-slate-500" />
            <h2 className="text-base font-semibold text-slate-900">
              Expiry Reminders
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('students', 'expiring')}
            className="inline-flex items-center gap-1 text-xs font-medium text-slate-600 hover:text-slate-900 whitespace-nowrap"
          >
            <span>View all</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>

        {expiryAlerts.length === 0 ? (
          <div className="px-5 py-10 text-center text-sm text-slate-500">
            No memberships are expired or expiring within the next 7 days.
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {expiryAlerts.slice(0, 6).map(({ student, level, days }) => (
              <div
                key={student.id}
                className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition-colors hover:bg-slate-50"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Avatar name={student.fullName} src={student.profilePhotoUrl} size="sm" />
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 text-sm font-medium text-slate-900">
                      <span className="truncate">{student.fullName}</span>
                      <span className="font-mono text-xs text-slate-400">{student.studentId}</span>
                    </div>
                    <div className="text-xs text-slate-500">
                      {student.planName} · Expires {formatDisplayDate(student.expiryDate)}
                    </div>
                  </div>
                </div>
                <span
                  className={`text-xs font-medium whitespace-nowrap ${
                    level === 'expired'
                      ? 'text-red-700'
                      : level === '1-day'
                      ? 'text-orange-700'
                      : 'text-amber-700'
                  }`}
                >
                  {level === 'expired'
                    ? `Expired ${Math.abs(days)}d ago`
                    : days === 0
                    ? 'Expires today'
                    : days === 1
                    ? '1 day reminder'
                    : `${days} days left`}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Bottom Split: Members with Pending Dues + Recent Payments */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">Pending Dues</h2>
            <button
              type="button"
              onClick={() => onNavigate('students', 'unpaid')}
              className="text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              View unpaid
            </button>
          </div>
          {unpaidStudents.length === 0 ? (
            <div className="px-5 py-8 text-center text-sm text-slate-500">
              All member fees are settled in full.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {unpaidStudents.map((stu) => {
                const due = calculateDues(stu.totalFee, stu.amountPaid);
                return (
                  <div
                    key={stu.id}
                    className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-slate-900 truncate">
                        {stu.fullName}
                      </div>
                      <div className="text-xs text-slate-500 font-mono tabular-nums">
                        {stu.studentId} · Paid {formatINR(stu.amountPaid)} of {formatINR(stu.totalFee)}
                      </div>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-mono text-sm font-semibold text-amber-700 tabular-nums">
                        {formatINR(due)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onOpenPayment(stu)}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
                      >
                        <IndianRupee className="h-3 w-3" />
                        <span>Collect</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">Recent Payments</h2>
            <button
              type="button"
              onClick={() => onNavigate('payments')}
              className="text-xs font-medium text-slate-600 hover:text-slate-900"
            >
              Full ledger
            </button>
          </div>
          {recentPayments.length === 0 ? (
            <div className="px-5 py-8 text-center text-sm text-slate-500">
              No payments recorded yet.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {recentPayments.map((pay) => (
                <div
                  key={pay.id}
                  className="flex items-center justify-between gap-3 px-5 py-3 hover:bg-slate-50"
                >
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 truncate">
                      {pay.studentName}
                    </div>
                    <div className="text-xs text-slate-500">
                      {pay.type} · {pay.method} · {formatDisplayDate(pay.date)}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-sm font-semibold text-emerald-700 tabular-nums">
                      {formatINR(pay.amount)}
                    </div>
                    <div className="font-mono text-[11px] text-slate-400">{pay.receiptNo}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
