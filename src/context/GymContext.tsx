import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type {
  AuthSession,
  DashboardStats,
  GymDatabaseState,
  MembershipPlan,
  PaymentMethod,
  PaymentRecord,
  RenewalRequest,
  StudentRecord,
} from '../types/gym';
import {
  calculateDues,
  calculateExpiryDate,
  computeDashboardStats,
  computeRenewalDates,
  generateNextReceiptNo,
  generateNextStudentId,
  getTodayDateString,
  normalizeAccessId,
  OWNER_ACCESS_ID,
  validateEmailOptional,
  validateIndianPhone,
} from '../lib/gymLogic';
import { generateId, hashPassword, verifyPassword } from '../lib/crypto';
import { loadDatabase, loadSession, saveDatabase, saveSession } from '../lib/storage';

export interface RegisterStudentInput {
  fullName: string;
  phone: string;
  email?: string;
  age: number;
  heightCm?: number;
  weightKg?: number;
  goal?: string;
  medicalCondition?: string;
  joiningDate: string;
  planId: string;
  startDate: string;
  amountPaid: number;
  paymentMethod: PaymentMethod;
  profilePhotoUrl?: string;
  notes?: string;
}

export interface UpdateStudentInput {
  fullName: string;
  phone: string;
  email?: string;
  age: number;
  heightCm?: number;
  weightKg?: number;
  goal?: string;
  medicalCondition?: string;
  planId: string;
  startDate: string;
  expiryDate: string;
  totalFee: number;
  profilePhotoUrl?: string;
  notes?: string;
}

export interface RecordPaymentInput {
  studentRecordId: string;
  amount: number;
  method: PaymentMethod;
  date: string;
  note?: string;
}

export interface RenewMembershipInput {
  studentRecordId: string;
  planId: string;
  amountPaidNow: number;
  method: PaymentMethod;
  date: string;
  note?: string;
  fromRequestId?: string;
}

export interface PlanInput {
  name: string;
  durationMonths: number;
  price: number;
  description: string;
}

export interface ActionResult<T = undefined> {
  ok: boolean;
  error?: string;
  data?: T;
}

interface GymContextValue {
  ready: boolean;
  session: AuthSession | null;
  todayStr: string;
  plans: MembershipPlan[];
  activePlans: MembershipPlan[];
  // Owner-only collections (empty arrays when signed in as student for strict data isolation)
  students: StudentRecord[];
  payments: PaymentRecord[];
  renewalRequests: RenewalRequest[];
  stats: DashboardStats;
  nextStudentId: string;
  // Student-scoped selectors
  myStudent: StudentRecord | null;
  myPayments: PaymentRecord[];
  myRenewalRequests: RenewalRequest[];
  // Auth
  loginStudentById: (studentId: string) => ActionResult<AuthSession>;
  loginOwner: (ownerId: string, password: string) => Promise<ActionResult<AuthSession>>;
  changeOwnerPassword: (currentPassword: string, newPassword: string) => Promise<ActionResult>;
  logout: () => void;
  // Owner actions (role-guarded)
  addStudentByOwner: (input: RegisterStudentInput) => Promise<ActionResult<StudentRecord>>;
  updateStudent: (studentRecordId: string, input: UpdateStudentInput) => ActionResult;
  setStudentActiveState: (studentRecordId: string, isActive: boolean) => ActionResult;
  deleteStudent: (studentRecordId: string) => ActionResult;
  approveStudent: (studentRecordId: string) => ActionResult;
  rejectStudent: (studentRecordId: string) => ActionResult;
  recordPayment: (input: RecordPaymentInput) => ActionResult<PaymentRecord>;
  renewMembership: (input: RenewMembershipInput) => ActionResult;
  rejectRenewalRequest: (requestId: string) => ActionResult;
  createPlan: (input: PlanInput) => ActionResult<MembershipPlan>;
  updatePlan: (planId: string, input: PlanInput) => ActionResult;
  togglePlanActive: (planId: string) => ActionResult;
  // Student action
  submitRenewalRequest: (planId: string, method: PaymentMethod, note?: string) => ActionResult<RenewalRequest>;
  // Toast notifications
  toastMessage: { text: string; tone: 'success' | 'error' | 'info' } | null;
  showToast: (text: string, tone?: 'success' | 'error' | 'info') => void;
  clearToast: () => void;
}

