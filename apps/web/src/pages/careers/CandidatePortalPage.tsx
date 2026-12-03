import React, { useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText, Mail } from 'lucide-react';
import {
  getCandidatePortalOffers,
  getCandidatePortalState,
  requestCandidateMagicLink,
  respondCandidateOffer,
  withdrawCandidatePortalApplication,
} from '../../lib/recruitment-api';

export const CandidatePortalPage: React.FC = () => {
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const token = searchParams.get('token') ?? '';
  const [email, setEmail] = useState('');
  const [linkSent, setLinkSent] = useState(false);

  const { data: portal, isLoading, isError } = useQuery({
    queryKey: ['candidate-portal', token],
    queryFn: async () => (await getCandidatePortalState(token)).data,
    enabled: Boolean(token),
    retry: false,
  });

  const requestMutation = useMutation({
    mutationFn: () => requestCandidateMagicLink(email.trim()),
    onSuccess: () => setLinkSent(true),
  });

  const { data: offers = [] } = useQuery({
    queryKey: ['candidate-portal-offers', token],
    queryFn: async () => (await getCandidatePortalOffers(token)).data.offers,
    enabled: Boolean(token),
    retry: false,
  });

  const respondOfferMutation = useMutation({
    mutationFn: ({
      offerId,
      response,
    }: {
      offerId: string;
      response: 'ACCEPTED' | 'DECLINED';
    }) => respondCandidateOffer(token, offerId, { response }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['candidate-portal-offers', token] });
      queryClient.invalidateQueries({ queryKey: ['candidate-portal', token] });
    },
  });

  const withdrawMutation = useMutation({
    mutationFn: (applicationId: string) =>
      withdrawCandidatePortalApplication(token, applicationId, 'Withdrawn via Candidate Portal'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['candidate-portal', token] });
    },
  });

  if (!token || isError) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 dark:bg-slate-950">
        <div className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2">
            <Mail className="h-5 w-5 text-indigo-600" />
            <h1 className="text-lg font-semibold text-slate-900 dark:text-white">
              Candidate Portal
            </h1>
          </div>
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">
            {isError
              ? 'Your link is invalid or expired. Enter your email to receive a new magic link.'
              : 'Enter the email address you used to apply and we will send you a secure sign-in link.'}
          </p>

          {linkSent ? (
            <div className="mt-4 rounded-lg bg-emerald-50 p-3 text-sm text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300">
              If an application exists for that email, a sign-in link has been sent.
            </div>
          ) : (
            <div className="mt-4 space-y-3">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-800 dark:text-white"
              />
              <button
                type="button"
                disabled={requestMutation.isPending || !email.trim()}
                onClick={() => requestMutation.mutate()}
                className="w-full rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-500 disabled:opacity-50"
              >
                {requestMutation.isPending ? 'Sending...' : 'Email Magic Sign-In Link'}
              </button>
            </div>
          )}

          <div className="mt-4 text-center">
            <Link to="/careers" className="text-xs text-indigo-600 hover:underline">
              Browse Open Positions
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (isLoading || !portal) {
    return <div className="p-12 text-center text-sm text-slate-500">Loading your portal...</div>;
  }

  return (
    <div className="min-h-screen bg-slate-50 py-8 px-6 dark:bg-slate-950">
      <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div>
            <div className="font-mono text-xs text-indigo-600 dark:text-indigo-400">
              {portal.candidate.candidateCode}
            </div>
            <h1 className="text-xl font-bold text-slate-900 dark:text-white">
              Welcome, {portal.candidate.fullName}
            </h1>
            <div className="text-xs text-slate-500">{portal.candidate.email}</div>
          </div>
          <Link
            to="/careers"
            className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200"
          >
            Browse More Jobs
          </Link>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-4 text-base font-semibold text-slate-900 dark:text-white">
            My Applications ({portal.applications.length})
          </h2>
          <div className="divide-y divide-slate-100 dark:divide-slate-800">
            {portal.applications.map((app) => (
              <div
                key={app.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                <div>
                  <div className="font-medium text-slate-900 dark:text-white">
                    {app.vacancy.title}
                  </div>
                  <div className="text-xs text-slate-500">
                    {app.applicationCode} · {app.vacancy.department.name} · Applied{' '}
                    {new Date(app.appliedAt).toLocaleDateString()}
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                    {app.currentStage?.name ?? app.status.replace(/_/g, ' ')}
                  </span>
                  {!['HIRED', 'WITHDRAWN', 'REJECTED'].includes(app.status) && (
                    <button
                      type="button"
                      onClick={() => withdrawMutation.mutate(app.id)}
                      className="text-xs font-medium text-red-600 hover:text-red-500"
                    >
                      Withdraw
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 text-base font-semibold text-slate-900 dark:text-white">
            Offer Details ({offers.length})
          </h2>
          {offers.length === 0 ? (
            <p className="text-xs text-slate-500">No active offers at this stage.</p>
          ) : (
            <div className="space-y-3">
              {offers.map((off) => (
                <div
                  key={off.id}
                  className="rounded-lg border border-slate-200 p-4 dark:border-slate-800"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="font-semibold text-slate-900 dark:text-white">
                        {off.application.vacancy.title} ({off.offerNumber})
                      </div>
                      <div className="text-xs text-slate-500">
                        {off.currency} {Number(off.grossSalary).toLocaleString()} / mo ·
                        Joining: {new Date(off.proposedJoiningDate).toLocaleDateString()}
                      </div>
                    </div>
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-medium text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                      {off.status}
                    </span>
                  </div>
                  {off.status === 'SENT' && (
                    <div className="mt-3 flex gap-2">
                      <button
                        type="button"
                        disabled={respondOfferMutation.isPending}
                        onClick={() =>
                          respondOfferMutation.mutate({
                            offerId: off.id,
                            response: 'ACCEPTED',
                          })
                        }
                        className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-500"
                      >
                        Accept Offer
                      </button>
                      <button
                        type="button"
                        disabled={respondOfferMutation.isPending}
                        onClick={() =>
                          respondOfferMutation.mutate({
                            offerId: off.id,
                            response: 'DECLINED',
                          })
                        }
                        className="rounded-lg border border-red-200 px-3.5 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:border-red-900"
                      >
                        Decline Offer
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 text-base font-semibold text-slate-900 dark:text-white">
            Uploaded Documents
          </h2>
          {portal.documents.length === 0 ? (
            <p className="text-xs text-slate-500">No documents uploaded.</p>
          ) : (
            <div className="space-y-2">
              {portal.documents.map((doc) => (
                <div
                  key={doc.id}
                  className="flex items-center gap-2 text-sm text-slate-700 dark:text-slate-300"
                >
                  <FileText className="h-4 w-4 text-indigo-500" />
                  <span>{doc.fileName}</span>
                  <span className="text-xs text-slate-400">({doc.type})</span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
