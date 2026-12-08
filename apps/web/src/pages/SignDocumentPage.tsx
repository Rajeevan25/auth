import React, { useState } from 'react';
import { useParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ShieldCheck, FileCheck2 } from 'lucide-react';
import { AppPageShell } from '../components/layout/AppPageShell';
import {
  getSignatureRequest,
  sendSignatureOtp,
  signDocument,
} from '../lib/platform-api';
import { SecureFileLink } from '../components/common/SecureFileLink';

export const SignDocumentPage: React.FC = () => {
  const { requestId = '' } = useParams();
  const qc = useQueryClient();
  const [consentAccepted, setConsentAccepted] = useState(false);
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: req, isLoading } = useQuery<any>({
    queryKey: ['esign-request', requestId],
    queryFn: () => getSignatureRequest(requestId).then((r) => r.data.data),
    enabled: Boolean(requestId),
  });

  const otpMutation = useMutation({
    mutationFn: () => sendSignatureOtp(requestId),
  });

  const signMutation = useMutation({
    mutationFn: () =>
      signDocument(requestId, {
        consentAccepted,
        password: password || undefined,
        otp: otp || undefined,
      }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['esign-request', requestId] }),
  });

  return (
    <AppPageShell>
      <div className="max-w-3xl mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
              Electronic Acceptance
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              In-app electronic acceptance with audit evidence (not a qualified electronic signature).
            </p>
          </div>
          {req?.certificateObjectId && (
            <SecureFileLink
              objectId={req.certificateObjectId}
              label="Completion Certificate"
              purpose="esign-certificate"
            />
          )}
        </div>

        {isLoading ? (
          <div className="text-sm text-slate-500">Loading document...</div>
        ) : !req ? (
          <div className="text-sm text-red-500">Signature request not found.</div>
        ) : (
          <>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 pb-3">
                <div className="flex items-center gap-2">
                  <FileCheck2 className="w-5 h-5 text-brand-600" />
                  <span className="text-sm font-semibold text-slate-900 dark:text-white">
                    {req.document?.documentNumber}
                  </span>
                </div>
                <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800">
                  {req.status}
                </span>
              </div>

              <div
                className="prose prose-sm dark:prose-invert max-w-none border border-slate-100 dark:border-slate-800 rounded-lg p-4 bg-slate-50 dark:bg-slate-950"
                dangerouslySetInnerHTML={{ __html: req.document?.renderedHtml ?? '' }}
              />
            </div>

            {req.status !== 'COMPLETED' && (
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
                <div className="rounded-lg bg-slate-50 dark:bg-slate-800/50 p-3 text-xs text-slate-700 dark:text-slate-300">
                  {req.consentText?.bodyText}
                </div>

                <label className="flex items-start gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={consentAccepted}
                    onChange={(e) => setConsentAccepted(e.target.checked)}
                    className="mt-0.5"
                  />
                  <span>I have read this document and agree to accept it electronically.</span>
                </label>

                {req.requireStepUpOtp ? (
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={otp}
                      onChange={(e) => setOtp(e.target.value)}
                      placeholder="Enter 6-digit email OTP"
                      className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => otpMutation.mutate()}
                      disabled={otpMutation.isPending}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium"
                    >
                      {otpMutation.isSuccess ? 'OTP Sent' : 'Send OTP'}
                    </button>
                  </div>
                ) : (
                  <input
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Optional: re-enter password to confirm"
                    className="w-full sm:w-72 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
                  />
                )}

                <button
                  type="button"
                  disabled={!consentAccepted || signMutation.isPending}
                  onClick={() => signMutation.mutate()}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-brand-600 hover:bg-brand-700 text-white text-xs font-semibold disabled:opacity-50"
                >
                  <ShieldCheck className="w-4 h-4" />
                  {signMutation.isPending ? 'Recording acceptance...' : 'Accept & Sign'}
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </AppPageShell>
  );
};
