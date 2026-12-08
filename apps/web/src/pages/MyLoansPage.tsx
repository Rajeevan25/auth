import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Plus } from 'lucide-react';
import { AppPageShell } from '../components/layout/AppPageShell';
import {
  applyForLoan,
  listLoanAccounts,
  listLoanApplications,
  listLoanProducts,
  LoanAccountItem,
  LoanApplicationItem,
  LoanProductItem,
} from '../lib/loans-api';

export const MyLoansPage: React.FC = () => {
  const qc = useQueryClient();
  const [productId, setProductId] = useState('');
  const [amount, setAmount] = useState('');
  const [installments, setInstallments] = useState('12');
  const [purpose, setPurpose] = useState('');

  const { data: products = [] } = useQuery<LoanProductItem[]>({
    queryKey: ['loan-products'],
    queryFn: () => listLoanProducts().then((r) => r.data.data),
  });

  const { data: applications = [] } = useQuery<LoanApplicationItem[]>({
    queryKey: ['my-loan-apps'],
    queryFn: () => listLoanApplications().then((r) => r.data.data),
  });

  const { data: accounts = [] } = useQuery<LoanAccountItem[]>({
    queryKey: ['my-loan-accounts'],
    queryFn: () => listLoanAccounts().then((r) => r.data.data),
  });

  const applyMutation = useMutation({
    mutationFn: () =>
      applyForLoan({
        productId,
        requestedAmount: Number(amount),
        installments: Number(installments),
        purpose,
      }),
    onSuccess: () => {
      setAmount('');
      setPurpose('');
      qc.invalidateQueries({ queryKey: ['my-loan-apps'] });
    },
  });

  return (
    <AppPageShell>
      <div className="max-w-5xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900 dark:text-white tracking-tight">
            My Loans & Salary Advances
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">
            Apply for company loans or salary advances and track repayment schedules.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 space-y-4">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 text-xs">
              <h2 className="font-bold text-sm">Active Loan Accounts</h2>
              {accounts.length === 0 ? (
                <div className="text-slate-500">No active loan accounts.</div>
              ) : (
                accounts.map((acc) => (
                  <div key={acc.id} className="border-t border-slate-100 dark:border-slate-800 pt-3">
                    <div className="flex justify-between font-semibold">
                      <span>{acc.accountNumber} · {acc.product.name}</span>
                      <span>Outstanding: {acc.outstandingBalance}</span>
                    </div>
                    <div className="text-slate-500 mt-1">
                      Principal: {acc.principal} · Monthly Installment: {acc.monthlyInstallment} · Status: {acc.status}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2 text-xs">
              <h2 className="font-bold text-sm">My Applications</h2>
              {applications.map((a) => (
                <div key={a.id} className="flex items-center justify-between py-2 border-t border-slate-100 dark:border-slate-800">
                  <div>
                    <div className="font-semibold">{a.applicationNumber} · {a.product.name}</div>
                    <div className="text-slate-500">Amount: {a.requestedAmount} · {a.installments} months · {a.status}</div>
                  </div>
                  {a.signatureReqId && (
                    <Link to={`/sign/${a.signatureReqId}`} className="px-3 py-1 rounded bg-brand-600 text-white font-semibold">
                      Sign Agreement
                    </Link>
                  )}
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3 h-fit text-xs">
            <h2 className="font-bold text-sm flex items-center gap-1.5">
              <Plus className="w-4 h-4" /> Apply for Loan / Advance
            </h2>
            <select
              value={productId}
              onChange={(e) => setProductId(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
            >
              <option value="">Select product...</option>
              {products.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (Max {p.maxAmount})
                </option>
              ))}
            </select>
            <input
              type="number"
              placeholder="Requested amount"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
            />
            <input
              type="number"
              placeholder="Installments (months)"
              value={installments}
              onChange={(e) => setInstallments(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
            />
            <textarea
              rows={2}
              placeholder="Purpose"
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2"
            />
            <button
              type="button"
              disabled={!productId || !amount || !purpose.trim() || applyMutation.isPending}
              onClick={() => applyMutation.mutate()}
              className="w-full py-2 rounded-lg bg-brand-600 text-white font-semibold disabled:opacity-50"
            >
              Submit Application
            </button>
          </div>
        </div>
      </div>
    </AppPageShell>
  );
};
