import React from 'react';
import type { DerivedMembershipStatus } from '../types/gym';

const STATUS_STYLES: Record<DerivedMembershipStatus, string> = {
  Active: 'text-emerald-700 bg-emerald-50 border-emerald-200',
  'Expiring Soon': 'text-amber-800 bg-amber-50 border-amber-200',
  Expired: 'text-red-700 bg-red-50 border-red-200',
  'Pending Approval': 'text-slate-700 bg-slate-100 border-slate-300',
  Inactive: 'text-slate-500 bg-slate-100 border-slate-200',
};

export const StatusLabel: React.FC<{ status: DerivedMembershipStatus }> = ({ status }) => {
  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded border px-2 py-0.5 text-xs font-medium ${STATUS_STYLES[status]}`}
    >
      {status}
    </span>
  );
};
