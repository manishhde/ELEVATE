import React, { useState } from 'react';
import {
  CreditCard,
  Dumbbell,
  KeyRound,
  LayoutDashboard,
  Layers,
  LogOut,
  Menu,
  Users,
  X,
} from 'lucide-react';
import { useGym } from '../../context/GymContext';
import type { StudentRecord } from '../../types/gym';
import { AdmissionForm } from '../AdmissionForm';
import { Avatar } from '../Avatar';
import { Modal } from '../Modal';
import {
  DeleteStudentModal,
  EditStudentModal,
  RecordPaymentModal,
  StudentDetailModal,
} from './OwnerModals';
import { OwnerOverview } from './OwnerOverview';
import { PaymentsView } from './PaymentsView';
import { PlansView } from './PlansView';
import { StudentsView } from './StudentsView';

type OwnerTab = 'overview' | 'students' | 'plans' | 'payments';
type StudentFilter = 'all' | 'active' | 'expiring' | 'expired' | 'unpaid';

export const OwnerShell: React.FC = () => {
  const {
    session,
    logout,
    activePlans,
    nextStudentId,
    addStudentByOwner,
    changeOwnerPassword,
  } = useGym();
  const [activeTab, setActiveTab] = useState<OwnerTab>('overview');
  const [studentPresetFilter, setStudentPresetFilter] = useState<StudentFilter>('all');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Modals
  const [addStudentOpen, setAddStudentOpen] = useState(false);
  const [securityOpen, setSecurityOpen] = useState(false);
  const [currentPass, setCurrentPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [passError, setPassError] = useState<string | null>(null);
  const [passSaving, setPassSaving] = useState(false);
  const [viewStudent, setViewStudent] = useState<StudentRecord | null>(null);
  const [editStudent, setEditStudent] = useState<StudentRecord | null>(null);
  const [payStudent, setPayStudent] = useState<StudentRecord | null>(null);
  const [deleteStudentTarget, setDeleteStudentTarget] = useState<StudentRecord | null>(null);

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    setPassError(null);
    if (newPass !== confirmPass) {
      setPassError('New passwords do not match.');
      return;
    }
    setPassSaving(true);
    try {
      const res = await changeOwnerPassword(currentPass, newPass);
      if (!res.ok) {
        setPassError(res.error || 'Could not update password.');
        return;
      }
      setCurrentPass('');
      setNewPass('');
      setConfirmPass('');
      setSecurityOpen(false);
    } finally {
      setPassSaving(false);
    }
  };

  const navItems: { id: OwnerTab; label: string; icon: React.ComponentType<{ className?: string }>; count?: number }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'students', label: 'Students', icon: Users },
    { id: 'plans', label: 'Plans', icon: Layers },
    { id: 'payments', label: 'Payments', icon: CreditCard },
  ];

  const handleNavigate = (tab: OwnerTab, presetFilter?: string) => {
    setActiveTab(tab);
    if (tab === 'students') {
      setStudentPresetFilter((presetFilter as StudentFilter) || 'all');
    }
    setMobileMenuOpen(false);
  };

  const renderSidebarContent = () => (
    <div className="flex h-full flex-col bg-slate-950 text-slate-200">
      <div className="flex items-center justify-between border-b border-slate-800/80 px-5 py-5">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-md bg-orange-600 text-white">
            <Dumbbell className="h-4 w-4" />
          </div>
          <span className="font-display text-lg font-semibold tracking-tight text-white whitespace-nowrap">
            Elevate Gym
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen(false)}
          aria-label="Close navigation menu"
          className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav aria-label="Owner dashboard navigation" className="flex-1 space-y-1 px-3 py-4">
        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleNavigate(item.id)}
              className={`flex w-full items-center justify-between rounded-md px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                active
                  ? 'bg-orange-600 text-white'
                  : 'text-slate-300 hover:bg-slate-900 hover:text-white'
              }`}
            >
              <span className="flex items-center gap-2.5">
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </span>
              {item.count !== undefined && (
                <span
                  className={`font-mono text-xs tabular-nums ${
                    active ? 'text-orange-100' : 'text-amber-400'
                  }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-slate-800/80 p-4 space-y-3">
        <div className="flex items-center gap-3">
          <Avatar name={session?.name || 'Owner'} src={session?.avatarUrl} size="sm" />
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm font-medium text-white">{session?.name}</div>
            <div className="truncate text-xs text-slate-400">Gym Owner</div>
          </div>
          <button
            type="button"
            onClick={() => {
              setPassError(null);
              setCurrentPass('');
              setNewPass('');
              setConfirmPass('');
              setSecurityOpen(true);
              setMobileMenuOpen(false);
            }}
            title="Change owner password"
            aria-label="Change owner password"
            className="rounded-md p-2 text-slate-400 transition-colors hover:bg-slate-900 hover:text-white"
          >
            <KeyRound className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={logout}
            title="Sign out"
            aria-label="Sign out"
            className="rounded-md p-2 text-slate-400 transition-colors hover:bg-slate-900 hover:text-white"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50 flex">
      {/* Desktop Dark Sidebar */}
      <aside className="hidden lg:fixed lg:inset-y-0 lg:flex lg:w-64 lg:flex-col">
        {renderSidebarContent()}
      </aside>

      {/* Mobile Drawer Sidebar */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[80vw] h-full">
            {renderSidebarContent()}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        {/* Mobile Top Bar (compact, under 15% cap) */}
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-slate-200 bg-white px-4 py-3 lg:hidden">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            aria-label="Open navigation menu"
            className="rounded-md p-2 text-slate-700 hover:bg-slate-100"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="font-display text-base font-semibold text-slate-900">
            Elevate Gym
          </span>
          <button
            type="button"
            onClick={logout}
            aria-label="Sign out"
            className="rounded-md p-2 text-slate-600 hover:bg-slate-100"
          >
            <LogOut className="h-4 w-4" />
          </button>
        </header>

        <main className="mx-auto w-full max-w-[1320px] flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          {activeTab === 'overview' && (
            <OwnerOverview
              onNavigate={handleNavigate}
              onOpenAddStudent={() => setAddStudentOpen(true)}
              onOpenPayment={(student) => setPayStudent(student)}
            />
          )}
          {activeTab === 'students' && (
            <StudentsView
              initialFilter={studentPresetFilter}
              onOpenAddStudent={() => setAddStudentOpen(true)}
              onOpenView={(s) => setViewStudent(s)}
              onOpenEdit={(s) => setEditStudent(s)}
              onOpenPayment={(s) => setPayStudent(s)}
              onOpenDelete={(s) => setDeleteStudentTarget(s)}
            />
          )}
          {activeTab === 'plans' && <PlansView />}
          {activeTab === 'payments' && <PaymentsView />}
        </main>
      </div>

      {/* Owner Modals */}
      <Modal
        open={addStudentOpen}
        onClose={() => setAddStudentOpen(false)}
        title="Add New Student"
        subtitle="Only the gym owner can admit students. They will sign in using their assigned Student ID."
        maxWidth="lg"
      >
        <AdmissionForm
          nextStudentId={nextStudentId}
          activePlans={activePlans}
          submitLabel="Admit Student"
          onSubmit={addStudentByOwner}
          onSuccess={() => setAddStudentOpen(false)}
          onCancel={() => setAddStudentOpen(false)}
        />
      </Modal>

      <StudentDetailModal
        student={viewStudent}
        onClose={() => setViewStudent(null)}
        onEdit={(s) => setEditStudent(s)}
        onRecordPayment={(s) => setPayStudent(s)}
        onDelete={(s) => setDeleteStudentTarget(s)}
      />

      <EditStudentModal student={editStudent} onClose={() => setEditStudent(null)} />
      <RecordPaymentModal student={payStudent} onClose={() => setPayStudent(null)} />
      <DeleteStudentModal
        student={deleteStudentTarget}
        onClose={() => setDeleteStudentTarget(null)}
      />

      <Modal
        open={securityOpen}
        onClose={() => setSecurityOpen(false)}
        title="Owner Security"
        subtitle="Update the private password required alongside your owner ID."
        maxWidth="sm"
      >
        <form onSubmit={handlePasswordChange} className="space-y-4" noValidate>
          {passError && (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
            >
              {passError}
            </div>
          )}

          <div>
            <label htmlFor="sec-current" className="block text-xs font-medium text-slate-700">
              Current Password
            </label>
            <input
              id="sec-current"
              type="password"
              required
              value={currentPass}
              onChange={(e) => setCurrentPass(e.target.value)}
              className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
            />
          </div>

          <div>
            <label htmlFor="sec-new" className="block text-xs font-medium text-slate-700">
              New Password (min 6 characters)
            </label>
            <input
              id="sec-new"
              type="password"
              required
              minLength={6}
              value={newPass}
              onChange={(e) => setNewPass(e.target.value)}
              className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
            />
          </div>

          <div>
            <label htmlFor="sec-confirm" className="block text-xs font-medium text-slate-700">
              Confirm New Password
            </label>
            <input
              id="sec-confirm"
              type="password"
              required
              minLength={6}
              value={confirmPass}
              onChange={(e) => setConfirmPass(e.target.value)}
              className="mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
            />
          </div>

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={() => setSecurityOpen(false)}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={passSaving}
              className="rounded-md bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-60"
            >
              {passSaving ? 'Updating...' : 'Update Password'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
