import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Calendar, Plus, Send } from 'lucide-react';
import { AppPageShell } from '../components/layout/AppPageShell';
import { TabbedPage } from '../components/common/TabbedPage';
import { apiClient as api } from '../lib/api';

export const ShiftRosteringPage: React.FC = () => {
  const qc = useQueryClient();
  const [rosterName, setRosterName] = useState('');
  const [periodStart, setPeriodStart] = useState(new Date().toISOString().slice(0, 10));
  const [periodEnd, setPeriodEnd] = useState(new Date().toISOString().slice(0, 10));

  const [selectedRosterId, setSelectedRosterId] = useState('');
  const [assignEmpId, setAssignEmpId] = useState('');
  const [assignShiftId, setAssignShiftId] = useState('');
  const [assignDate, setAssignDate] = useState(new Date().toISOString().slice(0, 10));
  const [isOnCall, setIsOnCall] = useState(false);

  const { data: rosters = [] } = useQuery<
    Array<{
      id: string;
      name: string;
      periodStart: string;
      periodEnd: string;
      status: string;
      assignments: Array<{
        id: string;
        employeeId: string;
        shiftConfigId: string;
        workDate: string;
        isOnCall: boolean;
      }>;
    }>
  >({
    queryKey: ['rosters'],
    queryFn: () => api.get('/rostering/rosters').then((r) => r.data.data ?? []),
  });

  const { data: shiftTemplates = [] } = useQuery<
    Array<{ id: string; name: string; startTime: string; endTime: string; shiftType: string }>
  >({
    queryKey: ['shift-templates'],
    queryFn: () => api.get('/rostering/shift-templates').then((r) => r.data.data ?? []),
  });

  const { data: usersList = [] } = useQuery<Array<{ id: string; name: string }>>({
    queryKey: ['users-lookup'],
    queryFn: () =>
      api.get('/users?limit=100').then((r) => {
        const list = r.data?.users ?? r.data?.data?.users ?? r.data?.data;
        return Array.isArray(list) ? list : [];
      }),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      api.post('/rostering/rosters', { name: rosterName, periodStart, periodEnd }),
    onSuccess: () => {
      setRosterName('');
      qc.invalidateQueries({ queryKey: ['rosters'] });
    },
  });

  const assignMutation = useMutation({
    mutationFn: () =>
      api.post(`/rostering/rosters/${selectedRosterId}/assignments`, {
        employeeId: assignEmpId,
        shiftConfigId: assignShiftId,
        workDate: assignDate,
        isOnCall,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['rosters'] }),
  });

  const publishMutation = useMutation({
    mutationFn: (id: string) => api.post(`/rostering/rosters/${id}/publish`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['rosters'] }),
  });

  const allAssignments = rosters.flatMap((r) =>
    r.assignments.map((a) => ({
      ...a,
      rosterName: r.name,
      employeeName: usersList.find((u) => u.id === a.employeeId)?.name ?? a.employeeId,
      shiftName: shiftTemplates.find((s) => s.id === a.shiftConfigId)?.name ?? a.shiftConfigId,
    })),
  );

  return (
    <AppPageShell>
      <TabbedPage
        title="Shift Rostering"
        subtitle="Build shift schedules, validate leave conflicts, assign shifts, and publish rosters."
        tabs={[
          {
            key: 'overview',
            label: 'Roster Overview',
            render: () => (
              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                {[
                  { label: 'Total Rosters', value: rosters.length },
                  { label: 'Published', value: rosters.filter((r) => r.status === 'PUBLISHED').length },
                  { label: 'Total Assignments', value: allAssignments.length },
                  { label: 'Shift Templates', value: shiftTemplates.length },
                ].map((c) => (
                  <div key={c.label} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4">
                    <div className="text-xs text-slate-500">{c.label}</div>
                    <div className="text-2xl font-bold mt-2">{c.value}</div>
                  </div>
                ))}
              </div>
            ),
          },
          {
            key: 'planner',
            label: 'Roster Planner',
            badge: rosters.length,
            render: () => (
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 space-y-4">
                  {rosters.length === 0 ? (
                    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-center text-xs text-slate-500">
                      No rosters created yet. Use the form on the right to create your first roster.
                    </div>
                  ) : (
                    rosters.map((r) => (
                      <div key={r.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-xs space-y-2">
                        <div className="flex items-center justify-between">
                          <div>
                            <div className="font-bold text-sm">{r.name}</div>
                            <div className="text-slate-500">
                              {r.periodStart.slice(0, 10)} → {r.periodEnd.slice(0, 10)} · {r.assignments.length} assignment(s) · {r.status}
                            </div>
                          </div>
                          {r.status === 'DRAFT' && (
                            <button
                              type="button"
                              onClick={() => publishMutation.mutate(r.id)}
                              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white font-semibold"
                            >
                              <Send className="w-3.5 h-3.5" /> Publish
                            </button>
                          )}
                        </div>
                      </div>
                    ))
                  )}
                </div>

                <div className="space-y-4">
                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 text-xs">
                    <h4 className="font-bold flex items-center gap-1.5"><Plus className="w-4 h-4" /> Create Roster</h4>
                    <input type="text" placeholder="Roster name (e.g. Ops Week 50)" value={rosterName} onChange={(e) => setRosterName(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2" />
                    <div className="grid grid-cols-2 gap-2">
                      <input type="date" value={periodStart} onChange={(e) => setPeriodStart(e.target.value)} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5" />
                      <input type="date" value={periodEnd} onChange={(e) => setPeriodEnd(e.target.value)} className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1.5" />
                    </div>
                    <button type="button" disabled={!rosterName.trim()} onClick={() => createMutation.mutate()} className="w-full py-2 rounded-lg bg-brand-600 text-white font-semibold disabled:opacity-50">Create Roster</button>
                  </div>

                  <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 text-xs">
                    <h4 className="font-bold flex items-center gap-1.5"><Calendar className="w-4 h-4" /> Assign Shift</h4>
                    <select value={selectedRosterId} onChange={(e) => setSelectedRosterId(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2">
                      <option value="">Select roster...</option>
                      {rosters.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
                    </select>
                    <select value={assignEmpId} onChange={(e) => setAssignEmpId(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2">
                      <option value="">Select employee...</option>
                      {usersList.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
                    </select>
                    <select value={assignShiftId} onChange={(e) => setAssignShiftId(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2">
                      <option value="">Select shift...</option>
                      {shiftTemplates.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.startTime}–{s.endTime})</option>)}
                    </select>
                    <input type="date" value={assignDate} onChange={(e) => setAssignDate(e.target.value)} className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2" />
                    <label className="flex items-center gap-2 cursor-pointer">
                      <input type="checkbox" checked={isOnCall} onChange={(e) => setIsOnCall(e.target.checked)} />
                      <span>On-call shift</span>
                    </label>
                    <button type="button" disabled={!selectedRosterId || !assignEmpId || !assignShiftId} onClick={() => assignMutation.mutate()} className="w-full py-2 rounded-lg bg-brand-600 text-white font-semibold disabled:opacity-50">Assign Shift</button>
                  </div>
                </div>
              </div>
            ),
          },
          {
            key: 'assignments',
            label: 'Shift Assignments',
            badge: allAssignments.length,
            render: () => (
              <div className="overflow-x-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                <table className="w-full text-left text-xs">
                  <thead className="bg-slate-50 dark:bg-slate-800/60 text-slate-500 uppercase text-[11px]">
                    <tr>
                      <th className="px-4 py-3">Date</th>
                      <th className="px-4 py-3">Employee</th>
                      <th className="px-4 py-3">Roster</th>
                      <th className="px-4 py-3">Shift</th>
                      <th className="px-4 py-3">On-Call</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {allAssignments.map((a) => (
                      <tr key={a.id}>
                        <td className="px-4 py-3 font-mono">{a.workDate.slice(0, 10)}</td>
                        <td className="px-4 py-3 font-semibold">{a.employeeName}</td>
                        <td className="px-4 py-3">{a.rosterName}</td>
                        <td className="px-4 py-3">{a.shiftName}</td>
                        <td className="px-4 py-3">{a.isOnCall ? 'Yes' : 'No'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ),
          },
          {
            key: 'oncall',
            label: 'On-call Scheduling',
            render: () => (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                {allAssignments.filter((a) => a.isOnCall).length === 0 ? (
                  <div className="p-6 text-slate-500">No on-call shifts scheduled.</div>
                ) : (
                  allAssignments.filter((a) => a.isOnCall).map((a) => (
                    <div key={a.id} className="p-4 flex justify-between">
                      <span><strong>{a.employeeName}</strong> · {a.shiftName}</span>
                      <span className="font-mono text-slate-500">{a.workDate.slice(0, 10)}</span>
                    </div>
                  ))
                )}
              </div>
            ),
          },
          {
            key: 'templates',
            label: 'Shift Templates',
            badge: shiftTemplates.length,
            render: () => (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {shiftTemplates.map((s) => (
                  <div key={s.id} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-xs">
                    <div className="font-bold">{s.name}</div>
                    <div className="text-slate-500 mt-1">{s.startTime} – {s.endTime} · {s.shiftType}</div>
                  </div>
                ))}
              </div>
            ),
          },
        ]}
      />
    </AppPageShell>
  );
};
