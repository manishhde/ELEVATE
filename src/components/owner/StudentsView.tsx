import React, { useMemo, useState } from 'react';
import {
  Download,
  Eye,
  IdCard,
  IndianRupee,
  Pencil,
  Search,
  Trash2,
  UserPlus,
} from 'lucide-react';
import { useGym } from '../../context/GymContext';
import {
  buildStudentsCsv,
  calculateDues,
  calculateRemainingDays,
  deriveMembershipStatus,
  filterStudents,
  formatDisplayDate,
  formatINR,
} from '../../lib/gymLogic';
import { downloadStudentCardA5Pdf } from '../../lib/memberCardPdf';
import { triggerCsvDownload } from '../../lib/storage';
import type { StudentRecord } from '../../types/gym';
import { Avatar } from '../Avatar';
import { StatusLabel } from '../StatusBadge';

type StatusFilter = 'all' | 'active' | 'expiring' | 'expired' | 'unpaid';

interface StudentsViewProps {
  initialFilter?: StatusFilter;
  onOpenAddStudent: () => void;
  onOpenView: (student: StudentRecord) => void;
  onOpenEdit: (student: StudentRecord) => void;
  onOpenPayment: (student: StudentRecord) => void;
  onOpenDelete: (student: StudentRecord) => void;
}

const FILTER_TABS: { id: StatusFilter; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'active', label: 'Active' },
  { id: 'expiring', label: 'Expiring Soon' },
  { id: 'expired', label: 'Expired' },
  { id: 'unpaid', label: 'Unpaid' },
];

