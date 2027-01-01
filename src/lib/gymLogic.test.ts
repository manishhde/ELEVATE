import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildPaymentsCsv,
  buildStudentsCsv,
  calculateBmi,
  calculateDues,
  calculateExpiryDate,
  calculateRemainingDays,
  computeDashboardStats,
  computeRenewalDates,
  deriveMembershipStatus,
  escapeCsvCell,
  extractNameCode,
  filterStudents,
  formatINR,
  generateNextReceiptNo,
  generateNextStudentId,
  getExpiryReminderLevel,
  normalizeAccessId,
  OWNER_ACCESS_ID,
  validateIndianPhone,
} from './gymLogic';
import type { PaymentRecord, StudentRecord } from '../types/gym';

function makeStudent(overrides: Partial<StudentRecord> = {}): StudentRecord {
  return {
    id: 's1',
    studentId: 'IPG-1001',
    fullName: 'Rahul Sharma',
    phone: '9876543210',
    email: 'rahul@ironpulse.in',
    age: 26,
    joiningDate: '2026-12-01',
    planId: 'plan-1m',
    planName: 'Monthly Strength',
    planDurationMonths: 1,
    startDate: '2026-12-01',
    expiryDate: '2027-01-01',
    totalFee: 2500,
    amountPaid: 2000,
    dueAmount: 500,
    paymentMethod: 'UPI',
    approvalStatus: 'approved',
    isActive: true,
    registeredBy: 'owner',
    history: [],
    createdAt: '2026-12-01T10:00:00.000Z',
    updatedAt: '2026-12-01T10:00:00.000Z',
    ...overrides,
  };
}

test('calculateExpiryDate adds months and clamps month-end safely', () => {
  assert.equal(calculateExpiryDate('2026-01-31', 1), '2026-02-28');
  assert.equal(calculateExpiryDate('2028-01-31', 1), '2028-02-29'); // leap year
  assert.equal(calculateExpiryDate('2026-12-15', 3), '2027-03-15');
  assert.equal(calculateExpiryDate('2026-12-01', 12), '2027-12-01');
});

test('calculateRemainingDays returns positive, zero, and negative counts', () => {
  assert.equal(calculateRemainingDays('2026-12-30', '2026-12-26'), 4);
  assert.equal(calculateRemainingDays('2026-12-26', '2026-12-26'), 0);
  assert.equal(calculateRemainingDays('2026-12-24', '2026-12-26'), -2);
});

test('calculateDues never returns negative amounts', () => {
  assert.equal(calculateDues(5000, 3200), 1800);
  assert.equal(calculateDues(5000, 5000), 0);
  assert.equal(calculateDues(5000, 6000), 0);
});

test('deriveMembershipStatus and reminders handle all states accurately', () => {
  const today = '2026-12-26';

  const active = makeStudent({ expiryDate: '2027-01-20' });
  assert.equal(deriveMembershipStatus(active, today), 'Active');
  assert.equal(getExpiryReminderLevel(active, today), null);

  const soon7 = makeStudent({ expiryDate: '2027-01-01' });
  assert.equal(deriveMembershipStatus(soon7, today), 'Expiring Soon');
  assert.equal(getExpiryReminderLevel(soon7, today), '7-day');

  const soon1 = makeStudent({ expiryDate: '2026-12-27' });
  assert.equal(deriveMembershipStatus(soon1, today), 'Expiring Soon');
  assert.equal(getExpiryReminderLevel(soon1, today), '1-day');

  const expired = makeStudent({ expiryDate: '2026-12-20' });
  assert.equal(deriveMembershipStatus(expired, today), 'Expired');
  assert.equal(getExpiryReminderLevel(expired, today), 'expired');

  const pending = makeStudent({ approvalStatus: 'pending' });
  assert.equal(deriveMembershipStatus(pending, today), 'Pending Approval');
  assert.equal(getExpiryReminderLevel(pending, today), null);

  const inactive = makeStudent({ isActive: false });
  assert.equal(deriveMembershipStatus(inactive, today), 'Inactive');
  assert.equal(getExpiryReminderLevel(inactive, today), null);
});