const GymContext = createContext<GymContextValue | null>(null);

export const GymProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [db, setDb] = useState<GymDatabaseState | null>(null);
  const [session, setSession] = useState<AuthSession | null>(null);
  const [ready, setReady] = useState(false);
  const [toastMessage, setToastMessage] = useState<{ text: string; tone: 'success' | 'error' | 'info' } | null>(null);

  const todayStr = useMemo(() => getTodayDateString(), []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      const loadedDb = await loadDatabase();
      const loadedSession = loadSession();
      if (cancelled) return;
      setDb(loadedDb);
      // Validate persisted session still maps to owner or existing student
      if (
        loadedSession &&
        (loadedSession.role === 'owner'
          ? loadedDb.users.some((u) => u.id === loadedSession.userId && u.role === 'owner')
          : Boolean(
              loadedSession.studentRecordId &&
                loadedDb.students.some((s) => s.id === loadedSession.studentRecordId)
            ))
      ) {
        setSession(loadedSession);
      } else {
        saveSession(null);
      }
      setReady(true);
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const showToast = useCallback((text: string, tone: 'success' | 'error' | 'info' = 'success') => {
    setToastMessage({ text, tone });
  }, []);

  const clearToast = useCallback(() => {
    setToastMessage(null);
  }, []);

  const commitDb = useCallback((updater: (prev: GymDatabaseState) => GymDatabaseState) => {
    setDb((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      saveDatabase(next);
      return next;
    });
  }, []);

  const loginStudentById = useCallback(
    (studentId: string): ActionResult<AuthSession> => {
      if (!db) return { ok: false, error: 'Database is still loading.' };
      const normalized = normalizeAccessId(studentId);
      if (!normalized) {
        return { ok: false, error: 'Please enter your Student ID.' };
      }

      // Never allow owner login through the student ID portal
      if (normalized === OWNER_ACCESS_ID) {
        return {
          ok: false,
          error: 'No member found with that ID. Please check with the gym owner.',
        };
      }

      const student = db.students.find((s) => normalizeAccessId(s.studentId) === normalized);
      if (!student) {
        return {
          ok: false,
          error: 'No member found with that ID. Please check with the gym owner.',
        };
      }

      if (student.approvalStatus === 'rejected') {
        return {
          ok: false,
          error: 'This admission request was rejected. Please contact the gym owner.',
        };
      }

      if (student.approvalStatus === 'approved' && !student.isActive) {
        return {
          ok: false,
          error: 'This membership ID is currently inactive. Please contact the gym owner.',
        };
      }

      const studentSession: AuthSession = {
        userId: `stu-session:${student.id}`,
        role: 'student',
        email: student.email || '',
        name: student.fullName,
        studentRecordId: student.id,
        avatarUrl: student.profilePhotoUrl,
        signedInAt: new Date().toISOString(),
      };
      setSession(studentSession);
      saveSession(studentSession);
      return { ok: true, data: studentSession };
    },
    [db]
  );

  const loginOwner = useCallback(
    async (ownerId: string, password: string): Promise<ActionResult<AuthSession>> => {
      if (!db) return { ok: false, error: 'Database is still loading.' };
      const normalized = normalizeAccessId(ownerId);
      if (!normalized || !password) {
        return { ok: false, error: 'Enter both your Owner ID and password.' };
      }
      if (normalized !== OWNER_ACCESS_ID) {
        return { ok: false, error: 'Invalid owner credentials.' };
      }

      const ownerUser = db.users.find((u) => u.role === 'owner');
      if (!ownerUser) {
        return { ok: false, error: 'Owner account is not configured.' };
      }

      const valid = await verifyPassword(password, ownerUser.email, ownerUser.passwordHash);
      if (!valid) {
        return { ok: false, error: 'Invalid owner credentials.' };
      }

      const ownerSession: AuthSession = {
        userId: ownerUser.id,
        role: 'owner',
        email: ownerUser.email,
        name: ownerUser.name,
        avatarUrl: ownerUser.avatarUrl,
        signedInAt: new Date().toISOString(),
      };
      setSession(ownerSession);
      saveSession(ownerSession);
      return { ok: true, data: ownerSession };
    },
    [db]
  );

  const changeOwnerPassword = useCallback(
    async (currentPassword: string, newPassword: string): Promise<ActionResult> => {
      if (session?.role !== 'owner') {
        return { ok: false, error: 'Only the gym owner can change this password.' };
      }
      if (!db) return { ok: false, error: 'Database is still loading.' };
      if (!newPassword || newPassword.length < 6) {
        return { ok: false, error: 'New password must be at least 6 characters long.' };
      }

      const ownerUser = db.users.find((u) => u.id === session.userId && u.role === 'owner');
      if (!ownerUser) return { ok: false, error: 'Owner account not found.' };

      const valid = await verifyPassword(currentPassword, ownerUser.email, ownerUser.passwordHash);
      if (!valid) {
        return { ok: false, error: 'Current password is incorrect.' };
      }

      const nextHash = await hashPassword(newPassword, ownerUser.email);
      commitDb((prev) => ({
        ...prev,
        users: prev.users.map((u) =>
          u.id === ownerUser.id ? { ...u, passwordHash: nextHash } : u
        ),
      }));
      showToast('Owner password updated');
      return { ok: true };
    },
    [session, db, commitDb, showToast]
  );

  const logout = useCallback(() => {
    setSession(null);
    saveSession(null);
    setToastMessage(null);
  }, []);

  const validateRegistrationCommon = useCallback(
    (input: RegisterStudentInput): ActionResult<MembershipPlan> => {
      if (!db) return { ok: false, error: 'Database is still loading.' };
      if (!input.fullName.trim() || input.fullName.trim().length < 2) {
        return { ok: false, error: 'Please enter a valid full name.' };
      }
      if (!validateIndianPhone(input.phone)) {
        return { ok: false, error: 'Enter a valid 10-digit Indian mobile number.' };
      }
      if (!validateEmailOptional(input.email || '')) {
        return { ok: false, error: 'Enter a valid email address or leave it blank.' };
      }
      if (!Number.isFinite(input.age) || input.age < 12 || input.age > 100) {
        return { ok: false, error: 'Age must be between 12 and 100 years.' };
      }
      if (
        input.heightCm !== undefined &&
        (!Number.isFinite(input.heightCm) || input.heightCm < 50 || input.heightCm > 250)
      ) {
        return { ok: false, error: 'Height must be between 50 and 250 cm.' };
      }
      if (
        input.weightKg !== undefined &&
        (!Number.isFinite(input.weightKg) || input.weightKg < 20 || input.weightKg > 300)
      ) {
        return { ok: false, error: 'Weight must be between 20 and 300 kg.' };
      }
      const plan = db.plans.find((p) => p.id === input.planId && p.active);
      if (!plan) {
        return { ok: false, error: 'Please select an active membership plan.' };
      }
      if (!Number.isFinite(input.amountPaid) || input.amountPaid < 0) {
        return { ok: false, error: 'Amount paid cannot be negative.' };
      }
      if (input.amountPaid > plan.price) {
        return { ok: false, error: 'Amount paid cannot exceed the total plan fee.' };
      }
      if (!input.joiningDate || !input.startDate) {
        return { ok: false, error: 'Joining date and plan start date are required.' };
      }
      return { ok: true, data: plan };
    },
    [db]
  );

  const addStudentByOwner = useCallback(
    async (input: RegisterStudentInput): Promise<ActionResult<StudentRecord>> => {
      if (session?.role !== 'owner') {
        return { ok: false, error: 'Only the gym owner can admit new students.' };
      }
      if (!db) return { ok: false, error: 'Database is still loading.' };
      const check = validateRegistrationCommon(input);
      if (!check.ok || !check.data) return { ok: false, error: check.error };
      const plan = check.data;

      const emailNorm = (input.email || '').trim().toLowerCase();
      const phoneNorm = input.phone.replace(/\D/g, '').slice(-10);
      const nowIso = new Date().toISOString();
      const newStudentRecordId = generateId('stu');
      const newStudentId = generateNextStudentId(
        db.students.map((s) => s.studentId),
        input.fullName
      );
      const expiryDate = calculateExpiryDate(input.startDate, plan.durationMonths);
      const dueAmount = calculateDues(plan.price, input.amountPaid);

      const newStudent: StudentRecord = {
        id: newStudentRecordId,
        studentId: newStudentId,
        fullName: input.fullName.trim(),
        phone: phoneNorm,
        email: emailNorm || undefined,
        age: Math.round(input.age),
        heightCm: input.heightCm !== undefined ? Math.round(input.heightCm) : undefined,
        weightKg: input.weightKg !== undefined ? Math.round(input.weightKg * 10) / 10 : undefined,
        goal: input.goal?.trim() || undefined,
        medicalCondition: input.medicalCondition?.trim() || undefined,
        joiningDate: input.joiningDate,
        planId: plan.id,
        planName: plan.name,
        planDurationMonths: plan.durationMonths,
        startDate: input.startDate,
        expiryDate,
        totalFee: plan.price,
        amountPaid: Math.round(input.amountPaid),
        dueAmount,
        paymentMethod: input.paymentMethod,
        profilePhotoUrl: input.profilePhotoUrl || undefined,
        approvalStatus: 'approved',
        isActive: true,
        registeredBy: 'owner',
        notes: input.notes?.trim() || undefined,
        history: [
          {
            id: generateId('hist'),
            planId: plan.id,
            planName: plan.name,
            durationMonths: plan.durationMonths,
            startDate: input.startDate,
            expiryDate,
            planFee: plan.price,
            action: 'Initial Admission',
            recordedAt: nowIso,
          },
        ],
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const initialPayment: PaymentRecord | null =
        input.amountPaid > 0
          ? {
              id: generateId('pay'),
              receiptNo: generateNextReceiptNo(db.payments.map((p) => p.receiptNo), todayStr),
              studentRecordId: newStudentRecordId,
              studentId: newStudentId,
              studentName: newStudent.fullName,
              amount: Math.round(input.amountPaid),
              method: input.paymentMethod,
              date: input.joiningDate,
              type: 'Admission',
              note: 'Initial admission payment',
              recordedBy: session.name,
              createdAt: nowIso,
            }
          : null;

      commitDb((prev) => ({
        ...prev,
        students: [newStudent, ...prev.students],
        payments: initialPayment ? [initialPayment, ...prev.payments] : prev.payments,
      }));

      showToast(`Admitted ${newStudent.fullName} — Member ID: ${newStudent.studentId}`);
      return { ok: true, data: newStudent };
    },
    [session, db, validateRegistrationCommon, todayStr, commitDb, showToast]
  );

  const updateStudent = useCallback(
    (studentRecordId: string, input: UpdateStudentInput): ActionResult => {
      if (session?.role !== 'owner') return { ok: false, error: 'Unauthorized action.' };
      if (!db) return { ok: false, error: 'Database not ready.' };

      const existing = db.students.find((s) => s.id === studentRecordId);
      if (!existing) return { ok: false, error: 'Student not found.' };
      if (!input.fullName.trim()) return { ok: false, error: 'Full name is required.' };
      if (!validateIndianPhone(input.phone)) return { ok: false, error: 'Enter a valid 10-digit mobile number.' };
      if (!validateEmailOptional(input.email || '')) return { ok: false, error: 'Invalid email format.' };
      if (input.expiryDate < input.startDate) {
        return { ok: false, error: 'Expiry date cannot be earlier than start date.' };
      }

      if (
        input.heightCm !== undefined &&
        (!Number.isFinite(input.heightCm) || input.heightCm < 50 || input.heightCm > 250)
      ) {
        return { ok: false, error: 'Height must be between 50 and 250 cm.' };
      }
      if (
        input.weightKg !== undefined &&
        (!Number.isFinite(input.weightKg) || input.weightKg < 20 || input.weightKg > 300)
      ) {
        return { ok: false, error: 'Weight must be between 20 and 300 kg.' };
      }

      const plan = db.plans.find((p) => p.id === input.planId);
      const dueAmount = calculateDues(input.totalFee, existing.amountPaid);
      const nowIso = new Date().toISOString();

      commitDb((prev) => ({
        ...prev,
        students: prev.students.map((s) => {
          if (s.id !== studentRecordId) return s;
          return {
            ...s,
            fullName: input.fullName.trim(),
            phone: input.phone.replace(/\D/g, '').slice(-10),
            email: input.email?.trim().toLowerCase() || undefined,
            age: Math.round(input.age),
            heightCm: input.heightCm !== undefined ? Math.round(input.heightCm) : undefined,
            weightKg: input.weightKg !== undefined ? Math.round(input.weightKg * 10) / 10 : undefined,
            goal: input.goal?.trim() || undefined,
            medicalCondition: input.medicalCondition?.trim() || undefined,
            planId: plan ? plan.id : s.planId,
            planName: plan ? plan.name : s.planName,
            planDurationMonths: plan ? plan.durationMonths : s.planDurationMonths,
            startDate: input.startDate,
            expiryDate: input.expiryDate,
            totalFee: Math.max(0, Math.round(input.totalFee)),
            dueAmount,
            profilePhotoUrl: input.profilePhotoUrl,
            notes: input.notes?.trim() || undefined,
            updatedAt: nowIso,
          };
        }),
        users: prev.users.map((u) =>
          u.studentRecordId === studentRecordId
            ? {
                ...u,
                name: input.fullName.trim(),
                phone: input.phone.replace(/\D/g, '').slice(-10),
                email: input.email?.trim().toLowerCase() || u.email,
                avatarUrl: input.profilePhotoUrl || u.avatarUrl,
              }
            : u
        ),
      }));

      showToast(`Updated ${input.fullName.trim()}`);
      return { ok: true };
    },
    [session, db, commitDb, showToast]
  );

  const setStudentActiveState = useCallback(
    (studentRecordId: string, isActive: boolean): ActionResult => {
      if (session?.role !== 'owner') return { ok: false, error: 'Unauthorized action.' };
      commitDb((prev) => ({
        ...prev,
        students: prev.students.map((s) =>
          s.id === studentRecordId ? { ...s, isActive, updatedAt: new Date().toISOString() } : s
        ),
      }));
      showToast(isActive ? 'Member reactivated' : 'Member deactivated');
      return { ok: true };
    },
    [session, commitDb, showToast]
  );

  const deleteStudent = useCallback(
    (studentRecordId: string): ActionResult => {
      if (session?.role !== 'owner') {
        return { ok: false, error: 'Only the gym owner can delete members.' };
      }
      if (!db) return { ok: false, error: 'Database not ready.' };

      const target = db.students.find((s) => s.id === studentRecordId);
      if (!target) {
        return { ok: false, error: 'Member not found.' };
      }

      commitDb((prev) => ({
        ...prev,
        students: prev.students.filter((s) => s.id !== studentRecordId),
        payments: prev.payments.filter((p) => p.studentRecordId !== studentRecordId),
        renewalRequests: prev.renewalRequests.filter((r) => r.studentRecordId !== studentRecordId),
        users: prev.users.filter((u) => u.studentRecordId !== studentRecordId),
      }));
      showToast(`Deleted ${target.fullName} (${target.studentId})`, 'info');
      return { ok: true };
    },
    [session, db, commitDb, showToast]
  );

  const approveStudent = useCallback(
    (studentRecordId: string): ActionResult => {
      if (session?.role !== 'owner') return { ok: false, error: 'Only the owner can approve admissions.' };
      commitDb((prev) => ({
        ...prev,
        students: prev.students.map((s) =>
          s.id === studentRecordId
            ? { ...s, approvalStatus: 'approved', isActive: true, updatedAt: new Date().toISOString() }
            : s
        ),
      }));
      showToast('Admission approved and membership activated');
      return { ok: true };
    },
    [session, commitDb, showToast]
  );

  const rejectStudent = useCallback(
    (studentRecordId: string): ActionResult => {
      if (session?.role !== 'owner') return { ok: false, error: 'Only the owner can reject admissions.' };
      commitDb((prev) => ({
        ...prev,
        students: prev.students.map((s) =>
          s.id === studentRecordId
            ? { ...s, approvalStatus: 'rejected', isActive: false, updatedAt: new Date().toISOString() }
            : s
        ),
      }));
      showToast('Admission request rejected', 'info');
      return { ok: true };
    },
    [session, commitDb, showToast]
  );

  const recordPayment = useCallback(
    (input: RecordPaymentInput): ActionResult<PaymentRecord> => {
      if (session?.role !== 'owner') return { ok: false, error: 'Only the owner can record payments.' };
      if (!db) return { ok: false, error: 'Database not ready.' };

      const student = db.students.find((s) => s.id === input.studentRecordId);
      if (!student) return { ok: false, error: 'Student not found.' };

      const amount = Math.round(input.amount);
      if (!Number.isFinite(amount) || amount <= 0) {
        return { ok: false, error: 'Payment amount must be greater than ₹0.' };
      }

      const currentDue = calculateDues(student.totalFee, student.amountPaid);
      if (amount > currentDue && currentDue > 0) {
        return { ok: false, error: `Amount cannot exceed pending due (₹${currentDue.toLocaleString('en-IN')}).` };
      }

      const nowIso = new Date().toISOString();
      const payment: PaymentRecord = {
        id: generateId('pay'),
        receiptNo: generateNextReceiptNo(db.payments.map((p) => p.receiptNo), todayStr),
        studentRecordId: student.id,
        studentId: student.studentId,
        studentName: student.fullName,
        amount,
        method: input.method,
        date: input.date || todayStr,
        type: 'Due Settlement',
        note: input.note?.trim() || undefined,
        recordedBy: session.name,
        createdAt: nowIso,
      };

      const newPaid = student.amountPaid + amount;
      const newDue = calculateDues(student.totalFee, newPaid);

      commitDb((prev) => ({
        ...prev,
        payments: [payment, ...prev.payments],
        students: prev.students.map((s) =>
          s.id === student.id
            ? { ...s, amountPaid: newPaid, dueAmount: newDue, updatedAt: nowIso }
            : s
        ),
      }));

      showToast(`Recorded ₹${amount.toLocaleString('en-IN')} from ${student.fullName}`);
      return { ok: true, data: payment };
    },
    [session, db, todayStr, commitDb, showToast]
  );

  const renewMembership = useCallback(
    (input: RenewMembershipInput): ActionResult => {
      if (session?.role !== 'owner') return { ok: false, error: 'Only the owner can renew memberships.' };
      if (!db) return { ok: false, error: 'Database not ready.' };

      const student = db.students.find((s) => s.id === input.studentRecordId);
      const plan = db.plans.find((p) => p.id === input.planId && p.active);
      if (!student || !plan) return { ok: false, error: 'Student or active plan not found.' };

      const amountNow = Math.round(input.amountPaidNow);
      if (!Number.isFinite(amountNow) || amountNow < 0) {
        return { ok: false, error: 'Payment amount cannot be negative.' };
      }

      const { startDate, expiryDate } = computeRenewalDates(student.expiryDate, plan.durationMonths, todayStr);
      const newTotalFee = student.totalFee + plan.price;
      const newAmountPaid = student.amountPaid + amountNow;
      const newDueAmount = calculateDues(newTotalFee, newAmountPaid);
      const nowIso = new Date().toISOString();

      const newPayment: PaymentRecord | null =
        amountNow > 0
          ? {
              id: generateId('pay'),
              receiptNo: generateNextReceiptNo(db.payments.map((p) => p.receiptNo), todayStr),
              studentRecordId: student.id,
              studentId: student.studentId,
              studentName: student.fullName,
              amount: amountNow,
              method: input.method,
              date: input.date || todayStr,
              type: 'Renewal',
              note: input.note?.trim() || `Renewed ${plan.name}`,
              recordedBy: session.name,
              createdAt: nowIso,
            }
          : null;

      commitDb((prev) => ({
        ...prev,
        payments: newPayment ? [newPayment, ...prev.payments] : prev.payments,
        students: prev.students.map((s) => {
          if (s.id !== student.id) return s;
          return {
            ...s,
            planId: plan.id,
            planName: plan.name,
            planDurationMonths: plan.durationMonths,
            startDate,
            expiryDate,
            totalFee: newTotalFee,
            amountPaid: newAmountPaid,
            dueAmount: newDueAmount,
            approvalStatus: 'approved',
            isActive: true,
            history: [
              ...s.history,
              {
                id: generateId('hist'),
                planId: plan.id,
                planName: plan.name,
                durationMonths: plan.durationMonths,
                startDate,
                expiryDate,
                planFee: plan.price,
                action: 'Renewal',
                recordedAt: nowIso,
              },
            ],
            updatedAt: nowIso,
          };
        }),
        renewalRequests: prev.renewalRequests.map((req) =>
          input.fromRequestId && req.id === input.fromRequestId
            ? { ...req, status: 'approved', resolvedAt: nowIso }
            : req
        ),
      }));

      showToast(`Renewed ${student.fullName} until ${expiryDate}`);
      return { ok: true };
    },
    [session, db, todayStr, commitDb, showToast]
  );

  const rejectRenewalRequest = useCallback(
    (requestId: string): ActionResult => {
      if (session?.role !== 'owner') return { ok: false, error: 'Unauthorized action.' };
      commitDb((prev) => ({
        ...prev,
        renewalRequests: prev.renewalRequests.map((r) =>
          r.id === requestId ? { ...r, status: 'rejected', resolvedAt: new Date().toISOString() } : r
        ),
      }));
      showToast('Renewal request declined', 'info');
      return { ok: true };
    },
    [session, commitDb, showToast]
  );

  const createPlan = useCallback(
    (input: PlanInput): ActionResult<MembershipPlan> => {
      if (session?.role !== 'owner') return { ok: false, error: 'Only the owner can create plans.' };
      if (!input.name.trim()) return { ok: false, error: 'Plan name is required.' };
      if (!Number.isFinite(input.durationMonths) || input.durationMonths < 1 || input.durationMonths > 60) {
        return { ok: false, error: 'Duration must be between 1 and 60 months.' };
      }
      if (!Number.isFinite(input.price) || input.price <= 0) {
        return { ok: false, error: 'Price must be greater than ₹0.' };
      }

      const plan: MembershipPlan = {
        id: generateId('plan'),
        name: input.name.trim(),
        durationMonths: Math.round(input.durationMonths),
        price: Math.round(input.price),
        description: input.description.trim() || 'Full access membership plan.',
        active: true,
        createdAt: new Date().toISOString(),
      };
      commitDb((prev) => ({ ...prev, plans: [...prev.plans, plan] }));
      showToast(`Created plan "${plan.name}"`);
      return { ok: true, data: plan };
    },
    [session, commitDb, showToast]
  );

  const updatePlan = useCallback(
    (planId: string, input: PlanInput): ActionResult => {
      if (session?.role !== 'owner') return { ok: false, error: 'Only the owner can edit plans.' };
      if (!input.name.trim()) return { ok: false, error: 'Plan name is required.' };
      if (!Number.isFinite(input.durationMonths) || input.durationMonths < 1) {
        return { ok: false, error: 'Duration must be at least 1 month.' };
      }
      if (!Number.isFinite(input.price) || input.price <= 0) {
        return { ok: false, error: 'Price must be greater than ₹0.' };
      }
      commitDb((prev) => ({
        ...prev,
        plans: prev.plans.map((p) =>
          p.id === planId
            ? {
                ...p,
                name: input.name.trim(),
                durationMonths: Math.round(input.durationMonths),
                price: Math.round(input.price),
                description: input.description.trim() || p.description,
              }
            : p
        ),
      }));
      showToast(`Updated plan "${input.name.trim()}"`);
      return { ok: true };
    },
    [session, commitDb, showToast]
  );

  const togglePlanActive = useCallback(
    (planId: string): ActionResult => {
      if (session?.role !== 'owner') return { ok: false, error: 'Only the owner can change plan status.' };
      commitDb((prev) => ({
        ...prev,
        plans: prev.plans.map((p) => (p.id === planId ? { ...p, active: !p.active } : p)),
      }));
      showToast('Plan availability updated');
      return { ok: true };
    },
    [session, commitDb, showToast]
  );

  const submitRenewalRequest = useCallback(
    (planId: string, method: PaymentMethod, note?: string): ActionResult<RenewalRequest> => {
      if (session?.role !== 'student' || !session.studentRecordId) {
        return { ok: false, error: 'Sign in as a student to request renewal.' };
      }
      if (!db) return { ok: false, error: 'Database not ready.' };

      const student = db.students.find((s) => s.id === session.studentRecordId);
      const plan = db.plans.find((p) => p.id === planId && p.active);
      if (!student || !plan) return { ok: false, error: 'Selected plan is unavailable.' };

      const hasOpen = db.renewalRequests.some(
        (r) => r.studentRecordId === student.id && r.status === 'pending'
      );
      if (hasOpen) {
        return { ok: false, error: 'You already have a pending renewal request under review.' };
      }

      const req: RenewalRequest = {
        id: generateId('ren'),
        studentRecordId: student.id,
        studentId: student.studentId,
        studentName: student.fullName,
        requestedPlanId: plan.id,
        requestedPlanName: plan.name,
        requestedDurationMonths: plan.durationMonths,
        requestedFee: plan.price,
        paymentMethod: method,
        note: note?.trim() || undefined,
        status: 'pending',
        requestedAt: new Date().toISOString(),
      };

      commitDb((prev) => ({
        ...prev,
        renewalRequests: [req, ...prev.renewalRequests],
      }));
      showToast('Renewal request sent to gym owner');
      return { ok: true, data: req };
    },
    [session, db, commitDb, showToast]
  );

  const plans = db?.plans ?? [];
  const activePlans = useMemo(() => plans.filter((p) => p.active), [plans]);

  // Strict RBAC isolation: expose gym-wide arrays ONLY to owners
  const isOwner = session?.role === 'owner';
  const students = useMemo(() => (isOwner && db ? db.students : []), [isOwner, db]);
  const payments = useMemo(() => (isOwner && db ? db.payments : []), [isOwner, db]);
  const renewalRequests = useMemo(() => (isOwner && db ? db.renewalRequests : []), [isOwner, db]);

  // Student-scoped isolated selectors
  const myStudent = useMemo(() => {
    if (!db || session?.role !== 'student' || !session.studentRecordId) return null;
    return db.students.find((s) => s.id === session.studentRecordId) ?? null;
  }, [db, session]);

  const myPayments = useMemo(() => {
    if (!db || session?.role !== 'student' || !session.studentRecordId) return [];
    return db.payments.filter((p) => p.studentRecordId === session.studentRecordId);
  }, [db, session]);

  const myRenewalRequests = useMemo(() => {
    if (!db || session?.role !== 'student' || !session.studentRecordId) return [];
    return db.renewalRequests.filter((r) => r.studentRecordId === session.studentRecordId);
  }, [db, session]);

  const pendingRenewalsCount = useMemo(
    () => (isOwner && db ? db.renewalRequests.filter((r) => r.status === 'pending').length : 0),
    [isOwner, db]
  );

  const stats = useMemo(
    () => computeDashboardStats(students, payments, pendingRenewalsCount, todayStr),
    [students, payments, pendingRenewalsCount, todayStr]
  );

  const nextStudentId = useMemo(
    () => generateNextStudentId(db ? db.students.map((s) => s.studentId) : []),
    [db]
  );

  const value: GymContextValue = {
    ready,
    session,
    todayStr,
    plans,
    activePlans,
    students,
    payments,
    renewalRequests,
    stats,
    nextStudentId,
    myStudent,
    myPayments,
    myRenewalRequests,
    loginStudentById,
    loginOwner,
    changeOwnerPassword,
    logout,
    addStudentByOwner,
    updateStudent,
    setStudentActiveState,
    deleteStudent,
    approveStudent,
    rejectStudent,
    recordPayment,
    renewMembership,
    rejectRenewalRequest,
    createPlan,
    updatePlan,
    togglePlanActive,
    submitRenewalRequest,
    toastMessage,
    showToast,
    clearToast,
  };

  return <GymContext.Provider value={value}>{children}</GymContext.Provider>;
};

export function useGym(): GymContextValue {
  const ctx = useContext(GymContext);
  if (!ctx) throw new Error('useGym must be used within GymProvider');
  return ctx;
}
