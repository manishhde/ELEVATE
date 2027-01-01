export type UserRole = 'owner' | 'student';

export type PaymentMethod = 'UPI' | 'Cash' | 'Card' | 'Bank Transfer';

export type DerivedMembershipStatus =
  | 'Active'
  | 'Expiring Soon'
  | 'Expired'
  | 'Pending Approval'
  | 'Inactive';

export type StudentApprovalStatus = 'approved' | 'pending' | 'rejected';

export type ExpiryReminderLevel = '1-day' | '7-day' | 'expired' | null;

export interface UserAccount {
  id: string;
  role: UserRole;
  name: string;
  email: string;
  phone: string;
  passwordHash: string;
  studentRecordId?: string;
  avatarUrl?: string;
  createdAt: string;
}

export interface MembershipPlan {
  id: string;
  name: string;
  durationMonths: number;
  price: number; // in INR
  description: string;
  active: boolean;
  createdAt: string;
}

export interface MembershipHistoryEntry {
  id: string;
  planId: string;
  planName: string;
  durationMonths: number;
  startDate: string; // YYYY-MM-DD
  expiryDate: string; // YYYY-MM-DD
  planFee: number;
  action: 'Initial Admission' | 'Renewal' | 'Plan Update';
  recordedAt: string;
}

export interface StudentRecord {
  id: string;
  studentId: string; // Auto-generated e.g. ELEVATE-RASH-1001
  fullName: string;
  phone: string;
  email?: string;
  age: number;
  heightCm?: number;
  weightKg?: number;
  goal?: string;
  medicalCondition?: string;
  joiningDate: string; // YYYY-MM-DD
  planId: string;
  planName: string;
  planDurationMonths: number;
  startDate: string; // YYYY-MM-DD
  expiryDate: string; // YYYY-MM-DD
  totalFee: number; // in INR
  amountPaid: number; // in INR
  dueAmount: number; // computed = max(0, totalFee - amountPaid)
  paymentMethod: PaymentMethod;
  profilePhotoUrl?: string;
  approvalStatus: StudentApprovalStatus;
  isActive: boolean; // owner can deactivate/reactivate
  registeredBy: 'owner' | 'student';
  notes?: string;
  history: MembershipHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface PaymentRecord {
  id: string;
  receiptNo: string;
  studentRecordId: string;
  studentId: string;
  studentName: string;
  amount: number; // in INR
  method: PaymentMethod;
  date: string; // YYYY-MM-DD
  type: 'Admission' | 'Due Settlement' | 'Renewal';
  note?: string;
  recordedBy: string;
  createdAt: string;
}

export interface RenewalRequest {
  id: string;
  studentRecordId: string;
  studentId: string;
  studentName: string;
  requestedPlanId: string;
  requestedPlanName: string;
  requestedDurationMonths: number;
  requestedFee: number;
  paymentMethod: PaymentMethod;
  note?: string;
  status: 'pending' | 'approved' | 'rejected';
  requestedAt: string;
  resolvedAt?: string;
}

export interface AuthSession {
  userId: string;
  role: UserRole;
  email: string;
  name: string;
  studentRecordId?: string;
  avatarUrl?: string;
  signedInAt: string;
}

export interface GymDatabaseState {
  version: number;
  users: UserAccount[];
  plans: MembershipPlan[];
  students: StudentRecord[];
  payments: PaymentRecord[];
  renewalRequests: RenewalRequest[];
}

export interface DashboardStats {
  totalStudents: number;
  activeMemberships: number;
  expiredMemberships: number;
  expiringWithin7Days: number;
  pendingApprovals: number;
  pendingRenewals: number;
  inactiveMembers: number;
  totalFeesCollected: number;
  totalPendingDues: number;
  todayAdmissions: number;
  monthlyRevenue: number;
}
