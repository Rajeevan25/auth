import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Plus } from 'lucide-react';
import {
  addPipCheckIn,
  createPip,
  getPips,
  updatePipStatus,
} from '../../lib/performance-api';
import { getUsers } from '../../lib/hrm-api';
import type { PipStatus } from '../../types';

export const PerformancePipTab: React.FC<{ canInitiate: boolean }> = ({
  canInitiate,
}) => {
  const queryClient = useQueryClient();
  const [showCreate, setShowCreate] = useState(false);
  const [employeeId, setEmployeeId] = useState('');
  const [title, setTitle] = useState('');
  const [reason, setReason] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [checkInNotes, setCheckInNotes] = useState<Record<string, string>>({});

  const { data: pips, isLoading } = useQuery({
    queryKey: ['performance-pips'],
    queryFn: async () => (await getPips()).data.pips,
  });

  const { data: users } = useQuery({
    queryKey: ['users-picker-pip'],
    queryFn: async () => (await getUsers({ limit: 100 })).data.users ?? [],
    enabled: canInitiate,
  });

  const createMutation = useMutation({
    mutationFn: createPip,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['performance-pips'] });
      setShowCreate(false);
      setTitle('');
      setReason('');
    },
  });

  const checkInMutation = useMutation({
    mutationFn: ({ pipId, notes }: { pipId: string; notes: string }) =>
      addPipCheckIn(pipId, { notes, progressStatus: 'ON_TRACK' }),
    onSuccess: (_, vars) => {
      queryClient.invalidateQueries({ queryKey: ['performance-pips'] });
      setCheckInNotes((prev) => ({ ...prev, [vars.pipId]: '' }));
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ pipId, status }: { pipId: string; status: PipStatus }) =>
      updatePipStatus(pipId, { status }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['performance-pips'] });
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-base font-semibold text-slate-900 dark:text-white">
            Performance Improvement Plans (PIP)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Structured support plans with milestones and regular check-ins.
          </p>
        </div>
        {canInitiate && (
          <button
            type="button"
            onClick={() => setShowCreate(true)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-sm font-medium"
          >
            <Plus className="w-4 h-4" />
            Initiate PIP
          </button>
        )}
      </div>

      {isLoading ? (
        <div className="p-8 text-center text-sm text-slate-500">
          Loading PIPs...
        </div>
      ) : (pips ?? []).length === 0 ? (
        <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-10 text-center">
          <AlertTriangle className="w-10 h-10 text-slate-400 mx-auto mb-3" />
          <p className="text-sm font-medium text-slate-700 dark:text-slate-300">
            No active Performance Improvement Plans
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {(pips ?? []).map((pip) => (
            <div
              key={pip.id}
              className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h4 className="text-base font-semibold text-slate-900 dark:text-white">
                    {pip.title} — {pip.employee?.name}
                  </h4>
                  <p className="text-xs text-slate-500">
                    {new Date(pip.startDate).toLocaleDateString()} –{' '}
                    {new Date(pip.endDate).toLocaleDateString()} · Manager:{' '}
                    {pip.manager?.name}
                  </p>
                </div>
                {canInitiate ? (
                  <select
                    value={pip.status}
                    onChange={(e) =>
                      statusMutation.mutate({
                        pipId: pip.id,
                        status: e.target.value as PipStatus,
                      })
                    }
                    className="px-2.5 py-1 text-xs rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  >
                    <option value="ACTIVE">ACTIVE</option>
                    <option value="EXTENDED">EXTENDED</option>
                    <option value="COMPLETED_SUCCESS">COMPLETED SUCCESS</option>
                    <option value="FAILED">FAILED</option>
                    <option value="CANCELLED">CANCELLED</option>
                  </select>
                ) : (
                  <span className="px-2.5 py-1 rounded text-xs font-medium bg-amber-100 text-amber-800">
                    {pip.status}
                  </span>
                )}
              </div>

              <p className="text-xs text-slate-700 dark:text-slate-300">
                {pip.reason}
              </p>

              <div className="space-y-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
                <div className="text-xs font-semibold text-slate-600 dark:text-slate-400">
                  Check-ins ({pip.checkIns.length})
                </div>
                {pip.checkIns.map((ci) => (
                  <div
                    key={ci.id}
                    className="text-xs p-2 rounded bg-slate-50 dark:bg-slate-800/50"
                  >
                    <span className="font-medium">{ci.recordedBy?.name}:</span>{' '}
                    {ci.notes}
                  </div>
                ))}
                <div className="flex gap-2 pt-1">
                  <input
                    type="text"
                    value={checkInNotes[pip.id] ?? ''}
                    onChange={(e) =>
                      setCheckInNotes((prev) => ({
                        ...prev,
                        [pip.id]: e.target.value,
                      }))
                    }
                    placeholder="Record check-in note..."
                    className="flex-1 px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const n = (checkInNotes[pip.id] ?? '').trim();
                      if (!n) return;
                      checkInMutation.mutate({ pipId: pip.id, notes: n });
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 dark:bg-slate-800 text-xs font-medium"
                  >
                    Add Check-in
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {showCreate && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-semibold text-slate-900 dark:text-white">
              Initiate PIP
            </h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!employeeId || !title.trim() || !reason.trim()) return;
                createMutation.mutate({
                  employeeId,
                  title: title.trim(),
                  reason: reason.trim(),
                  startDate,
                  endDate,
                });
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-medium mb-1">
                  Employee *
                </label>
                <select
                  required
                  value={employeeId}
                  onChange={(e) => setEmployeeId(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                >
                  <option value="">Select employee...</option>
                  {(users ?? []).map((u) => (
                    <option key={u.id} value={u.id}>
                      {u.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  PIP Title *
                </label>
                <input
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">
                  Reason & Improvement Expectations *
                </label>
                <textarea
                  required
                  rows={2}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium mb-1">
                    Start Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium mb-1">
                    End Date *
                  </label>
                  <input
                    type="date"
                    required
                    value={endDate}
                    onChange={(e) => setEndDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 text-sm rounded-lg border border-slate-300 dark:border-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-sm rounded-lg bg-rose-600 text-white font-medium"
                >
                  Create PIP
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