test('computeRenewalDates extends active plan from expiry and expired plan from today', () => {
  const today = '2026-12-26';
  const activeRenew = computeRenewalDates('2027-01-05', 3, today);
  assert.deepEqual(activeRenew, { startDate: '2027-01-05', expiryDate: '2027-04-05' });

  const expiredRenew = computeRenewalDates('2026-12-10', 3, today);
  assert.deepEqual(expiredRenew, { startDate: '2026-12-26', expiryDate: '2027-03-26' });
});

test('ID and receipt generators increment sequentially with ELEVATE format', () => {
  assert.equal(extractNameCode('Rahul Sharma'), 'RASH');
  assert.equal(extractNameCode('Ananya Verma'), 'ANVE');
  assert.equal(extractNameCode('Arjun'), 'ARJU');
  assert.equal(extractNameCode('Al'), 'ALXX');
  assert.equal(extractNameCode("Karan O'Brien"), 'KAOB');
  assert.equal(extractNameCode(''), 'MEMB');

  assert.equal(generateNextStudentId([], 'Rahul Sharma'), 'ELEVATE-RASH-1001');
  assert.equal(
    generateNextStudentId(['ELEVATE-RASH-1002', 'ELEVATE-ANVE-1010', 'ELEVATE-KAMA-1005'], 'Meera Iyer'),
    'ELEVATE-MEIY-1011'
  );
  assert.equal(generateNextReceiptNo(['RCP-2026-004', 'RCP-2026-011'], '2026-12-26'), 'RCP-2026-012');
});

test('computeDashboardStats calculates accurate totals and counts', () => {
  const today = '2026-12-26';
  const students: StudentRecord[] = [
    makeStudent({ id: '1', joiningDate: today, expiryDate: '2027-02-01', totalFee: 6000, amountPaid: 4000, dueAmount: 2000 }),
    makeStudent({ id: '2', joiningDate: '2026-11-20', expiryDate: '2026-12-29', totalFee: 2500, amountPaid: 2500, dueAmount: 0 }),
    makeStudent({ id: '3', joiningDate: '2026-10-01', expiryDate: '2026-12-15', totalFee: 5000, amountPaid: 3500, dueAmount: 1500 }),
    makeStudent({ id: '4', joiningDate: today, approvalStatus: 'pending', totalFee: 2500, amountPaid: 1000, dueAmount: 1500 }),
  ];

  const payments: PaymentRecord[] = [
    {
      id: 'p1',
      receiptNo: 'RCP-2026-001',
      studentRecordId: '1',
      studentId: 'IPG-1001',
      studentName: 'A',
      amount: 4000,
      method: 'UPI',
      date: '2026-12-26',
      type: 'Admission',
      recordedBy: 'Owner',
      createdAt: '2026-12-26T00:00:00Z',
    },
    {
      id: 'p2',
      receiptNo: 'RCP-2026-002',
      studentRecordId: '2',
      studentId: 'IPG-1002',
      studentName: 'B',
      amount: 2500,
      method: 'Cash',
      date: '2026-11-20',
      type: 'Admission',
      recordedBy: 'Owner',
      createdAt: '2026-11-20T00:00:00Z',
    },
  ];

  const stats = computeDashboardStats(students, payments, 2, today);
  assert.equal(stats.totalStudents, 4);
  assert.equal(stats.activeMemberships, 2);
  assert.equal(stats.expiringWithin7Days, 1);
  assert.equal(stats.expiredMemberships, 1);
  assert.equal(stats.pendingApprovals, 1);
  assert.equal(stats.pendingRenewals, 2);
  assert.equal(stats.todayAdmissions, 2);
  assert.equal(stats.totalFeesCollected, 6500);
  assert.equal(stats.monthlyRevenue, 4000);
  assert.equal(stats.totalPendingDues, 5000);
});

