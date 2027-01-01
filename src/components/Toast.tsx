import React, { useEffect } from 'react';
import { CheckCircle2, AlertCircle, Info, X } from 'lucide-react';
import { useGym } from '../context/GymContext';

export const Toast: React.FC = () => {
  const { toastMessage, clearToast } = useGym();

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => clearToast(), 4000);
    return () => window.clearTimeout(t);
  }, [toastMessage, clearToast]);

  if (!toastMessage) return null;

  const isError = toastMessage.tone === 'error';
  const isInfo = toastMessage.tone === 'info';

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-5 right-5 z-[60] max-w-sm rounded-lg border bg-slate-900 px-4 py-3 text-sm text-white shadow-lg flex items-center gap-3 border-slate-700"
    >
      {isError ? (
        <AlertCircle className="h-4 w-4 shrink-0 text-red-400" />
      ) : isInfo ? (
        <Info className="h-4 w-4 shrink-0 text-amber-400" />
      ) : (
        <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
      )}
      <span className="leading-snug">{toastMessage.text}</span>
      <button
        type="button"
        onClick={clearToast}
        aria-label="Dismiss notification"
        className="ml-auto shrink-0 text-slate-400 hover:text-white"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
};
