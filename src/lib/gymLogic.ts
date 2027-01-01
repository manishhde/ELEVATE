import type {
  DashboardStats,
  DerivedMembershipStatus,
  ExpiryReminderLevel,
  PaymentRecord,
  StudentRecord,
} from '../types/gym';

export const OWNER_ACCESS_ID = 'ELEVATE';

export const FITNESS_GOALS = [
  'Weight Loss',
  'Muscle Gain',
  'General Fitness',
  'Strength Training',
  'Endurance / Stamina',
  'Flexibility & Mobility',
  'Athletic Performance',
] as const;

export const MEDICAL_CONDITIONS = [
  'None',
  'Asthma',
  'Diabetes',
  'High Blood Pressure',
  'Heart Condition',
  'Knee / Joint Injury',
  'Back Pain / Slip Disc',
  'Thyroid',
] as const;

/** Calculates BMI from height in cm and weight in kg when both are valid positive numbers. */
export function calculateBmi(
  heightCm?: number,
  weightKg?: number
): { value: number; category: string } | null {
  if (
    typeof heightCm !== 'number' ||
    typeof weightKg !== 'number' ||
    !Number.isFinite(heightCm) ||
    !Number.isFinite(weightKg) ||
    heightCm <= 0 ||
    weightKg <= 0
  ) {
    return null;
  }
  const heightM = heightCm / 100;
  const bmi = Math.round((weightKg / (heightM * heightM)) * 10) / 10;
  let category = 'Normal';
  if (bmi < 18.5) category = 'Underweight';
  else if (bmi >= 30) category = 'Obese';
  else if (bmi >= 25) category = 'Overweight';
  return { value: bmi, category };
}

/** Normalizes a Student or Owner access ID for matching. */
export function normalizeAccessId(rawId: string): string {
  return rawId.trim().toUpperCase();
}

/** Returns YYYY-MM-DD in local time. */
export function getTodayDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Parses YYYY-MM-DD cleanly at UTC midnight to avoid DST shifts. */
export function parseIsoDate(dateStr: string): Date {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateStr.trim());
  if (!match) {
    throw new Error(`Invalid date format: "${dateStr}". Expected YYYY-MM-DD.`);
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  return new Date(Date.UTC(year, month - 1, day));
}

