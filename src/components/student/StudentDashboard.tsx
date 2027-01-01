import React from 'react';
import { CalendarClock, Dumbbell, LogOut } from 'lucide-react';
import { useGym } from '../../context/GymContext';
import {
  calculateBmi,
  calculateDues,
  calculateRemainingDays,
  deriveMembershipStatus,
  formatDisplayDate,
  formatINR,
  getExpiryReminderLevel,
} from '../../lib/gymLogic';
import { Avatar } from '../Avatar';
import { StatusLabel } from '../StatusBadge';

export const StudentDashboard: React.FC = () => {
  const {
    myStudent,
    myPayments,
    logout,
    todayStr,
  } = useGym();

  if (!myStudent) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-6">
        <div className="max-w-md rounded-lg border border-slate-200 bg-white p-6 text-center">
          <p className="text-sm font-medium text-slate-900">Member profile unavailable</p>
          <p className="mt-1 text-xs text-slate-500">
            Please contact the gym front desk or sign in with another account.
          </p>
          <button
            type="button"
            onClick={logout}
            className="mt-4 rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  const status = deriveMembershipStatus(myStudent, todayStr);
  const daysLeft = calculateRemainingDays(myStudent.expiryDate, todayStr);
  const reminder = getExpiryReminderLevel(myStudent, todayStr);
  const dueAmount = calculateDues(myStudent.totalFee, myStudent.amountPaid);
  const bmi = calculateBmi(myStudent.heightCm, myStudent.weightKg);
  const hasFitnessDetails = Boolean(
    myStudent.heightCm || myStudent.weightKg || myStudent.goal
  );
  const hasActiveMedicalCondition = Boolean(
    myStudent.medicalCondition && myStudent.medicalCondition.trim().toLowerCase() !== 'none'
  );

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* Clean 3-zone Member Top Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-slate-950 text-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-6 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-2.5 whitespace-nowrap shrink-0">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-orange-600 text-white">
              <Dumbbell className="h-4 w-4" />
            </div>
            <span className="font-display text-lg font-semibold tracking-tight">Elevate Gym</span>
          </div>
          <span className="hidden sm:inline text-xs text-slate-400">Student Portal</span>
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-2 rounded-md border border-slate-700 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-900 whitespace-nowrap shrink-0"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        {/* Contextual Status / Reminder Banners */}
        {status === 'Pending Approval' && (
          <div
            role="status"
            className="rounded-lg border border-slate-300 bg-white px-5 py-4 text-sm text-slate-800"
          >
            <span className="font-semibold">Approval pending:</span> Your registration has been
            received and is waiting for the gym owner to activate your membership.
          </div>
        )}

        {reminder === 'expired' && (
          <div
            role="alert"
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-5 py-4 text-sm text-red-900"
          >
            <div className="flex items-center gap-2.5">
              <CalendarClock className="h-4 w-4 shrink-0 text-red-700" />
              <span>
                Your membership expired {Math.abs(daysLeft)}{' '}
                {Math.abs(daysLeft) === 1 ? 'day' : 'days'} ago. Please contact the gym front desk
                to renew your plan.
              </span>
            </div>
          </div>
        )}

        {(reminder === '1-day' || reminder === '7-day') && (
          <div
            role="status"
            className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-950"
          >
            <div className="flex items-center gap-2.5">
              <CalendarClock className="h-4 w-4 shrink-0 text-amber-700" />
              <span>
                {reminder === '1-day'
                  ? daysLeft === 0
                    ? 'Reminder: Your membership expires today. Please contact the front desk to renew.'
                    : '1-day reminder: Your membership expires tomorrow. Please contact the front desk to renew.'
                  : `Reminder: Your membership expires in ${daysLeft} days (${formatDisplayDate(
                      myStudent.expiryDate
                    )}). Please contact the front desk to renew.`}
              </span>
            </div>
          </div>
        )}

        {/* Member Profile Card */}
        <section className="rounded-lg border border-slate-200 bg-white p-6">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <Avatar name={myStudent.fullName} src={myStudent.profilePhotoUrl} size="xl" />
              <div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <h1 className="font-display text-2xl font-semibold text-slate-900">
                    {myStudent.fullName}
                  </h1>
                  <StatusLabel status={status} />
                </div>
                <div className="mt-1 text-sm text-slate-500 font-mono tabular-nums">
                  {myStudent.studentId} · {myStudent.phone}
                  {myStudent.email ? ` · ${myStudent.email}` : ''}
                </div>
              </div>
            </div>
          </div>

          {/* Membership Summary Metrics */}
          <div className="mt-6 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 sm:grid-cols-4">
            <div className="bg-slate-50 px-4 py-3.5">
              <div className="text-xs text-slate-500">Current Plan</div>
              <div className="mt-1 font-semibold text-slate-900">{myStudent.planName}</div>
            </div>
            <div className="bg-slate-50 px-4 py-3.5">
              <div className="text-xs text-slate-500">Start Date</div>
              <div className="mt-1 font-mono text-sm font-medium text-slate-900 tabular-nums">
                {formatDisplayDate(myStudent.startDate)}
              </div>
            </div>
            <div className="bg-slate-50 px-4 py-3.5">
              <div className="text-xs text-slate-500">Expiry Date</div>
              <div className="mt-1 font-mono text-sm font-medium text-slate-900 tabular-nums">
                {formatDisplayDate(myStudent.expiryDate)}
              </div>
            </div>
            <div className="bg-slate-50 px-4 py-3.5">
              <div className="text-xs text-slate-500">Remaining Days</div>
              <div
                className={`mt-1 font-mono text-sm font-semibold tabular-nums ${
                  status === 'Expired'
                    ? 'text-red-700'
                    : status === 'Expiring Soon'
                    ? 'text-amber-700'
                    : 'text-emerald-700'
                }`}
              >
                {status === 'Pending Approval'
                  ? 'Pending'
                  : daysLeft < 0
                  ? `0 (${Math.abs(daysLeft)}d past)`
                  : `${daysLeft} ${daysLeft === 1 ? 'day' : 'days'}`}
              </div>
            </div>
          </div>

          {hasFitnessDetails && (
            <div className="mt-4 grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 sm:grid-cols-3">
              <div className="bg-white px-4 py-3">
                <div className="text-xs text-slate-500">Height</div>
                <div className="mt-0.5 font-mono text-sm font-medium text-slate-900 tabular-nums">
                  {myStudent.heightCm ? `${myStudent.heightCm} cm` : '—'}
                </div>
              </div>
              <div className="bg-white px-4 py-3">
                <div className="text-xs text-slate-500">Weight</div>
                <div className="mt-0.5 font-mono text-sm font-medium text-slate-900 tabular-nums">
                  {myStudent.weightKg ? `${myStudent.weightKg} kg` : '—'}
                  {bmi && (
                    <span className="ml-2 font-sans text-xs font-normal text-slate-500">
                      BMI {bmi.value} ({bmi.category})
                    </span>
                  )}
                </div>
              </div>
              <div className="bg-white px-4 py-3">
                <div className="text-xs text-slate-500">Fitness Goal</div>
                <div className="mt-0.5 text-sm font-medium text-slate-900">
                  {myStudent.goal || '—'}
                </div>
              </div>
            </div>
          )}

          {myStudent.medicalCondition && (
            <div
              className={`mt-3 rounded-lg border px-4 py-2.5 text-xs ${
                hasActiveMedicalCondition
                  ? 'border-amber-200 bg-amber-50 text-amber-950'
                  : 'border-slate-200 bg-slate-50 text-slate-700'
              }`}
            >
              <span className="font-semibold">Medical Condition: </span>
              <span>{myStudent.medicalCondition}</span>
            </div>
          )}
        </section>

        {/* Financial Summary */}
        <section
          aria-label="My fee summary"
          className="grid grid-cols-1 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 sm:grid-cols-3"
        >
          <div className="bg-white px-5 py-4">
            <div className="text-xs font-medium text-slate-500">Total Membership Fees</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-slate-900 tabular-nums">
              {formatINR(myStudent.totalFee)}
            </div>
          </div>
          <div className="bg-white px-5 py-4">
            <div className="text-xs font-medium text-slate-500">Amount Paid</div>
            <div className="mt-1 font-mono text-2xl font-semibold text-emerald-700 tabular-nums">
              {formatINR(myStudent.amountPaid)}
            </div>
          </div>
          <div className="bg-white px-5 py-4">
            <div className="text-xs font-medium text-slate-500">Pending Dues</div>
            <div
              className={`mt-1 font-mono text-2xl font-semibold tabular-nums ${
                dueAmount > 0 ? 'text-amber-700' : 'text-slate-900'
              }`}
            >
              {formatINR(dueAmount)}
            </div>
          </div>
        </section>

        {/* Payment History (own records only) */}
        <section className="rounded-lg border border-slate-200 bg-white overflow-hidden">
          <div className="border-b border-slate-200 px-5 py-4">
            <h2 className="text-base font-semibold text-slate-900">Payment History</h2>
          </div>
          {myPayments.length === 0 ? (
            <div className="px-5 py-10 text-center text-sm text-slate-500">
              No payment receipts have been recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-slate-200 text-sm">
                <thead className="bg-slate-50 text-left text-xs font-medium text-slate-500">
                  <tr>
                    <th className="px-5 py-3">Receipt No</th>
                    <th className="px-5 py-3">Date</th>
                    <th className="px-5 py-3">Type</th>
                    <th className="px-5 py-3">Method</th>
                    <th className="px-5 py-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {myPayments.map((pay) => (
                    <tr key={pay.id}>
                      <td className="px-5 py-3 font-mono text-xs text-slate-700">
                        {pay.receiptNo}
                      </td>
                      <td className="px-5 py-3 font-mono text-xs text-slate-600 tabular-nums">
                        {formatDisplayDate(pay.date)}
                      </td>
                      <td className="px-5 py-3 text-slate-700">{pay.type}</td>
                      <td className="px-5 py-3 text-slate-700">{pay.method}</td>
                      <td className="px-5 py-3 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                        {formatINR(pay.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </main>
    </div>
  );
};
