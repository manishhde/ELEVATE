import React, { useState } from 'react';
import { ArrowLeft, ArrowRight, Dumbbell, Lock } from 'lucide-react';
import { useGym } from '../context/GymContext';
import { AUTH_HERO_URL } from '../lib/seedData';

export const AuthScreen: React.FC = () => {
  const { loginStudentById, loginOwner } = useGym();
  const [view, setView] = useState<'student' | 'owner'>('student');
  const [studentId, setStudentId] = useState('');
  const [ownerId, setOwnerId] = useState('');
  const [ownerPassword, setOwnerPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [heroError, setHeroError] = useState(false);

  const handleStudentSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = loginStudentById(studentId);
    if (!res.ok) {
      setError(res.error || 'Unable to verify Student ID.');
    }
  };

  const handleOwnerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const res = await loginOwner(ownerId, ownerPassword);
      if (!res.ok) {
        setError(res.error || 'Invalid owner credentials.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const switchView = (next: 'student' | 'owner') => {
    setView(next);
    setError(null);
  };

  return (
    <div className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-white">
      {/* Left Architectural Editorial Panel */}
      <div className="relative hidden lg:flex lg:col-span-5 flex-col justify-between overflow-hidden bg-slate-950 p-10 text-white">
        {!heroError && (
          <img
            src={AUTH_HERO_URL}
            alt="Elevate Gym modern strength floor interior"
            referrerPolicy="no-referrer"
            onError={() => setHeroError(true)}
            className="absolute inset-0 h-full w-full object-cover opacity-55"
          />
        )}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-slate-950 via-slate-950/55 to-slate-950/35"
        />

        <div className="relative z-10 flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-md bg-orange-600 text-white">
            <Dumbbell className="h-5 w-5" />
          </div>
          <span className="font-display text-xl font-semibold tracking-tight">Elevate Gym</span>
        </div>

        <div className="relative z-10 max-w-md">
          <h1 className="font-display text-4xl font-semibold leading-tight tracking-tight [text-wrap:balance]">
            Membership control, payments, and renewals in one place.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-slate-300">
            {view === 'owner'
              ? 'Restricted administration workspace for the gym owner only. Manage admissions, plans, fees, and expiry reminders.'
              : 'Members enter using their assigned Student ID to view plans, dues, and renewal status. New admissions are added exclusively by the gym owner.'}
          </p>
        </div>
      </div>

      {/* Right Entry Panel */}
      <div className="flex flex-col justify-between px-6 py-8 sm:px-12 lg:col-span-7 lg:px-16">
        <div className="flex items-center justify-between lg:justify-end">
          <div className="flex items-center gap-2.5 lg:hidden">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-orange-600 text-white">
              <Dumbbell className="h-4 w-4" />
            </div>
            <span className="font-display text-lg font-semibold text-slate-900">Elevate Gym</span>
          </div>

          {view === 'student' ? (
            <button
              type="button"
              onClick={() => switchView('owner')}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap"
            >
              <Lock className="h-3.5 w-3.5" />
              <span>Owner Login</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => switchView('student')}
              className="inline-flex items-center gap-1.5 rounded-md border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to Student ID</span>
            </button>
          )}
        </div>

        <div className="mx-auto my-auto w-full max-w-sm py-10">
          {view === 'student' ? (
            <div>
              <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
                Student Access
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Enter your assigned Student ID (for example,{' '}
                <span className="font-mono text-slate-800 whitespace-nowrap">ELEVATE-ABCD-1001</span>) to view your
                membership details.
              </p>

              <form onSubmit={handleStudentSubmit} className="mt-7 space-y-4" noValidate>
                {error && (
                  <div
                    role="alert"
                    className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
                  >
                    {error}
                  </div>
                )}

                <div>
                  <label
                    htmlFor="student-access-id"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Student ID
                  </label>
                  <input
                    id="student-access-id"
                    type="text"
                    autoComplete="off"
                    autoFocus
                    required
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value)}
                    placeholder="ELEVATE-ABCD-1001"
                    className="mt-1.5 block w-full rounded-md border border-slate-300 bg-white px-3.5 py-3 font-mono text-base tracking-wide text-slate-900 uppercase placeholder:tracking-normal placeholder:font-sans placeholder:text-slate-400 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                  />
                </div>

                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-md bg-orange-600 px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-orange-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-orange-500 focus-visible:ring-offset-2"
                >
                  <span>View Membership</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              </form>

              <p className="mt-8 border-t border-slate-200 pt-5 text-xs leading-relaxed text-slate-500">
                New student admissions are added exclusively by the gym owner. Ask the front desk if
                you do not have your ID yet.
              </p>
            </div>
          ) : (
            <div>
              <div className="mb-3 inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                <Lock className="h-3.5 w-3.5 text-slate-500" />
                <span>Restricted Owner Portal</span>
              </div>
              <h2 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
                Owner Login
              </h2>
              <p className="mt-1.5 text-sm text-slate-600">
                Only the gym owner can sign in here to manage students, admissions, plans, and
                revenue.
              </p>

              <form onSubmit={handleOwnerSubmit} className="mt-7 space-y-4" noValidate>
                {error && (
                  <div
                    role="alert"
                    className="rounded-md border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800"
                  >
                    {error}
                  </div>
                )}

                <div>
                  <label htmlFor="owner-id" className="block text-xs font-medium text-slate-700">
                    Owner Special ID
                  </label>
                  <input
                    id="owner-id"
                    type="text"
                    autoComplete="off"
                    autoFocus
                    required
                    value={ownerId}
                    onChange={(e) => setOwnerId(e.target.value)}
                    placeholder="Enter owner ID"
                    className="mt-1.5 block w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm tracking-wide text-slate-900 uppercase placeholder:normal-case placeholder:tracking-normal placeholder:font-sans placeholder:text-slate-400 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="owner-password"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Owner Password
                  </label>
                  <input
                    id="owner-password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={ownerPassword}
                    onChange={(e) => setOwnerPassword(e.target.value)}
                    placeholder="Enter owner password"
                    className="mt-1.5 block w-full rounded-md border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20"
                  />
                </div>

                <button
                  type="submit"
                  disabled={submitting}
                  className="flex w-full items-center justify-center gap-2 rounded-md bg-slate-900 px-4 py-3 text-sm font-medium text-white transition-colors hover:bg-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-slate-900 focus-visible:ring-offset-2 disabled:opacity-60"
                >
                  <Lock className="h-4 w-4" />
                  <span>{submitting ? 'Verifying...' : 'Sign In as Owner'}</span>
                </button>
              </form>
            </div>
          )}
        </div>

        <div className="text-xs text-slate-400 lg:text-right">
          Elevate Gym Management
        </div>
      </div>
    </div>
  );
};