function formatUtcDate(d: Date): string {
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, '0');
  const day = String(d.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

/**
 * Adds durationMonths to a start date (YYYY-MM-DD) safely clamping month-end days
 * (e.g. Jan 31 + 1 month -> Feb 28 / Feb 29).
 */
export function calculateExpiryDate(startDate: string, durationMonths: number): string {
  if (!Number.isFinite(durationMonths) || durationMonths <= 0) {
    throw new Error('Plan duration must be a positive number of months.');
  }
  const start = parseIsoDate(startDate);
  const startDay = start.getUTCDate();
  const targetYearMonth = start.getUTCMonth() + Math.round(durationMonths);
  const targetYear = start.getUTCFullYear() + Math.floor(targetYearMonth / 12);
  const targetMonth = ((targetYearMonth % 12) + 12) % 12;

  const lastDayOfTargetMonth = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  const clampedDay = Math.min(startDay, lastDayOfTargetMonth);
  const expiry = new Date(Date.UTC(targetYear, targetMonth, clampedDay));
  return formatUtcDate(expiry);
}

/** Whole calendar days from todayStr to expiryDate (negative when expired). */
export function calculateRemainingDays(expiryDate: string, todayStr: string = getTodayDateString()): number {
  const todayMs = parseIsoDate(todayStr).getTime();
  const expiryMs = parseIsoDate(expiryDate).getTime();
  return Math.round((expiryMs - todayMs) / (24 * 60 * 60 * 1000));
}

/** Always non-negative due amount. */
export function calculateDues(totalFee: number, amountPaid: number): number {
  const safeTotal = Number.isFinite(totalFee) ? Math.max(0, totalFee) : 0;
  const safePaid = Number.isFinite(amountPaid) ? Math.max(0, amountPaid) : 0;
  return Math.max(0, Math.round(safeTotal - safePaid));
}

/**
 * Computes the next active window on renewal:
 * - If current membership is still active (expiry >= today), extends from current expiryDate.
 * - If expired, starts fresh from todayStr.
 */
export function computeRenewalDates(
  currentExpiryDate: string,
  durationMonths: number,
  todayStr: string = getTodayDateString()
): { startDate: string; expiryDate: string } {
  const remaining = calculateRemainingDays(currentExpiryDate, todayStr);
  const startDate = remaining >= 0 ? currentExpiryDate : todayStr;
  const expiryDate = calculateExpiryDate(startDate, durationMonths);
  return { startDate, expiryDate };
}

/** Derives canonical membership status automatically from approval, active flag, and expiry date. */
export function deriveMembershipStatus(
  student: Pick<StudentRecord, 'approvalStatus' | 'isActive' | 'expiryDate'>,
  todayStr: string = getTodayDateString()
): DerivedMembershipStatus {
  if (student.approvalStatus === 'pending') return 'Pending Approval';
  if (!student.isActive || student.approvalStatus === 'rejected') return 'Inactive';

  const days = calculateRemainingDays(student.expiryDate, todayStr);
  if (days < 0) return 'Expired';
  if (days <= 7) return 'Expiring Soon';
  return 'Active';
}

/** Reminder buckets for 7-day, 1-day, and already-expired notifications. */
export function getExpiryReminderLevel(
  student: Pick<StudentRecord, 'approvalStatus' | 'isActive' | 'expiryDate'>,
  todayStr: string = getTodayDateString()
): ExpiryReminderLevel {
  if (student.approvalStatus !== 'approved' || !student.isActive) return null;
  const days = calculateRemainingDays(student.expiryDate, todayStr);
  if (days < 0) return 'expired';
  if (days <= 1) return '1-day';
  if (days <= 7) return '7-day';
  return null;
}

/**
 * Extracts a 4-letter uppercase code: first 2 letters of first name + first 2 letters of last name.
 * For single-word names, takes up to first 4 letters and pads with 'X' if shorter.
 */
export function extractNameCode(fullName: string): string {
  const parts = fullName
    .trim()
    .split(/\s+/)
    .map((p) => p.replace(/[^a-zA-Z]/g, '').toUpperCase())
    .filter(Boolean);

  if (parts.length === 0) return 'MEMB';
  if (parts.length === 1) {
    return parts[0].slice(0, 4).padEnd(4, 'X');
  }
  const firstTwo = parts[0].slice(0, 2).padEnd(2, 'X');
  const lastTwo = parts[parts.length - 1].slice(0, 2).padEnd(2, 'X');
  return `${firstTwo}${lastTwo}`;
}

/** Auto-generates next sequential Student ID like ELEVATE-RASH-1009. */
export function generateNextStudentId(
  existingStudentIds: string[],
  fullName = '',
  prefix = 'ELEVATE'
): string {
  let maxNum = 1000;
  for (const id of existingStudentIds) {
    const match = /(\d{4})$/.exec(id) || /(\d+)$/.exec(id);
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxNum) {
        maxNum = n;
      }
    }
  }
  const nextNum = String(maxNum + 1).padStart(4, '0');
  const nameCode = extractNameCode(fullName);
  return `${prefix}-${nameCode}-${nextNum}`;
}

/** Generates next receipt number like RCP-2026-009. */
export function generateNextReceiptNo(existingReceiptNos: string[], todayStr: string = getTodayDateString()): string {
  const year = todayStr.slice(0, 4);
  let maxSeq = 0;
  for (const r of existingReceiptNos) {
    const match = /(\d+)$/.exec(r);
    if (match) {
      const n = Number(match[1]);
      if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
    }
  }
  return `RCP-${year}-${String(maxSeq + 1).padStart(3, '0')}`;
}

/** Formats amounts in Indian Rupee format (₹1,25,000). */
export function formatINR(amount: number): string {
  const safe = Number.isFinite(amount) ? Math.round(amount) : 0;
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 0,
  }).format(safe);
}

