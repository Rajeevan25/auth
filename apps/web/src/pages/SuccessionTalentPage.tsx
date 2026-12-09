import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Grid, Plus, ShieldCheck, Users } from 'lucide-react';
import { AppPageShell } from '../components/layout/AppPageShell';
import { apiClient as api } from '../lib/api';

interface Overview {
  criticalPositions: number;
  uncoveredPositions: number;
  nineBoxPlacements: number;
  highFlightRiskCount: number;
}

interface CriticalPosition {
  id: string;
  title: string;
  departmentName: string;
  criticalityLevel: string;
  vacancyRisk: string;
  currentHolder?: { name: string } | null;
  successors: Array<{
    id: string;
    readinessLevel: string;
    candidate?: { name: string } | null;
  }>;
}

interface Cycle {
  id: string;
  code: string;
  title: string;
  year: number;
}

interface Placement {
  id: string;
  boxLabel: string;
  originalPerformance: string;
  originalPotential: string;
  calibratedPerf?: string | null;
  calibratedPotential?: string | null;
  flightRiskLevel: string;
  employee?: { name: string } | null;
}

export const SuccessionTalentPage: React.FC = () => {
  const qc = useQueryClient();
  const [tab, setTab] = useState<'positions' | 'ninebox'>('positions');
  const [showNewPos, setShowNewPos] = useState(false);
  const [posTitle, setPosTitle] = useState('');
  const [posDept, setPosDept] = useState('');
  const [posCriticality, setPosCriticality] = useState('CRITICAL');

  const { data: overview } = useQuery<Overview>({
    queryKey: ['succession-overview'],
    queryFn: () => api.get('/succession/overview').then((r) => r.data.data),
  });

  const { data: positions = [] } = useQuery<CriticalPosition[]>({
    queryKey: ['critical-positions'],
    queryFn: () => api.get('/succession/critical-positions').then((r) => r.data.data ?? []),
  });

  const { data: cycles = [] } = useQuery<Cycle[]>({
    queryKey: ['talent-cycles'],
    queryFn: () => api.get('/succession/cycles').then((r) => r.data.data ?? []),
  });

  const activeCycleId = cycles[0]?.id ?? '';
  const { data: placements = [] } = useQuery<Placement[]>({
    queryKey: ['talent-placements', activeCycleId],
    queryFn: () =>
      api.get(`/succession/cycles/${activeCycleId}/placements`).then((r) => r.data.data ?? []),
    enabled: Boolean(activeCycleId),
  });

  const createPosMutation = useMutation({
    mutationFn: () =>
      api.post('/succession/critical-positions', {
        title: posTitle,
        departmentName: posDept,
        criticalityLevel: posCriticality,
      }),
    onSuccess: () => {
      setShowNewPos(false);
      setPosTitle('');
      setPosDept('');
      qc.invalidateQueries({ queryKey: ['critical-positions'] });
      qc.invalidateQueries({ queryKey: ['succession-overview'] });
    },
  });

  return (
    <AppPageShell>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              Succession Planning & Talent Review
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Identify critical positions, manage successor readiness pools, and calibrate 9-box talent placements.
            </p>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setTab('positions')}
              className={`px-3 py-2 rounded-lg text-xs font-semibold ${
                tab === 'positions'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700'
              }`}
            >
              Critical Positions
            </button>
            <button
              type="button"
              onClick={() => setTab('ninebox')}
              className={`px-3 py-2 rounded-lg text-xs font-semibold ${
                tab === 'ninebox'
                  ? 'bg-slate-900 text-white dark:bg-white dark:text-slate-900'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700'
              }`}
            >
              9-Box Talent Grid
            </button>
            <button
              type="button"
              onClick={() => setShowNewPos(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-600 text-white text-xs font-semibold"
            >
              <Plus className="w-4 h-4" /> Add Critical Position
            </button>
          </div>
        </div>

        {overview && (
          <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
            {[
              { label: 'Critical Positions', value: overview.criticalPositions },
              {
                label: 'No Ready-Now Successor',
                value: overview.uncoveredPositions,
                warn: overview.uncoveredPositions > 0,
              },
              { label: '9-Box Placements', value: overview.nineBoxPlacements },
              { label: 'High Flight Risk', value: overview.highFlightRiskCount },
            ].map((k) => (
              <div
                key={k.label}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4"
              >
                <div className="text-[11px] text-slate-500">{k.label}</div>
                <div className={`text-xl font-bold mt-1 ${k.warn ? 'text-amber-600' : ''}`}>
                  {k.value}
                </div>
              </div>
            ))}
          </div>
        )}

        {showNewPos && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 text-xs">
            <div className="flex justify-between font-bold text-sm">
              <span>Add Critical Position</span>
              <button type="button" onClick={() => setShowNewPos(false)} className="text-slate-500">
                Cancel
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <input
                type="text"
                placeholder="Position Title (e.g. Engineering Manager)"
                value={posTitle}
                onChange={(e) => setPosTitle(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
              />
              <input
                type="text"
                placeholder="Department"
                value={posDept}
                onChange={(e) => setPosDept(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
              />
              <select
                value={posCriticality}
                onChange={(e) => setPosCriticality(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
              >
                <option value="CRITICAL">Critical</option>
                <option value="HIGH">High</option>
                <option value="MEDIUM">Medium</option>
              </select>
            </div>
            <div className="flex justify-end">
              <button
                type="button"
                disabled={!posTitle.trim() || !posDept.trim() || createPosMutation.isPending}
                onClick={() => createPosMutation.mutate()}
                className="px-4 py-2 rounded-lg bg-brand-600 text-white font-semibold disabled:opacity-50"
              >
                Save Position
              </button>
            </div>
          </div>
        )}

        {tab === 'positions' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {positions.map((pos) => (
              <div
                key={pos.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 text-xs space-y-3"
              >
                <div className="flex items-start justify-between">
                  <div>
                    <div className="text-[10px] font-semibold uppercase text-brand-600">
                      {pos.departmentName} · {pos.criticalityLevel}
                    </div>
                    <h3 className="text-sm font-bold flex items-center gap-1.5 mt-0.5">
                      <ShieldCheck className="w-4 h-4 text-brand-500" />
                      {pos.title}
                    </h3>
                  </div>
                  <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold">
                    Risk: {pos.vacancyRisk}
                  </span>
                </div>
                <div className="space-y-1 pt-2 border-t border-slate-100 dark:border-slate-800">
                  <div className="font-semibold flex items-center gap-1">
                    <Users className="w-3.5 h-3.5" /> Successors ({pos.successors.length})
                  </div>
                  {pos.successors.map((s) => (
                    <div key={s.id} className="flex justify-between text-slate-600 dark:text-slate-300">
                      <span>{s.candidate?.name ?? 'Candidate'}</span>
                      <span className="font-mono text-[11px]">{s.readinessLevel}</span>
                    </div>
                  ))}
                  {pos.successors.length === 0 && (
                    <div className="text-amber-600">No successors identified yet.</div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}

        {tab === 'ninebox' && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 text-xs">
            <div className="font-bold text-sm flex items-center gap-2">
              <Grid className="w-4 h-4 text-brand-500" />
              {cycles[0]?.title ?? '9-Box Talent Placements'}
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {placements.map((p) => (
                <div
                  key={p.id}
                  className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 space-y-1"
                >
                  <div className="font-bold">{p.employee?.name ?? 'Employee'}</div>
                  <div className="text-brand-600 font-semibold">{p.boxLabel}</div>
                  <div className="text-[11px] text-slate-500">
                    Perf: {p.calibratedPerf ?? p.originalPerformance} · Pot:{' '}
                    {p.calibratedPotential ?? p.originalPotential} · Flight Risk: {p.flightRiskLevel}
                  </div>
                </div>
              ))}
              {placements.length === 0 && (
                <div className="col-span-3 text-center text-slate-500 py-6">
                  No 9-box placements recorded in the current cycle.
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </AppPageShell>
  );
};
