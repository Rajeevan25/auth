import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck, CheckCircle2 } from 'lucide-react';
import {
  acknowledgePreboardingPolicy,
  getPreboardingPortal,
  savePreboardingProfile,
} from '../lib/onboarding-api';

export const PreboardingPortalPage: React.FC = () => {
  const [params] = useSearchParams();
  const token = params.get('token') ?? '';
  const qc = useQueryClient();

  const [phone, setPhone] = useState('');
  const [dateOfBirth, setDateOfBirth] = useState('');
  const [gender, setGender] = useState('');
  const [maritalStatus, setMaritalStatus] = useState('');
  const [address, setAddress] = useState('');
  const [city, setCity] = useState('');
  const [state, setState] = useState('');
  const [country, setCountry] = useState('');
  const [postalCode, setPostalCode] = useState('');
  const [emergencyContactName, setEmergencyContactName] = useState('');
  const [emergencyContactRelation, setEmergencyContactRelation] = useState('');
  const [emergencyContactPhone, setEmergencyContactPhone] = useState('');
  const [bankName, setBankName] = useState('');
  const [bankBranch, setBankBranch] = useState('');
  const [accountHolderName, setAccountHolderName] = useState('');
  const [accountNumber, setAccountNumber] = useState('');

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: portal, isLoading, error } = useQuery<any>({
    queryKey: ['preboarding-portal', token],
    queryFn: () => getPreboardingPortal(token).then((r) => r.data.data),
    enabled: Boolean(token),
  });

  const saveMutation = useMutation({
    mutationFn: () =>
      savePreboardingProfile(token, {
        ...(phone ? { phone } : {}),
        ...(dateOfBirth ? { dateOfBirth } : {}),
        ...(gender ? { gender } : {}),
        ...(maritalStatus ? { maritalStatus } : {}),
        ...(address ? { address } : {}),
        ...(city ? { city } : {}),
        ...(state ? { state } : {}),
        ...(country ? { country } : {}),
        ...(postalCode ? { postalCode } : {}),
        ...(emergencyContactName ? { emergencyContactName } : {}),
        ...(emergencyContactRelation ? { emergencyContactRelation } : {}),
        ...(emergencyContactPhone ? { emergencyContactPhone } : {}),
        ...(bankName ? { bankName } : {}),
        ...(bankBranch ? { bankBranch } : {}),
        ...(accountHolderName ? { accountHolderName } : {}),
        ...(accountNumber ? { accountNumber } : {}),
      }),
    onSuccess: () => {
      setAccountNumber('');
      qc.invalidateQueries({ queryKey: ['preboarding-portal', token] });
    },
  });

  const ackMutation = useMutation({
    mutationFn: (title: string) => acknowledgePreboardingPolicy(token, title),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['preboarding-portal', token] }),
  });

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 p-6">
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-brand-600 text-white">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              Pre-boarding Portal
            </h1>
            <p className="text-xs text-slate-500">
              Limited secure portal for completing pre-joining details before your start date.
            </p>
          </div>
        </div>

        {!token ? (
          <div className="rounded-xl bg-white dark:bg-slate-900 p-6 text-sm text-red-500">
            Missing pre-boarding token.
          </div>
        ) : isLoading ? (
          <div className="text-sm text-slate-500">Loading your pre-boarding portal...</div>
        ) : error || !portal ? (
          <div className="rounded-xl bg-white dark:bg-slate-900 p-6 text-sm text-red-500">
            This pre-boarding link is invalid or has expired.
          </div>
        ) : (
          <>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 text-xs">
              <div className="text-sm font-bold text-slate-900 dark:text-white">
                Welcome, {portal.candidateName} ({portal.caseNumber})
              </div>
              <div className="text-slate-500 mt-1">
                Joining Date: {String(portal.joiningDate).slice(0, 10)} · Status: {portal.status}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4 text-xs">
              <h2 className="text-sm font-bold">Personal, Emergency & Bank Details</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder={portal.profile?.phone || 'Phone number'}
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                />
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Date of Birth{portal.profile?.dateOfBirth ? ` (Saved: ${String(portal.profile.dateOfBirth).slice(0, 10)})` : ''}
                  </label>
                  <input
                    type="date"
                    value={dateOfBirth}
                    onChange={(e) => setDateOfBirth(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Gender{portal.profile?.gender ? ` (Saved: ${portal.profile.gender})` : ''}
                  </label>
                  <select
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                  >
                    <option value="">Select gender (optional)</option>
                    <option value="MALE">Male</option>
                    <option value="FEMALE">Female</option>
                    <option value="OTHER">Other</option>
                    <option value="PREFER_NOT_TO_SAY">Prefer not to say</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500 mb-1">
                    Marital Status{portal.profile?.maritalStatus ? ` (Saved: ${portal.profile.maritalStatus})` : ''}
                  </label>
                  <select
                    value={maritalStatus}
                    onChange={(e) => setMaritalStatus(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                  >
                    <option value="">Select marital status (optional)</option>
                    <option value="Single">Single</option>
                    <option value="Married">Married</option>
                    <option value="Divorced">Divorced</option>
                    <option value="Widowed">Widowed</option>
                  </select>
                </div>
                <input
                  type="text"
                  placeholder={portal.profile?.address || 'Street address'}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  className="sm:col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                />
                <input
                  type="text"
                  placeholder={portal.profile?.city || 'City'}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                />
                <input
                  type="text"
                  placeholder={portal.profile?.state || 'State / Province'}
                  value={state}
                  onChange={(e) => setState(e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                />
                <input
                  type="text"
                  placeholder={portal.profile?.postalCode || 'Postal Code'}
                  value={postalCode}
                  onChange={(e) => setPostalCode(e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                />
                <input
                  type="text"
                  placeholder={portal.profile?.country || 'Country'}
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                />
                <input
                  type="text"
                  placeholder={portal.profile?.emergencyContactName || 'Emergency contact name'}
                  value={emergencyContactName}
                  onChange={(e) => setEmergencyContactName(e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                />
                <input
                  type="text"
                  placeholder={portal.profile?.emergencyContactRelation || 'Emergency contact relation (e.g. Spouse, Parent)'}
                  value={emergencyContactRelation}
                  onChange={(e) => setEmergencyContactRelation(e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                />
                <input
                  type="text"
                  placeholder={portal.profile?.emergencyContactPhone || 'Emergency contact phone'}
                  value={emergencyContactPhone}
                  onChange={(e) => setEmergencyContactPhone(e.target.value)}
                  className="sm:col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                />
                <input
                  type="text"
                  placeholder={portal.profile?.bankName || 'Bank name'}
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                />
                <input
                  type="text"
                  placeholder={portal.profile?.bankBranch || 'Bank branch'}
                  value={bankBranch}
                  onChange={(e) => setBankBranch(e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                />
                <input
                  type="text"
                  placeholder={portal.profile?.accountHolderName || 'Account holder name'}
                  value={accountHolderName}
                  onChange={(e) => setAccountHolderName(e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                />
                <input
                  type="password"
                  placeholder={
                    portal.profile?.accountNumberMasked
                      ? `Saved: ${portal.profile.accountNumberMasked}`
                      : 'Bank account number (encrypted)'
                  }
                  value={accountNumber}
                  onChange={(e) => setAccountNumber(e.target.value)}
                  className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
                />
              </div>
              <button
                type="button"
                disabled={saveMutation.isPending}
                onClick={() => saveMutation.mutate()}
                className="px-4 py-2 rounded-lg bg-brand-600 text-white font-semibold"
              >
                {saveMutation.isPending ? 'Saving...' : 'Save Protected Details'}
              </button>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3 text-xs">
              <h2 className="text-sm font-bold">Policies & Pre-joining Tasks</h2>
              {['Code of Conduct', 'Information Security Policy'].map((pol) => {
                const acked = (portal.policyAcks ?? []).some(
                  (a: { policyTitle: string }) => a.policyTitle === pol,
                );
                return (
                  <div key={pol} className="flex items-center justify-between py-2 border-b border-slate-100 dark:border-slate-800">
                    <span>{pol}</span>
                    {acked ? (
                      <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold">
                        <CheckCircle2 className="w-3.5 h-3.5" /> Acknowledged
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => ackMutation.mutate(pol)}
                        className="px-3 py-1 rounded bg-brand-600 text-white font-semibold"
                      >
                        Acknowledge
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    </div>
  );
};
