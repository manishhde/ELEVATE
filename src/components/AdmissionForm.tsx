import React, { useMemo, useState } from 'react';
import { Upload, X } from 'lucide-react';
import type { MembershipPlan, PaymentMethod } from '../types/gym';
import {
  calculateDues,
  calculateExpiryDate,
  extractNameCode,
  FITNESS_GOALS,
  formatDisplayDate,
  formatINR,
  getTodayDateString,
  MEDICAL_CONDITIONS,
} from '../lib/gymLogic';
import type { ActionResult, RegisterStudentInput } from '../context/GymContext';

interface AdmissionFormProps {
  nextStudentId: string;
  activePlans: MembershipPlan[];
  submitLabel: string;
  onSubmit: (input: RegisterStudentInput) => Promise<ActionResult<unknown>>;
  onSuccess?: () => void;
  onCancel?: () => void;
}

const PAYMENT_METHODS: PaymentMethod[] = ['UPI', 'Cash', 'Card', 'Bank Transfer'];

export const AdmissionForm: React.FC<AdmissionFormProps> = ({
  nextStudentId,
  activePlans,
  submitLabel,
  onSubmit,
  onSuccess,
  onCancel,
}) => {
  const today = getTodayDateString();
  const defaultPlan = activePlans[0];

  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [age, setAge] = useState('24');
  const [heightCm, setHeightCm] = useState('');
  const [weightKg, setWeightKg] = useState('');
  const [goal, setGoal] = useState('');
  const [medicalCondition, setMedicalCondition] = useState('');
  const [joiningDate, setJoiningDate] = useState(today);
  const [planId, setPlanId] = useState(defaultPlan?.id ?? '');
  const [startDate, setStartDate] = useState(today);
  const [amountPaid, setAmountPaid] = useState(defaultPlan ? String(defaultPlan.price) : '0');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('UPI');
  const [notes, setNotes] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string>('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const selectedPlan = useMemo(
    () => activePlans.find((p) => p.id === planId) ?? defaultPlan,
    [activePlans, planId, defaultPlan]
  );

  const expiryDate = useMemo(() => {
    if (!selectedPlan || !startDate) return '';
    try {
      return calculateExpiryDate(startDate, selectedPlan.durationMonths);
    } catch {
      return '';
    }
  }, [selectedPlan, startDate]);

  const totalFee = selectedPlan?.price ?? 0;
  const numericPaid = Number(amountPaid);
  const safePaid = Number.isFinite(numericPaid) && numericPaid >= 0 ? numericPaid : 0;
  const dueAmount = calculateDues(totalFee, safePaid);

  const handlePlanChange = (nextPlanId: string) => {
    setPlanId(nextPlanId);
    const plan = activePlans.find((p) => p.id === nextPlanId);
    if (plan) {
      setAmountPaid(String(plan.price));
    }
  };

  const handlePhotoSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      setError('Please choose a valid image file (JPG, PNG, or WebP).');
      return;
    }
    if (file.size > 1.5 * 1024 * 1024) {
      setError('Profile photo must be smaller than 1.5 MB.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoDataUrl(reader.result);
        setError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!selectedPlan) {
      setError('No active membership plan is available.');
      return;
    }
    setSubmitting(true);
    try {
      const result = await onSubmit({
        fullName,
        phone,
        email: email.trim() || undefined,
        age: Number(age),
        heightCm: heightCm.trim() ? Number(heightCm) : undefined,
        weightKg: weightKg.trim() ? Number(weightKg) : undefined,
        goal: goal.trim() || undefined,
        medicalCondition: medicalCondition.trim() || undefined,
        joiningDate,
        planId: selectedPlan.id,
        startDate,
        amountPaid: Number(amountPaid || 0),
        paymentMethod,
        profilePhotoUrl: photoDataUrl || undefined,
        notes: notes.trim() || undefined,
      });
      if (!result.ok) {
        setError(result.error || 'Could not save admission.');
        return;
      }
      onSuccess?.();
    } finally {
      setSubmitting(false);
    }
  };

  const assignedIdPreview = useMemo(() => {
    const seqMatch = /(\d{4})$/.exec(nextStudentId);
    const seq = seqMatch ? seqMatch[1] : '1001';
    const nameCode = extractNameCode(fullName);
    return `ELEVATE-${nameCode}-${seq}`;
  }, [nextStudentId, fullName]);

  const fieldCls =
    'mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20';

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      {error && (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
        >
          {error}
        </div>
      )}

      {/* Auto-generated Student ID preview */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-3 text-sm">
        <div>
          <span className="text-slate-500">Assigned Student ID</span>
          <span className="ml-2 font-mono font-semibold text-slate-900 tabular-nums">
            {assignedIdPreview}
          </span>
        </div>
        <span className="text-xs text-slate-500">
          Student signs in using this ID only
        </span>
      </div>

      {/* Personal Details */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="adm-name" className="block text-xs font-medium text-slate-700">
            Full Name *
          </label>
          <input
            id="adm-name"
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="e.g. Aarav Mehta"
            className={fieldCls}
          />
        </div>

        <div>
          <label htmlFor="adm-phone" className="block text-xs font-medium text-slate-700">
            Mobile Number *
          </label>
          <input
            id="adm-phone"
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            placeholder="10-digit mobile number"
            className={`${fieldCls} font-mono tabular-nums`}
          />
        </div>

        <div>
          <label htmlFor="adm-email" className="block text-xs font-medium text-slate-700">
            Email <span className="text-slate-400 font-normal">(optional)</span>
          </label>
          <input
            id="adm-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="name@example.com"
            className={fieldCls}
          />
        </div>

        <div>
          <label htmlFor="adm-age" className="block text-xs font-medium text-slate-700">
            Age *
          </label>
          <input
            id="adm-age"
            type="number"
            min={12}
            max={100}
            required
            value={age}
            onChange={(e) => setAge(e.target.value)}
            className={`${fieldCls} font-mono tabular-nums`}
          />
        </div>
      </div>

      {/* Height, Weight & Fitness Goal */}
      <div className="grid grid-cols-1 gap-4 border-t border-slate-200 pt-4 sm:grid-cols-3">
        <div>
          <label htmlFor="adm-height" className="block text-xs font-medium text-slate-700">
            Height (cm) <span className="text-slate-400 font-normal">(optional)</span>
          </label>
          <input
            id="adm-height"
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
          <label htmlFor="adm-weight" className="block text-xs font-medium text-slate-700">
            Weight (kg) <span className="text-slate-400 font-normal">(optional)</span>
          </label>
          <input
            id="adm-weight"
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
          <label htmlFor="adm-goal" className="block text-xs font-medium text-slate-700">
            Fitness Goal <span className="text-slate-400 font-normal">(optional)</span>
          </label>
          <select
            id="adm-goal"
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
          <label htmlFor="adm-medical" className="block text-xs font-medium text-slate-700">
            Medical Condition <span className="text-slate-400 font-normal">(optional)</span>
          </label>
          <input
            id="adm-medical"
            type="text"
            list="adm-medical-options"
            value={medicalCondition}
            onChange={(e) => setMedicalCondition(e.target.value)}
            placeholder="e.g. None, Asthma, Knee injury, Back pain"
            className={fieldCls}
          />
          <datalist id="adm-medical-options">
            {MEDICAL_CONDITIONS.map((item) => (
              <option key={item} value={item} />
            ))}
          </datalist>
        </div>
      </div>

      {/* Membership Plan & Dates */}
      <div className="grid grid-cols-1 gap-4 border-t border-slate-200 pt-4 sm:grid-cols-3">
        <div className="sm:col-span-3">
          <label htmlFor="adm-plan" className="block text-xs font-medium text-slate-700">
            Membership Plan *
          </label>
          <select
            id="adm-plan"
            value={selectedPlan?.id ?? ''}
            onChange={(e) => handlePlanChange(e.target.value)}
            className={fieldCls}
          >
            {activePlans.map((plan) => (
              <option key={plan.id} value={plan.id}>
                {plan.name} — {plan.durationMonths} {plan.durationMonths === 1 ? 'month' : 'months'} ({formatINR(plan.price)})
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="adm-joining" className="block text-xs font-medium text-slate-700">
            Joining Date *
          </label>
          <input
            id="adm-joining"
            type="date"
            required
            value={joiningDate}
            onChange={(e) => setJoiningDate(e.target.value)}
            className={`${fieldCls} font-mono tabular-nums`}
          />
        </div>

        <div>
          <label htmlFor="adm-start" className="block text-xs font-medium text-slate-700">
            Plan Start Date *
          </label>
          <input
            id="adm-start"
            type="date"
            required
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className={`${fieldCls} font-mono tabular-nums`}
          />
        </div>

        <div>
          <span className="block text-xs font-medium text-slate-700">Plan Expiry Date</span>
          <div className="mt-1 flex h-[38px] items-center rounded-md border border-slate-200 bg-slate-50 px-3 font-mono text-sm font-medium text-slate-800 tabular-nums">
            {expiryDate ? formatDisplayDate(expiryDate) : '—'}
          </div>
        </div>
      </div>

      {/* Payment Breakdown */}
      <div className="grid grid-cols-1 gap-4 border-t border-slate-200 pt-4 sm:grid-cols-2">
        <div>
          <label htmlFor="adm-paid" className="block text-xs font-medium text-slate-700">
            Amount Paid Now (₹) *
          </label>
          <input
            id="adm-paid"
            type="number"
            min={0}
            max={totalFee}
            required
            value={amountPaid}
            onChange={(e) => setAmountPaid(e.target.value)}
            className={`${fieldCls} font-mono tabular-nums`}
          />
        </div>

        <div>
          <label htmlFor="adm-method" className="block text-xs font-medium text-slate-700">
            Payment Method *
          </label>
          <select
            id="adm-method"
            value={paymentMethod}
            onChange={(e) => setPaymentMethod(e.target.value as PaymentMethod)}
            className={fieldCls}
          >
            {PAYMENT_METHODS.map((m) => (
              <option key={m} value={m}>
                {m}
              </option>
            ))}
          </select>
        </div>

        {/* Summary ledger line */}
        <div className="sm:col-span-2 grid grid-cols-3 gap-3 rounded-md border border-slate-200 bg-slate-50 px-4 py-3 text-sm">
          <div>
            <div className="text-xs text-slate-500">Total Plan Fee</div>
            <div className="mt-0.5 font-mono font-semibold text-slate-900 tabular-nums">
              {formatINR(totalFee)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Amount Paid</div>
            <div className="mt-0.5 font-mono font-semibold text-emerald-700 tabular-nums">
              {formatINR(Math.min(safePaid, totalFee))}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Remaining Due</div>
            <div
              className={`mt-0.5 font-mono font-semibold tabular-nums ${
                dueAmount > 0 ? 'text-amber-700' : 'text-slate-700'
              }`}
            >
              {formatINR(dueAmount)}
            </div>
          </div>
        </div>
      </div>

      {/* Optional Photo & Notes */}
      <div className="grid grid-cols-1 gap-4 border-t border-slate-200 pt-4 sm:grid-cols-2">
        <div>
          <span className="block text-xs font-medium text-slate-700">
            Profile Photo <span className="text-slate-400 font-normal">(optional)</span>
          </span>
          <div className="mt-1 flex items-center gap-3">
            {photoDataUrl ? (
              <div className="relative">
                <img
                  src={photoDataUrl}
                  alt="Selected profile preview"
                  className="h-12 w-12 rounded-full border border-slate-300 object-cover"
                />
                <button
                  type="button"
                  onClick={() => setPhotoDataUrl('')}
                  aria-label="Remove profile photo"
                  className="absolute -right-1 -top-1 rounded-full bg-slate-900 p-0.5 text-white hover:bg-red-600"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ) : (
              <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-dashed border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:border-slate-400 hover:bg-slate-50">
                <Upload className="h-3.5 w-3.5 text-slate-500" />
                <span>Upload photo</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoSelect}
                  className="sr-only"
                />
              </label>
            )}
            <span className="text-xs text-slate-500">JPG or PNG, max 1.5 MB</span>
          </div>
        </div>

        <div>
          <label htmlFor="adm-notes" className="block text-xs font-medium text-slate-700">
            Notes <span className="text-slate-400 font-normal">(optional)</span>
          </label>
          <input
            id="adm-notes"
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Preferred slot, trainer preference, etc."
            className={fieldCls}
          />
        </div>
      </div>

      {/* Actions */}
      <div className="flex items-center justify-end gap-3 border-t border-slate-200 pt-4">
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            Cancel
          </button>
        )}
        <button
          type="submit"
          disabled={submitting || activePlans.length === 0}
          className="rounded-md bg-orange-600 px-5 py-2 text-sm font-medium text-white transition-colors hover:bg-orange-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2 disabled:opacity-60"
        >
          {submitting ? 'Saving...' : submitLabel}
        </button>
      </div>
    </form>
  );
};
