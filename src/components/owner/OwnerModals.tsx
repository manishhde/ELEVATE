import React, { useMemo, useState } from 'react';
import { useGym } from '../../context/GymContext';
import {
  calculateBmi,
  calculateDues,
  calculateRemainingDays,
  computeRenewalDates,
  deriveMembershipStatus,
  FITNESS_GOALS,
  formatDisplayDate,
  formatINR,
  MEDICAL_CONDITIONS,
} from '../../lib/gymLogic';
import { downloadStudentCardA5Pdf } from '../../lib/memberCardPdf';
import type { PaymentMethod, RenewalRequest, StudentRecord } from '../../types/gym';
import { Avatar } from '../Avatar';
import { Modal } from '../Modal';
import { StatusLabel } from '../StatusBadge';

const PAYMENT_METHODS: PaymentMethod[] = ['UPI', 'Cash', 'Card', 'Bank Transfer'];

const fieldCls =
  'mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20';

export const StudentDetailModal: React.FC<{
  student: StudentRecord | null;
  onClose: () => void;
  onEdit: (s: StudentRecord) => void;
  onRecordPayment: (s: StudentRecord) => void;
  onDelete: (s: StudentRecord) => void;
}> = ({ student, onClose, onEdit, onRecordPayment, onDelete }) => {
  const { payments, todayStr, showToast } = useGym();

  const studentPayments = useMemo(() => {
    if (!student) return [];
    return payments.filter((p) => p.studentRecordId === student.id);
  }, [payments, student]);

  if (!student) return null;
  const status = deriveMembershipStatus(student, todayStr);
  const due = calculateDues(student.totalFee, student.amountPaid);
  const daysLeft = calculateRemainingDays(student.expiryDate, todayStr);
  const bmi = calculateBmi(student.heightCm, student.weightKg);
  const hasFitnessDetails = Boolean(
    student.heightCm || student.weightKg || student.goal || student.medicalCondition
  );
  const hasActiveMedicalCondition = Boolean(
    student.medicalCondition && student.medicalCondition.trim().toLowerCase() !== 'none'
  );

  return (
    <Modal
      open={Boolean(student)}
      onClose={onClose}
      title={student.fullName}
      subtitle={`${student.studentId} · Joined ${formatDisplayDate(student.joiningDate)}`}
      maxWidth="lg"
    >
      <div className="space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <Avatar name={student.fullName} src={student.profilePhotoUrl} size="xl" />
            <div>
              <StatusLabel status={status} />
              <div className="mt-1.5 text-sm text-slate-600 font-mono tabular-nums">
                {student.phone}
                {student.email ? ` · ${student.email}` : ''}
              </div>
              <div className="text-xs text-slate-500">Age {student.age} years</div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onEdit(student);
              }}
              className="rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Edit Details
            </button>
            {due > 0 && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onRecordPayment(student);
                }}
                className="rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800"
              >
                Collect Due
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                downloadStudentCardA5Pdf(student, studentPayments, todayStr);
                showToast(`Downloaded A5 card for ${student.fullName}`);
              }}
              className="rounded-md bg-orange-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-orange-700"
            >
              Download Card (A5)
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                onDelete(student);
              }}
              className="rounded-md border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50"
            >
              Delete
            </button>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-4 sm:grid-cols-4 text-sm">
          <div>
            <div className="text-xs text-slate-500">Current Plan</div>
            <div className="mt-0.5 font-medium text-slate-900">{student.planName}</div>
            <div className="text-xs text-slate-500">
              {daysLeft < 0 ? `${Math.abs(daysLeft)}d overdue` : `${daysLeft}d remaining`}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Total Fees</div>
            <div className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
              {formatINR(student.totalFee)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Amount Paid</div>
            <div className="mt-0.5 font-mono font-semibold text-emerald-700 tabular-nums">
              {formatINR(student.amountPaid)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Pending Due</div>
            <div
              className={`mt-0.5 font-mono font-semibold tabular-nums ${
                due > 0 ? 'text-amber-700' : 'text-slate-700'
              }`}
            >
              {formatINR(due)}
            </div>
          </div>
        </div>

        {hasFitnessDetails && (
          <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-4 text-sm">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <div className="text-xs text-slate-500">Height</div>
                <div className="mt-0.5 font-mono font-medium text-slate-900 tabular-nums">
                  {student.heightCm ? `${student.heightCm} cm` : '—'}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Weight</div>
                <div className="mt-0.5 font-mono font-medium text-slate-900 tabular-nums">
                  {student.weightKg ? `${student.weightKg} kg` : '—'}
                  {bmi && (
                    <span className="ml-2 font-sans text-xs font-normal text-slate-500">
                      BMI {bmi.value} ({bmi.category})
                    </span>
                  )}
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Fitness Goal</div>
                <div className="mt-0.5 font-medium text-slate-900">
                  {student.goal || '—'}
                </div>
              </div>
            </div>

            {student.medicalCondition && (
              <div
                className={`rounded-md border px-3 py-2 text-xs ${
                  hasActiveMedicalCondition
                    ? 'border-amber-200 bg-amber-50 text-amber-950'
                    : 'border-slate-200 bg-slate-50 text-slate-700'
                }`}
              >
                <span className="font-semibold">Medical Condition: </span>
                <span>{student.medicalCondition}</span>
              </div>
            )}
          </div>
        )}

        {student.notes && (
          <div className="text-sm text-slate-600">
            <span className="font-medium text-slate-800">Notes: </span>
            {student.notes}
          </div>
        )}

        {/* Membership History */}
        <div>
          <h3 className="text-sm font-semibold text-slate-900 mb-2">Membership History</h3>
          <div className="overflow-hidden rounded-md border border-slate-200">
            <table className="min-w-full divide-y divide-slate-200 text-xs">
              <thead className="bg-slate-50 text-left text-slate-500">
                <tr>
                  <th className="px-3 py-2">Action</th>
                  <th className="px-3 py-2">Plan</th>
                  <th className="px-3 py-2">Period</th>
                  <th className="px-3 py-2 text-right">Fee</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {student.history.map((h) => (
                  <tr key={h.id}>
                    <td className="px-3 py-2 font-medium text-slate-800">{h.action}</td>
                    <td className="px-3 py-2 text-slate-600">{h.planName}</td>
                    <td className="px-3 py-2 font-mono text-slate-600 tabular-nums">
                      {formatDisplayDate(h.startDate)} → {formatDisplayDate(h.expiryDate)}
                    </td>
                    <td className="px-3 py-2 text-right font-mono text-slate-900 tabular-nums">
                      {formatINR(h.planFee)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Payment History */}
        <div>
          <h3 className="text-sm font-semibold text-slate-900 mb-2">Payment Receipts</h3>
          {studentPayments.length === 0 ? (
            <p className="text-xs text-slate-500">No payments recorded yet.</p>
          ) : (
            <div className="overflow-hidden rounded-md border border-slate-200">
              <table className="min-w-full divide-y divide-slate-200 text-xs">
                <thead className="bg-slate-50 text-left text-slate-500">
                  <tr>
                    <th className="px-3 py-2">Receipt</th>
                    <th className="px-3 py-2">Date</th>
                    <th className="px-3 py-2">Type</th>
                    <th className="px-3 py-2">Method</th>
                    <th className="px-3 py-2 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {studentPayments.map((p) => (
                    <tr key={p.id}>
                      <td className="px-3 py-2 font-mono text-slate-700">{p.receiptNo}</td>
                      <td className="px-3 py-2 font-mono text-slate-600 tabular-nums">
                        {formatDisplayDate(p.date)}
                      </td>
                      <td className="px-3 py-2 text-slate-600">{p.type}</td>
                      <td className="px-3 py-2 text-slate-600">{p.method}</td>
                      <td className="px-3 py-2 text-right font-mono font-semibold text-emerald-700 tabular-nums">
                        {formatINR(p.amount)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
};

export const EditStudentModal: React.FC<{
  student: StudentRecord | null;
  onClose: () => void;
}> = ({ student, onClose }) => {
  const { plans, updateStudent } = useGym();
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [age, setAge] = useState('24');
  const [heightCm, setHeightCm] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [goal, setGoal] = useState('');
  const [medicalCondition, setMedicalCondition] = useState('');
  const [planId, setPlanId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [totalFee, setTotalFee] = useState('0');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  React.useEffect(() => {
    if (!student) return;
    setFullName(student.fullName);
    setPhone(student.phone);
    setEmail(student.email ?? '');
    setAge(String(student.age));
    setHeightCm(student.heightCm !== undefined ? String(student.heightCm) : '');
    setWeightKg(student.weightKg !== undefined ? String(student.weightKg) : '');
    setGoal(student.goal ?? '');
    setMedicalCondition(student.medicalCondition ?? '');
    setPlanId(student.planId);
    setStartDate(student.startDate);
    setExpiryDate(student.expiryDate);
    setTotalFee(String(student.totalFee));
    setNotes(student.notes ?? '');
    setError(null);
  }, [student]);

  if (!student) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = updateStudent(student.id, {
      fullName,
      phone,
      email,
      age: Number(age),
      heightCm: heightCm.trim() ? Number(heightCm) : undefined,
      weightKg: weightKg.trim() ? Number(weightKg) : undefined,
      goal: goal.trim() || undefined,
      medicalCondition: medicalCondition.trim() || undefined,
      planId,
      startDate,
      expiryDate,
      totalFee: Number(totalFee),
      profilePhotoUrl: student.profilePhotoUrl,
      notes,
    });
    if (!res.ok) {
      setError(res.error || 'Could not update student.');
      return;
    }
    onClose();
  };

  return (
    <Modal
      open={Boolean(student)}
      onClose={onClose}
      title={`Edit ${student.fullName}`}
      subtitle={`${student.studentId} · Only owners can modify membership dates and fees.`}
      maxWidth="md"
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error && (
          <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label htmlFor="edit-name" className="block text-xs font-medium text-slate-700">
              Full Name *
            </label>
            <input
              id="edit-name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className={fieldCls}
            />
          </div>
          <div>
            <label htmlFor="edit-phone" className="block text-xs font-medium text-slate-700">
              Mobile Number *
            </label>
            <input
              id="edit-phone"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className={`${fieldCls} font-mono tabular-nums`}
            />
          </div>
          <div>
            <label htmlFor="edit-email" className="block text-xs font-medium text-slate-700">
              Email
            </label>
            <input
              id="edit-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={fieldCls}
            />
          </div>
          <div>
            <label htmlFor="edit-age" className="block text-xs font-medium text-slate-700">
              Age
            </label>
            <input
              id="edit-age"
              type="number"
              value={age}
              onChange={(e) => setAge(e.target.value)}
              className={`${fieldCls} font-mono tabular-nums`}
            />
          </div>
          <div>
            <label htmlFor="edit-plan" className="block text-xs font-medium text-slate-700">
              Plan
            </label>
            <select
              id="edit-plan"
              value={planId}
              onChange={(e) => setPlanId(e.target.value)}
              className={fieldCls}
            >
              {plans.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="edit-fee" className="block text-xs font-medium text-slate-700">
              Total Fee (₹)
            </label>
            <input
              id="edit-fee"
              type="number"
              value={totalFee}
              onChange={(e) => setTotalFee(e.target.value)}
              className={`${fieldCls} font-mono tabular-nums`}
            />
          </div>
          <div>
            <label htmlFor="edit-start" className="block text-xs font-medium text-slate-700">
              Start Date
            </label>
            <input
              id="edit-start"
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className={`${fieldCls} font-mono tabular-nums`}
            />
          </div>
          <div>
            <label htmlFor="edit-expiry" className="block text-xs font-medium text-slate-700">
              Expiry Date
            </label>
            <input
              id="edit-expiry"
              type="date"
              value={expiryDate}
              onChange={(e) => setExpiryDate(e.target.value)}
              className={`${fieldCls} font-mono tabular-nums`}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label htmlFor="edit-height" className="block text-xs font-medium text-slate-700">
              Height (cm)
            </label>
            <input
              id="edit-height"
              type="number"
              min={50}
              max={250}
              value={heightCm}
              onChange={(e) => setHeightCm(e.target.value)}
              placeholder="e.g. 172"
              className={`${fieldCls} font-mono tabular-nums`}
            />
          </div>
          <div>
            <label htmlFor="edit-weight" className="block text-xs font-medium text-slate-700">
              Weight (kg)
            </label>
            <input
              id="edit-weight"
              type="number"
              min={20}
              max={300}
              step="0.1"
              value={weightKg}
              onChange={(e) => setWeightKg(e.target.value)}
              placeholder="e.g. 68.5"
              className={`${fieldCls} font-mono tabular-nums`}
            />
          </div>
          <div>
            <label htmlFor="edit-goal" className="block text-xs font-medium text-slate-700">
              Fitness Goal
            </label>
            <select
              id="edit-goal"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              className={fieldCls}
            >
              <option value="">Select goal...</option>
              {FITNESS_GOALS.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-3">
            <label htmlFor="edit-medical" className="block text-xs font-medium text-slate-700">
              Medical Condition
            </label>
            <input
              id="edit-medical"
              type="text"
              list="edit-medical-options"
              value={medicalCondition}
              onChange={(e) => setMedicalCondition(e.target.value)}
              placeholder="e.g. None, Asthma, Knee injury, Back pain"
              className={fieldCls}
            />
            <datalist id="edit-medical-options">
              {MEDICAL_CONDITIONS.map((item) => (
                <option key={item} value={item} />
              ))}
            </datalist>
          </div>
        </div>

        <div>
          <label htmlFor="edit-notes" className="block text-xs font-medium text-slate-700">
            Notes
          </label>
          <textarea
            id="edit-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className={fieldCls}
          />
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-md bg-orange-600 px-4 py-2 text-sm font-medium text-white hover:bg-orange-700"
          >
            Save Changes
          </button>
        </div>
      </form>
    </Modal>
  );
};

export const RecordPaymentModal: React.FC<{
  student: StudentRecord | null;
  onClose: () => void;
}> = ({ student, onClose }) => {
  const { recordPayment, todayStr } = useGym();
  const [amount, setAmount] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('UPI');
  const [date, setDate] = useState(todayStr);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  React.useEffect(() => {
    if (!student) return;
    const due = calculateDues(student.totalFee, student.amountPaid);
    setAmount(String(due));
    setMethod(student.paymentMethod);
    setDate(todayStr);
    setNote('');
    setError(null);
  }, [student, todayStr]);

  if (!student) return null;
  const currentDue = calculateDues(student.totalFee, student.amountPaid);
  const remainingAfter = calculateDues(currentDue, Number(amount || 0));

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = recordPayment({
      studentRecordId: student.id,
      amount: Number(amount),
      method,
      date,
      note,
    });
    if (!res.ok) {
      setError(res.error || 'Could not record payment.');
      return;
    }
    onClose();
  };

  return (
    <Modal
      open={Boolean(student)}
      onClose={onClose}
      title="Record Payment"
      subtitle={`${student.fullName} (${student.studentId})`}
      maxWidth="sm"
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error && (
          <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            {error}
          </div>
        )}

        <div className="grid grid-cols-2 gap-3 rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
          <div>
            <div className="text-xs text-slate-500">Current Due</div>
            <div className="font-mono font-semibold text-amber-700 tabular-nums">
              {formatINR(currentDue)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Balance After</div>
            <div className="font-mono font-semibold text-slate-900 tabular-nums">
              {formatINR(remainingAfter)}
            </div>
          </div>
        </div>

        <div>
          <label htmlFor="pay-amount" className="block text-xs font-medium text-slate-700">
            Amount Received (₹) *
          </label>
          <input
            id="pay-amount"
            type="number"
            min={1}
            max={currentDue}
            required
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className={`${fieldCls} font-mono tabular-nums`}
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="pay-method" className="block text-xs font-medium text-slate-700">
              Payment Method
            </label>
            <select
              id="pay-method"
              value={method}
              onChange={(e) => setMethod(e.target.value as PaymentMethod)}
              className={fieldCls}
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="pay-date" className="block text-xs font-medium text-slate-700">
              Payment Date
            </label>
            <input
              id="pay-date"
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className={`${fieldCls} font-mono tabular-nums`}
            />
          </div>
        </div>

        <div>
          <label htmlFor="pay-note" className="block text-xs font-medium text-slate-700">
            Reference / Note
          </label>
          <input
            id="pay-note"
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="e.g. UPI transaction note"
            className={fieldCls}
          />
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-md bg-emerald-700 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-800"
          >
            Save Payment
          </button>
        </div>
      </form>
    </Modal>
  );
};

export const RenewMembershipModal: React.FC<{
  student: StudentRecord | null;
  request?: RenewalRequest | null;
  onClose: () => void;
}> = ({ student, request, onClose }) => {
  const { activePlans, renewMembership, todayStr } = useGym();
  const [planId, setPlanId] = useState('');
  const [amountPaidNow, setAmountPaidNow] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('UPI');
  const [date, setDate] = useState(todayStr);
  const [note, setNote] = useState('');
  const [error, setError] = useState<string | null>(null);

  React.useEffect(() => {
    if (!student) return;
    const targetPlanId =
      request?.requestedPlanId ||
      activePlans.find((p) => p.id === student.planId)?.id ||
      activePlans[0]?.id ||
      '';
    const plan = activePlans.find((p) => p.id === targetPlanId);
    setPlanId(targetPlanId);
    setAmountPaidNow(plan ? String(plan.price) : '0');
    setMethod(request?.paymentMethod ?? student.paymentMethod);
    setDate(todayStr);
    setNote(request?.note ?? '');
    setError(null);
  }, [student, request, activePlans, todayStr]);

  const selectedPlan = activePlans.find((p) => p.id === planId);
  const previewDates = useMemo(() => {
    if (!student || !selectedPlan) return null;
    return computeRenewalDates(student.expiryDate, selectedPlan.durationMonths, todayStr);
  }, [student, selectedPlan, todayStr]);

  if (!student) return null;

  const handlePlanChange = (id: string) => {
    setPlanId(id);
    const p = activePlans.find((pl) => pl.id === id);
    if (p) setAmountPaidNow(String(p.price));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = renewMembership({
      studentRecordId: student.id,
      planId,
      amountPaidNow: Number(amountPaidNow || 0),
      method,
      date,
      note,
      fromRequestId: request?.id,
    });
    if (!res.ok) {
      setError(res.error || 'Could not renew membership.');
      return;
    }
    onClose();
  };

  return (
    <Modal
      open={Boolean(student)}
      onClose={onClose}
      title={request ? 'Approve & Renew Membership' : 'Renew Membership'}
      subtitle={`${student.fullName} · Previous expiry ${formatDisplayDate(student.expiryDate)}`}
      maxWidth="sm"
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {error && (
          <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            {error}
          </div>
        )}

        <div>
          <label htmlFor="ren-plan" className="block text-xs font-medium text-slate-700">
            Select Renewal Plan *
          </label>
          <select
            id="ren-plan"
            value={planId}
            onChange={(e) => handlePlanChange(e.target.value)}
            className={fieldCls}
          >
            {activePlans.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name} — {formatINR(p.price)} ({p.durationMonths}{' '}
                {p.durationMonths === 1 ? 'mo' : 'mos'})
              </option>
            ))}
          </select>
        </div>

        {previewDates && selectedPlan && (
          <div className="rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-sm space-y-1">
            <div className="flex justify-between">
              <span className="text-slate-500">New Period</span>
              <span className="font-mono text-xs font-medium text-slate-900 tabular-nums">
                {formatDisplayDate(previewDates.startDate)} → {formatDisplayDate(previewDates.expiryDate)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-slate-500">Renewal Fee</span>
              <span className="font-mono font-semibold text-slate-900 tabular-nums">
                {formatINR(selectedPlan.price)}
              </span>
            </div>
          </div>
        )}

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="ren-paid" className="block text-xs font-medium text-slate-700">
              Paid Now (₹)
            </label>
            <input
              id="ren-paid"
              type="number"
              min={0}
              value={amountPaidNow}
              onChange={(e) => setAmountPaidNow(e.target.value)}
              className={`${fieldCls} font-mono tabular-nums`}
            />
          </div>
          <div>
            <label htmlFor="ren-method" className="block text-xs font-medium text-slate-700">
              Payment Method
            </label>
            <select
              id="ren-method"
              value={method}
              onChange={(e) => setMethod(e.target.value as PaymentMethod)}
              className={fieldCls}
            >
              {PAYMENT_METHODS.map((m) => (
                <option key={m} value={m}>
                  {m}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="ren-date" className="block text-xs font-medium text-slate-700">
            Payment Date
          </label>
          <input
            id="ren-date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className={`${fieldCls} font-mono tabular-nums`}
          />
        </div>

        <div>
          <label htmlFor="ren-note" className="block text-xs font-medium text-slate-700">
            Note
          </label>
          <input
            id="ren-note"
            type="text"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Previous payment & membership history will be retained."
            className={fieldCls}
          />
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="submit"
            className="rounded-md bg-orange-600 px-4 py-2 text-sm font-medium text-white hover:bg-orange-700"
          >
            Confirm Renewal
          </button>
        </div>
      </form>
    </Modal>
  );
};

export const DeleteStudentModal: React.FC<{
  student: StudentRecord | null;
  onClose: () => void;
}> = ({ student, onClose }) => {
  const { payments, renewalRequests, deleteStudent } = useGym();
  const [error, setError] = useState<string | null>(null);

  React.useEffect(() => {
    setError(null);
  }, [student]);

  if (!student) return null;

  const paymentCount = payments.filter((p) => p.studentRecordId === student.id).length;
  const requestCount = renewalRequests.filter((r) => r.studentRecordId === student.id).length;

  const handleConfirm = () => {
    setError(null);
    const res = deleteStudent(student.id);
    if (!res.ok) {
      setError(res.error || 'Could not delete member.');
      return;
    }
    onClose();
  };

  return (
    <Modal
      open={Boolean(student)}
      onClose={onClose}
      title="Delete Member"
      subtitle={`${student.fullName} · ${student.studentId}`}
      maxWidth="sm"
    >
      <div className="space-y-4">
        {error && (
          <div role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            {error}
          </div>
        )}

        <p className="text-sm text-slate-600">
          Are you sure you want to permanently delete{' '}
          <span className="font-semibold text-slate-900">{student.fullName}</span>? This will also
          remove their membership history
          {paymentCount > 0 ? `, ${paymentCount} payment ${paymentCount === 1 ? 'receipt' : 'receipts'}` : ''}
          {requestCount > 0 ? `, and ${requestCount} renewal ${requestCount === 1 ? 'request' : 'requests'}` : ''}
          . This action cannot be undone.
        </p>

        <div className="rounded-md border border-red-200 bg-red-50/70 px-4 py-3 text-xs text-red-900 space-y-1">
          <div className="flex justify-between">
            <span className="text-red-700">Member ID</span>
            <span className="font-mono font-medium">{student.studentId}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-red-700">Plan</span>
            <span className="font-medium">{student.planName}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-red-700">Fees Recorded</span>
            <span className="font-mono font-medium tabular-nums">
              {formatINR(student.amountPaid)}
            </span>
          </div>
        </div>

        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
          <button
            type="button"
            onClick={onClose}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={handleConfirm}
            className="rounded-md bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
          >
            Delete Member
          </button>
        </div>
      </div>
    </Modal>
  );
};