test('filterStudents filters by search and status tabs', () => {
  const today = '2026-12-26';
  const students = [
    makeStudent({ id: '1', fullName: 'Aarav Mehta', phone: '9811111111', expiryDate: '2027-02-01', totalFee: 6000, amountPaid: 4000 }),
    makeStudent({ id: '2', fullName: 'Priya Nair', phone: '9822222222', expiryDate: '2026-12-28', totalFee: 2500, amountPaid: 2500 }),
    makeStudent({ id: '3', fullName: 'Vikram Singh', phone: '9833333333', expiryDate: '2026-12-01', totalFee: 2500, amountPaid: 2000 }),
  ];

  assert.equal(filterStudents(students, '', 'unpaid', today).length, 2);
  assert.equal(filterStudents(students, '', 'expiring', today).length, 1);
  assert.equal(filterStudents(students, 'priya', 'all', today)[0].fullName, 'Priya Nair');
  assert.equal(filterStudents(students, '983333', 'expired', today).length, 1);
});

test('formatINR formats Indian currency grouping cleanly', () => {
  assert.equal(formatINR(125000), '₹1,25,000');
  assert.equal(formatINR(0), '₹0');
});

test('CSV export neutralizes formula injection and preserves headers', () => {
  assert.equal(escapeCsvCell('=CMD()'), "'=CMD()");
  assert.equal(escapeCsvCell('Hello, "Gym"'), '"Hello, ""Gym"""');

  const csv = buildStudentsCsv(
    [
      makeStudent({
        fullName: 'Riya, Verma',
        heightCm: 165,
        weightKg: 60.5,
        goal: 'Weight Loss',
        medicalCondition: 'Asthma',
      }),
    ],
    '2026-12-26'
  );
  assert.ok(
    csv.startsWith('Student ID,Full Name,Phone,Email,Age,Height (cm),Weight (kg),Goal,Medical Condition,')
  );
  assert.ok(csv.includes('"Riya, Verma"'));
  assert.ok(csv.includes('165,60.5,Weight Loss,Asthma'));

  const pCsv = buildPaymentsCsv([
    {
      id: 'p1',
      receiptNo: 'RCP-2026-001',
      studentRecordId: 's1',
      studentId: 'IPG-1001',
      studentName: 'Rahul',
      amount: 2500,
      method: 'UPI',
      date: '2026-12-26',
      type: 'Admission',
      recordedBy: 'Owner',
      createdAt: '2026-12-26T00:00:00Z',
    },
  ]);
  assert.ok(pCsv.includes('RCP-2026-001'));
});

test('validateIndianPhone accepts 10-digit and +91 numbers', () => {
  assert.equal(validateIndianPhone('9876543210'), true);
  assert.equal(validateIndianPhone('+91 98765 43210'), true);
  assert.equal(validateIndianPhone('12345'), false);
});

test('normalizeAccessId and OWNER_ACCESS_ID handle casing and whitespace', () => {
  assert.equal(OWNER_ACCESS_ID, 'ELEVATE');
  assert.equal(normalizeAccessId('  elevate '), 'ELEVATE');
  assert.equal(normalizeAccessId('ipg-1001'), 'IPG-1001');
});

test('calculateBmi computes BMI and category accurately', () => {
  assert.deepEqual(calculateBmi(175, 70), { value: 22.9, category: 'Normal' });
  assert.deepEqual(calculateBmi(170, 50), { value: 17.3, category: 'Underweight' });
  assert.deepEqual(calculateBmi(170, 80), { value: 27.7, category: 'Overweight' });
  assert.deepEqual(calculateBmi(undefined, 70), null);
  assert.deepEqual(calculateBmi(0, 70), null);
});
