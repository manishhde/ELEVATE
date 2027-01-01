import React, { useState } from 'react';
import { Pencil, Plus, Power } from 'lucide-react';
import { useGym } from '../../context/GymContext';
import { formatINR } from '../../lib/gymLogic';
import type { MembershipPlan } from '../../types/gym';
import { Modal } from '../Modal';

export const PlansView: React.FC = () => {
  const { plans, students, createPlan, updatePlan, togglePlanActive } = useGym();
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPlan, setEditingPlan] = useState<MembershipPlan | null>(null);

  const [name, setName] = useState('');
  const [durationMonths, setDurationMonths] = useState('1');
  const [price, setPrice] = useState('2000');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  const openCreate = () => {
    setEditingPlan(null);
    setName('');
    setDurationMonths('1');
    setPrice('');
    setDescription('');
    setError(null);
    setModalOpen(true);
  };

  const openEdit = (plan: MembershipPlan) => {
    setEditingPlan(plan);
    setName(plan.name);
    setDurationMonths(String(plan.durationMonths));
    setPrice(String(plan.price));
    setDescription(plan.description);
    setError(null);
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const input = {
      name,
      durationMonths: Number(durationMonths),
      price: Number(price),
      description,
    };
    const res = editingPlan ? updatePlan(editingPlan.id, input) : createPlan(input);
    if (!res.ok) {
      setError(res.error || 'Could not save plan.');
      return;
    }
    setModalOpen(false);
  };

  const fieldCls =
    'mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-500/20';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-semibold tracking-tight text-slate-900">
            Membership Plans
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Configure durations and pricing in Indian rupees (₹). Deactivated plans stay hidden
            from new registrations.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-md bg-orange-600 px-4 py-2 text-sm font-medium text-white hover:bg-orange-700 whitespace-nowrap"
        >
          <Plus className="h-4 w-4" />
          <span>Create Plan</span>
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {plans.map((plan) => {
          const enrolledCount = students.filter((s) => s.planId === plan.id && s.isActive).length;
          const monthlyRate = Math.round(plan.price / Math.max(1, plan.durationMonths));

          return (
            <div
              key={plan.id}
              className={`flex flex-col justify-between rounded-lg border bg-white p-5 ${
                plan.active ? 'border-slate-200' : 'border-slate-200 opacity-70 bg-slate-50'
              }`}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-medium text-slate-500">
                    {plan.durationMonths} {plan.durationMonths === 1 ? 'month' : 'months'}
                  </span>
                  <span
                    className={`text-xs font-medium ${
                      plan.active ? 'text-emerald-700' : 'text-slate-500'
                    }`}
                  >
                    {plan.active ? 'Active' : 'Inactive'}
                  </span>
                </div>

                <h2 className="mt-2 font-display text-lg font-semibold text-slate-900">
                  {plan.name}
                </h2>

                <div className="mt-3 flex items-baseline gap-1.5">
                  <span className="font-mono text-2xl font-semibold text-slate-900 tabular-nums">
                    {formatINR(plan.price)}
                  </span>
                  <span className="text-xs text-slate-500 tabular-nums">
                    ({formatINR(monthlyRate)}/mo)
                  </span>
                </div>

                <p className="mt-3 text-sm leading-relaxed text-slate-600">{plan.description}</p>
              </div>

              <div className="mt-5 border-t border-slate-100 pt-4 space-y-3">
                <div className="text-xs text-slate-500 tabular-nums">
                  {enrolledCount} active {enrolledCount === 1 ? 'member' : 'members'} on this plan
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => openEdit(plan)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => togglePlanActive(plan.id)}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    <Power className="h-3.5 w-3.5" />
                    <span>{plan.active ? 'Deactivate' : 'Activate'}</span>
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title={editingPlan ? `Edit ${editingPlan.name}` : 'Create Membership Plan'}
        subtitle="Set plan duration in months and total fee in Indian rupees (₹)."
        maxWidth="sm"
      >
        <form onSubmit={handleSubmit} className="space-y-4" noValidate>
          {error && (
            <div
              role="alert"
              className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800"
            >
              {error}
            </div>
          )}

          <div>
            <label htmlFor="plan-name" className="block text-xs font-medium text-slate-700">
              Plan Name *
            </label>
            <input
              id="plan-name"
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. 6 Months Performance"
              className={fieldCls}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="plan-duration" className="block text-xs font-medium text-slate-700">
                Duration (months) *
              </label>
              <input
                id="plan-duration"
                type="number"
                min={1}
                max={60}
                required
                value={durationMonths}
                onChange={(e) => setDurationMonths(e.target.value)}
                className={`${fieldCls} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label htmlFor="plan-price" className="block text-xs font-medium text-slate-700">
                Price (₹) *
              </label>
              <input
                id="plan-price"
                type="number"
                min={1}
                required
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                placeholder="e.g. 5200"
                className={`${fieldCls} font-mono tabular-nums`}
              />
            </div>
          </div>

          <div>
            <label htmlFor="plan-desc" className="block text-xs font-medium text-slate-700">
              Description
            </label>
            <textarea
              id="plan-desc"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="What is included in this membership tier?"
              className={fieldCls}
            />
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-md bg-orange-600 px-4 py-2 text-sm font-medium text-white hover:bg-orange-700"
            >
              {editingPlan ? 'Save Changes' : 'Create Plan'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
};
