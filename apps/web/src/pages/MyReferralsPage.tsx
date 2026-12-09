import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, Trophy, UserPlus } from 'lucide-react';
import { AppPageShell } from '../components/layout/AppPageShell';
import { apiClient as api } from '../lib/api';

interface Campaign {
  id: string;
  code: string;
  title: string;
  bonusAmount: string;
  currency: string;
  retentionDays: number;
}

interface Referral {
  id: string;
  referralCode: string;
  positionTitle: string;
  candidateName: string;
  candidateEmail: string;
  status: string;
  bonusStatus: string;
  bonusAmount?: string | null;
  createdAt: string;
}

interface LeaderboardEntry {
  referrerId: string;
  employeeName: string;
  total: number;
  hires: number;
  paidBonuses: number;
}

export const MyReferralsPage: React.FC = () => {
  const qc = useQueryClient();
  const [showNew, setShowNew] = useState(false);
  const [campaignId, setCampaignId] = useState('');
  const [positionTitle, setPositionTitle] = useState('');
  const [candidateName, setCandidateName] = useState('');
  const [candidateEmail, setCandidateEmail] = useState('');
  const [candidatePhone, setCandidatePhone] = useState('');
  const [consentConfirmed, setConsentConfirmed] = useState(false);
  const [notes, setNotes] = useState('');

  const { data: campaigns = [] } = useQuery<Campaign[]>({
    queryKey: ['referral-campaigns'],
    queryFn: () => api.get('/referrals/campaigns').then((r) => r.data.data ?? []),
  });

  const { data: referrals = [] } = useQuery<Referral[]>({
    queryKey: ['my-referrals'],
    queryFn: () => api.get('/referrals').then((r) => r.data.data ?? []),
  });

  const { data: leaderboard = [] } = useQuery<LeaderboardEntry[]>({
    queryKey: ['referral-leaderboard'],
    queryFn: () => api.get('/referrals/leaderboard').then((r) => r.data.data ?? []),
  });

  const submitMutation = useMutation({
    mutationFn: () =>
      api.post('/referrals', {
        campaignId: campaignId || undefined,
        positionTitle,
        candidateName,
        candidateEmail,
        candidatePhone: candidatePhone || undefined,
        consentConfirmed,
        notes: notes || undefined,
      }),
    onSuccess: () => {
      setShowNew(false);
      setPositionTitle('');
      setCandidateName('');
      setCandidateEmail('');
      setCandidatePhone('');
      setConsentConfirmed(false);
      setNotes('');
      qc.invalidateQueries({ queryKey: ['my-referrals'] });
      qc.invalidateQueries({ queryKey: ['referral-leaderboard'] });
    },
  });

  return (
    <AppPageShell>
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              Employee Referral Program
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
              Refer qualified candidates, track hiring progress, and view referral bonus eligibility.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setShowNew(true)}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand-600 text-white text-xs font-semibold"
          >
            <Plus className="w-4 h-4" /> Submit Referral
          </button>
        </div>

        {showNew && (
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 text-xs">
            <div className="flex items-center justify-between font-bold text-sm">
              <span>Refer a Candidate</span>
              <button type="button" onClick={() => setShowNew(false)} className="text-xs text-slate-500">
                Cancel
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              <select
                value={campaignId}
                onChange={(e) => setCampaignId(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
              >
                <option value="">General Referral (No specific campaign)</option>
                {campaigns.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.title} ({c.currency} {c.bonusAmount})
                  </option>
                ))}
              </select>
              <input
                type="text"
                placeholder="Target Position Title"
                value={positionTitle}
                onChange={(e) => setPositionTitle(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
              />
              <input
                type="text"
                placeholder="Candidate Full Name"
                value={candidateName}
                onChange={(e) => setCandidateName(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
              />
              <input
                type="email"
                placeholder="Candidate Email"
                value={candidateEmail}
                onChange={(e) => setCandidateEmail(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
              />
              <input
                type="text"
                placeholder="Candidate Phone (optional)"
                value={candidatePhone}
                onChange={(e) => setCandidatePhone(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
              />
              <input
                type="text"
                placeholder="Recommendation note (optional)"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className="rounded-lg border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2"
              />
            </div>
            <label className="flex items-center gap-2 text-slate-600 dark:text-slate-300">
              <input
                type="checkbox"
                checked={consentConfirmed}
                onChange={(e) => setConsentConfirmed(e.target.checked)}
              />
              I confirm the candidate has consented to being referred and contacted for recruitment.
            </label>
            <div className="flex justify-end">
              <button
                type="button"
                disabled={
                  !consentConfirmed ||
                  !positionTitle.trim() ||
                  !candidateName.trim() ||
                  !candidateEmail.trim() ||
                  submitMutation.isPending
                }
                onClick={() => submitMutation.mutate()}
                className="px-4 py-2 rounded-lg bg-brand-600 text-white font-semibold disabled:opacity-50"
              >
                Submit Referral
              </button>
            </div>
          </div>
        )}

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          <div className="lg:col-span-2 space-y-3">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <UserPlus className="w-4 h-4 text-brand-500" /> My Referrals
            </h2>
            {referrals.map((r) => (
              <div
                key={r.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-xs flex flex-wrap items-center justify-between gap-3"
              >
                <div>
                  <div className="font-mono text-[10px] text-slate-500">{r.referralCode}</div>
                  <div className="font-bold text-sm">{r.candidateName}</div>
                  <div className="text-slate-500">
                    {r.positionTitle} · {r.candidateEmail}
                  </div>
                </div>
                <div className="text-right space-y-1">
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 font-semibold">
                    {r.status}
                  </span>
                  <div className="text-[11px] text-slate-500">Bonus: {r.bonusStatus}</div>
                </div>
              </div>
            ))}
            {referrals.length === 0 && (
              <div className="rounded-xl border border-dashed border-slate-200 dark:border-slate-800 p-8 text-center text-xs text-slate-500">
                No referrals submitted yet.
              </div>
            )}
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-bold flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-500" /> Leaderboard
            </h2>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 text-xs space-y-2.5">
              {leaderboard.slice(0, 8).map((l, idx) => (
                <div key={l.referrerId} className="flex items-center justify-between">
                  <span>
                    #{idx + 1} {l.employeeName}
                  </span>
                  <span className="font-semibold">
                    {l.hires} hires / {l.total} total
                  </span>
                </div>
              ))}
              {leaderboard.length === 0 && (
                <div className="text-slate-500 text-center py-4">No referrals recorded yet.</div>
              )}
            </div>
          </div>
        </div>
      </div>
    </AppPageShell>
  );
};