/** Formats YYYY-MM-DD as readable date e.g. 26 Dec 2026. */
export function formatDisplayDate(dateStr: string): string {
  if (!dateStr) return '—';
  try {
    const d = parseIsoDate(dateStr);
    return new Intl.DateTimeFormat('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(d);
  } catch {
    return dateStr;
  }
}

/** Computes all Owner Dashboard live statistics from current records. */
export function computeDashboardStats(
  students: StudentRecord[],
  payments: PaymentRecord[],
  pendingRenewalsCount: number = 0,
  todayStr: string = getTodayDateString()
): DashboardStats {
  const monthPrefix = todayStr.slice(0, 7); // YYYY-MM

  let activeMemberships = 0;
  let expiredMemberships = 0;
  let expiringWithin7Days = 0;
  let pendingApprovals = 0;
  let inactiveMembers = 0;
  let totalPendingDues = 0;
  let todayAdmissions = 0;

  for (const student of students) {
    const status = deriveMembershipStatus(student, todayStr);
    if (status === 'Pending Approval') {
      pendingApprovals += 1;
    } else if (status === 'Inactive') {
      inactiveMembers += 1;
    } else if (status === 'Expired') {
      expiredMemberships += 1;
    } else if (status === 'Expiring Soon') {
      activeMemberships += 1;
      expiringWithin7Days += 1;
    } else if (status === 'Active') {
      activeMemberships += 1;
    }

    if (student.approvalStatus !== 'rejected') {
      totalPendingDues += calculateDues(student.totalFee, student.amountPaid);
    }

    if (student.joiningDate === todayStr) {
      todayAdmissions += 1;
    }
  }

  let totalFeesCollected = 0;
  let monthlyRevenue = 0;
  for (const p of payments) {
    const amt = Number.isFinite(p.amount) ? p.amount : 0;
    totalFeesCollected += amt;
    if (p.date.startsWith(monthPrefix)) {
      monthlyRevenue += amt;
    }
  }

  return {
    totalStudents: students.length,
    activeMemberships,
    expiredMemberships,
    expiringWithin7Days,
    pendingApprovals,
    pendingRenewals: pendingRenewalsCount,
    inactiveMembers,
    totalFeesCollected: Math.round(totalFeesCollected),
    totalPendingDues: Math.round(totalPendingDues),
    todayAdmissions,
    monthlyRevenue: Math.round(monthlyRevenue),
  };
}

/** Filters student list based on search term and status filter tab. */
export function filterStudents(
  students: StudentRecord[],
  searchQuery: string,
  statusFilter: 'all' | 'active' | 'expired' | 'expiring' | 'unpaid' | 'pending' | 'inactive',
  todayStr: string = getTodayDateString()
): StudentRecord[] {
  const q = searchQuery.trim().toLowerCase();

  return students.filter((student) => {
    const status = deriveMembershipStatus(student, todayStr);
    const due = calculateDues(student.totalFee, student.amountPaid);

    if (statusFilter === 'active' && status !== 'Active' && status !== 'Expiring Soon') return false;
    if (statusFilter === 'expired' && status !== 'Expired') return false;
    if (statusFilter === 'expiring' && status !== 'Expiring Soon') return false;
    if (statusFilter === 'unpaid' && due <= 0) return false;
    if (statusFilter === 'pending' && status !== 'Pending Approval') return false;
    if (statusFilter === 'inactive' && status !== 'Inactive') return false;

    if (!q) return true;
    return (
      student.fullName.toLowerCase().includes(q) ||
      student.studentId.toLowerCase().includes(q) ||
      student.phone.toLowerCase().includes(q) ||
      (student.email || '').toLowerCase().includes(q) ||
      (student.goal || '').toLowerCase().includes(q) ||
      (student.medicalCondition || '').toLowerCase().includes(q) ||
      student.planName.toLowerCase().includes(q)
    );
  });
}

/** Safely escapes a cell for CSV export and neutralizes spreadsheet formula injection. */
export function escapeCsvCell(value: string | number | undefined | null): string {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function buildStudentsCsv(students: StudentRecord[], todayStr: string = getTodayDateString()): string {
  const headers = [
    'Student ID',
    'Full Name',
    'Phone',
    'Email',
    'Age',
    'Height (cm)',
    'Weight (kg)',
    'Goal',
    'Medical Condition',
    'Joining Date',
    'Plan',
    'Start Date',
    'Expiry Date',
    'Remaining Days',
    'Status',
    'Total Fee (INR)',
    'Paid Amount (INR)',
    'Due Amount (INR)',
    'Payment Method',
  ];

  const rows = students.map((s) => [
    s.studentId,
    s.fullName,
    s.phone,
    s.email || '',
    s.age,
    s.heightCm ?? '',
    s.weightKg ?? '',
    s.goal || '',
    s.medicalCondition || '',
    s.joiningDate,
    s.planName,
    s.startDate,
    s.expiryDate,
    calculateRemainingDays(s.expiryDate, todayStr),
    deriveMembershipStatus(s, todayStr),
    s.totalFee,
    s.amountPaid,
    calculateDues(s.totalFee, s.amountPaid),
    s.paymentMethod,
  ]);

  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

export function buildPaymentsCsv(payments: PaymentRecord[]): string {
  const headers = [
    'Receipt No',
    'Date',
    'Student ID',
    'Student Name',
    'Payment Type',
    'Method',
    'Amount (INR)',
    'Note',
    'Recorded By',
  ];

  const rows = payments.map((p) => [
    p.receiptNo,
    p.date,
    p.studentId,
    p.studentName,
    p.type,
    p.method,
    p.amount,
    p.note || '',
    p.recordedBy,
  ]);

  return [headers, ...rows].map((row) => row.map(escapeCsvCell).join(',')).join('\n');
}

export function validateIndianPhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, '');
  return digits.length === 10 || (digits.length === 12 && digits.startsWith('91'));
}

export function validateEmailOptional(email: string): boolean {
  const trimmed = email.trim();
  if (!trimmed) return true;
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

/** Shifts a YYYY-MM-DD date by deltaDays (used for deterministic seeding). */
export function addDays(dateStr: string, deltaDays: number): string {
  const d = parseIsoDate(dateStr);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return formatUtcDate(d);
}