export const StudentsView: React.FC<StudentsViewProps> = ({
  initialFilter = 'all',
  onOpenAddStudent,
  onOpenView,
  onOpenEdit,
  onOpenPayment,
  onOpenDelete,
}) => {
  const { students, payments, todayStr, showToast } = useGym();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<StatusFilter>(initialFilter);

  React.useEffect(() => {
    setFilter(initialFilter);
  }, [initialFilter]);

  const filtered = useMemo(
    () => filterStudents(students, search, filter, todayStr),
    [students, search, filter, todayStr]
  );

  const handleExportCsv = () => {
    const csv = buildStudentsCsv(filtered, todayStr);
    triggerCsvDownload(`elevate-gym-students-${todayStr}.csv`, csv);
    showToast(`Exported ${filtered.length} student records to CSV`);
  };

  const handleDownloadCard = (stu: StudentRecord) => {
    const stuPayments = payments.filter((p) => p.studentRecordId === stu.id);
    downloadStudentCardA5Pdf(stu, stuPayments, todayStr);
    showToast(`Downloaded A5 card for ${stu.fullName}`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Students
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Manage admissions, fees, renewals, and member statuses.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 rounded-md border border-slate-300 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="h-4 w-4" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={onOpenAddStudent}
            className="inline-flex items-center gap-2 rounded-md bg-orange-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-orange-700 whitespace-nowrap"
          >
            <UserPlus className="h-4 w-4" />
            <span>Add Student</span>
          </button>
        </div>
      </div>

      {/* Toolbar: Search + Segmented Status Filter */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="relative w-full lg:max-w-sm">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label="Search students by name, ID, phone, or plan"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, ID, phone, or plan..."
            className="block w-full rounded-md border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
          />
        </div>

        <div
          role="tablist"
          aria-label="Filter students by status"
          className="flex items-center gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1"
        >
          {FILTER_TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={filter === tab.id}
              onClick={() => setFilter(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                filter === tab.id
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Responsive Table */}
      <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
        {filtered.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <p className="text-sm font-medium text-slate-900">No students match this filter</p>
            <p className="mt-1 text-xs text-slate-500">
              Try clearing your search query or switching to All members.
            </p>
            {(search || filter !== 'all') && (
              <button
                type="button"
                onClick={() => {
                  setSearch('');
                  setFilter('all');
                }}
                className="mt-4 rounded-md border border-slate-300 bg-white px-3.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Reset filters
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full divide-y divide-slate-200 text-sm">
              <thead className="bg-slate-50 text-left text-xs font-medium text-slate-500">
                <tr>
                  <th className="px-3.5 py-3 whitespace-nowrap">Member</th>
                  <th className="px-3 py-3 whitespace-nowrap">Phone</th>
                  <th className="px-3 py-3 whitespace-nowrap">Plan</th>
                  <th className="px-3 py-3 whitespace-nowrap">Period</th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">Paid</th>
                  <th className="px-3 py-3 text-right whitespace-nowrap">Due</th>
                  <th className="px-3 py-3 whitespace-nowrap">Status</th>
                  <th className="px-3.5 py-3 text-right whitespace-nowrap">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((stu) => {
                  const status = deriveMembershipStatus(stu, todayStr);
                  const due = calculateDues(stu.totalFee, stu.amountPaid);
                  const daysLeft = calculateRemainingDays(stu.expiryDate, todayStr);
                  const absDays = Math.abs(daysLeft);
                  const dayWord = absDays === 1 ? 'day' : 'days';

                  return (
                    <tr key={stu.id} className="transition-colors hover:bg-slate-50">
                      <td className="px-3.5 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-2.5">
                          <Avatar name={stu.fullName} src={stu.profilePhotoUrl} size="sm" />
                          <div>
                            <div className="font-medium text-slate-900">{stu.fullName}</div>
                            <div className="font-mono text-xs text-slate-500">{stu.studentId}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 font-mono text-xs text-slate-700 tabular-nums whitespace-nowrap">
                        {stu.phone}
                      </td>
                      <td className="px-3 py-3 text-xs text-slate-700 whitespace-nowrap">
                        {stu.planName}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <div className="font-mono text-[11px] text-slate-900 tabular-nums">
                          {formatDisplayDate(stu.startDate)} → {formatDisplayDate(stu.expiryDate)}
                        </div>
                        <div className="text-[11px] text-slate-500 tabular-nums">
                          {status === 'Pending Approval'
                            ? 'Awaiting approval'
                            : daysLeft < 0
                            ? `${absDays} ${dayWord} overdue`
                            : daysLeft === 0
                            ? 'Expires today'
                            : `${daysLeft} ${dayWord} left`}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right font-mono text-xs font-medium text-emerald-700 tabular-nums whitespace-nowrap">
                        {formatINR(stu.amountPaid)}
                      </td>
                      <td
                        className={`px-3 py-3 text-right font-mono text-xs font-semibold tabular-nums whitespace-nowrap ${
                          due > 0 ? 'text-amber-700' : 'text-slate-500'
                        }`}
                      >
                        {formatINR(due)}
                      </td>
                      <td className="px-3 py-3 whitespace-nowrap">
                        <StatusLabel status={status} />
                      </td>
                      <td className="px-3.5 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => onOpenView(stu)}
                            title={`View ${stu.fullName}`}
                            aria-label={`View ${stu.fullName}`}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-200/70 hover:text-slate-900"
                          >
                            <Eye className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenEdit(stu)}
                            title={`Edit ${stu.fullName}`}
                            aria-label={`Edit ${stu.fullName}`}
                            className="rounded p-1.5 text-slate-500 hover:bg-slate-200/70 hover:text-slate-900"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          {due > 0 && (
                            <button
                              type="button"
                              onClick={() => onOpenPayment(stu)}
                              title={`Record payment for ${stu.fullName}`}
                              aria-label={`Record payment for ${stu.fullName}`}
                              className="rounded p-1.5 text-emerald-700 hover:bg-emerald-50"
                            >
                              <IndianRupee className="h-4 w-4" />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDownloadCard(stu)}
                            title={`Download A5 Card for ${stu.fullName}`}
                            aria-label={`Card for ${stu.fullName}`}
                            className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 hover:border-orange-300 hover:bg-orange-50 hover:text-orange-700 whitespace-nowrap"
                          >
                            <IdCard className="h-3.5 w-3.5" />
                            <span>Card</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onOpenDelete(stu)}
                            title={`Delete ${stu.fullName}`}
                            aria-label={`Delete ${stu.fullName}`}
                            className="rounded p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-700"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="text-xs text-slate-500">
        Showing {filtered.length} of {students.length} total registered students.
      </div>
    </div>
  );
};
