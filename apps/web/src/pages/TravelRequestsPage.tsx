import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { Check, Plane, Plus, Receipt, X } from 'lucide-react';
import { AppPageShell } from '../components/layout/AppPageShell';
import { useAuth } from '../hooks/useAuth';
import { apiClient as api } from '../lib/api';

interface TravelRequest {
  id: string;
  requestNumber: string;
  purpose: string;
  destination: string;
  departureDate: string;
  returnDate: string;
  estimatedCost: string;
  currency: string;
  travelMode: string;
  status: string;
  employee?: {
    id: string;
    name: string;
    email: string;
    role?: string;
    department?: { name: string } | null;
  } | null;
}

export const TravelRequestsPage: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const qc = useQueryClient();

  const canApprove = [
    'SUPER_ADMIN',
    'ADMIN',
    'HR_MANAGER',
    'FINANCE_MANAGER',
    'MANAGER',
  ].includes(user?.role ?? '');

  const [tab, setTab] = useState<'mine' | 'approvals'>('mine');
  const [showNew, setShowNew] = useState(false);
  const [purpose, setPurpose] = useState('');
  const [destination, setDestination] = useState('');
  const [departureDate, setDepartureDate] = useState('');
  const [returnDate, setReturnDate] = useState('');
  const [estimatedCost, setEstimatedCost] = useState('');
  const [travelMode, setTravelMode] = useState('FLIGHT');

  const { data: myRequests = [] } = useQuery<TravelRequest[]>({
    queryKey: ['my-travel-requests'],
    queryFn: () => api.get('/travel/requests').then((r) => r.data.data ?? []),
  });

  const { data: allRequests = [] } = useQuery<TravelRequest[]>({
    queryKey: ['all-travel-requests'],
    queryFn: () =>
      api.get('/travel/requests', { params: { scope: 'all' } }).then((r) => r.data.data ?? []),
    enabled: canApprove,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      api.post('/travel/requests', {
        purpose,
        destination,
        departureDate,
        returnDate,
        estimatedCost: Number(estimatedCost || 0),
        travelMode,
      }),
    onSuccess: () => {
      setShowNew(false);
      setPurpose('');
      setDestination('');
      setEstimatedCost('');
      qc.invalidateQueries({ queryKey: ['my-travel-requests'] });
      qc.invalidateQueries({ queryKey: ['all-travel-requests'] });
    },
  });

  const reviewMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'APPROVED' | 'REJECTED' }) =>
      api.patch(`/travel/requests/${id}/review`, { status }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['my-travel-requests'] });
      qc.invalidateQueries({ queryKey: ['all-travel-requests'] });
    },
  });

  const displayed = tab === 'approvals' && canApprove ? allRequests : myRequests;

  return (
    <AppPageShell>
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              Travel Requests
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Get pre-travel approval, then file post-trip receipts in My Expenses for Finance reimbursement.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {canApprove && (
              <>
                <button
                  type="button"
                  onClick={() => setTab('mine')}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold ${
                    tab === 'mine'
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  My Requests ({myRequests.length})
                </button>
                <button
                  type="button"
                  onClick={() => setTab('approvals')}
                  className={`px-3 py-2 rounded-lg text-xs font-semibold ${
                    tab === 'approvals'
                      ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700'
                  }`}
                >
                  Approvals Queue ({allRequests.filter((r) => r.status === 'SUBMITTED').length})
                </button>
              </>
            )}
            <button
              type="button"
              onClick={() => {
                setTab('mine');
                setShowNew(true);
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-600 text-white text-xs font-semibold"
            >
              <Plus className="w-4 h-4" /> New Travel Request
            </button>
          </div>
        </div>

        {showNew && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 text-xs">
            <div className="flex justify-between font-bold text-sm">
              <span>Request Business Travel</span>
              <button type="button" onClick={() => setShowNew(false)} className="text-slate-500">
                Cancel
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                type="text"
                placeholder="Destination (e.g. Singapore)"
                value={destination}
                onChange={(e) => setDestination(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
              />
              <input
                type="text"
                placeholder="Purpose (e.g. Client Workshop)"
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                className="md:col-span-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
              />
              <input
                type="date"
                value={departureDate}
                onChange={(e) => setDepartureDate(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
              />
              <input
                type="date"
                value={returnDate}
                onChange={(e) => setReturnDate(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
              />
              <input
                type="number"
                placeholder="Estimated Cost"
                value={estimatedCost}
                onChange={(e) => setEstimatedCost(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
              />
              <select
                value={travelMode}
                onChange={(e) => setTravelMode(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
              >
                <option value="FLIGHT">Flight</option>
                <option value="TRAIN">Train</option>
                <option value="VEHICLE">Vehicle / Mileage</option>
                <option value="OTHER">Other</option>
              </select>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                disabled={
                  !purpose.trim() ||
                  !destination.trim() ||
                  !departureDate ||
                  !returnDate ||
                  createMutation.isPending
                }
                onClick={() => createMutation.mutate()}
                className="px-4 py-2 rounded-lg bg-brand-600 text-white font-semibold disabled:opacity-50"
              >
                Submit Travel Request
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {displayed.map((r) => (
            <div
              key={r.id}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 text-xs space-y-2.5"
            >
              <div className="flex items-start justify-between">
                <div>
                  <div className="font-mono text-[10px] text-slate-500">
                    {r.requestNumber} · {r.travelMode}
                  </div>
                  <h3 className="text-sm font-bold flex items-center gap-1.5 mt-0.5">
                    <Plane className="w-4 h-4 text-brand-500" />
                    {r.destination}
                  </h3>
                </div>
                <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold">
                  {r.status}
                </span>
              </div>
              {tab === 'approvals' && (
                <div className="rounded-lg bg-slate-50 dark:bg-slate-800/60 px-3 py-2 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                  <span className="font-semibold text-slate-800 dark:text-slate-200">
                    {r.employee?.name ?? 'Unknown Employee'}
                  </span>
                  <span className="text-slate-500">
                    {r.employee?.department?.name ?? 'No Department'} ·{' '}
                    {r.employee?.role?.replace(/_/g, ' ') ?? 'EMPLOYEE'}
                  </span>
                </div>
              )}
              <div className="text-slate-500">{r.purpose}</div>
              <div className="flex justify-between pt-1 text-[11px] text-slate-500">
                <span>
                  {new Date(r.departureDate).toLocaleDateString()} –{' '}
                  {new Date(r.returnDate).toLocaleDateString()}
                </span>
                <span className="font-semibold text-slate-700 dark:text-slate-300">
                  {r.currency} {Number(r.estimatedCost).toLocaleString()}
                </span>
              </div>

              {tab === 'approvals' &&
                canApprove &&
                r.status === 'SUBMITTED' &&
                r.employee?.id !== user?.id && (
                <div className="flex gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => reviewMutation.mutate({ id: r.id, status: 'APPROVED' })}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold"
                  >
                    <Check className="w-3.5 h-3.5" /> Approve
                  </button>
                  <button
                    type="button"
                    onClick={() => reviewMutation.mutate({ id: r.id, status: 'REJECTED' })}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 text-white font-semibold"
                  >
                    <X className="w-3.5 h-3.5" /> Reject
                  </button>
                </div>
              )}

              {tab === 'mine' && r.status === 'APPROVED' && (
                <div className="pt-2 border-t border-slate-100 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      const params = new URLSearchParams({
                        tripReference: r.requestNumber,
                        purpose: `Travel: ${r.destination} - ${r.purpose}`,
                        start: r.departureDate.slice(0, 10),
                        end: r.returnDate.slice(0, 10),
                      });
                      navigate(`/employee/expenses?${params.toString()}`);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-brand-600 text-white font-semibold"
                  >
                    <Receipt className="w-3.5 h-3.5" /> File Expense Claim for Reimbursement
                  </button>
                </div>
              )}
            </div>
          ))}
          {displayed.length === 0 && (
            <div className="col-span-2 rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center text-xs text-slate-500">
              No travel requests found.
            </div>
          )}
        </div>
      </div>
    </AppPageShell>
  );
};
