import React, { useEffect, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  BookOpen,
  Building2,
  CheckCircle2,
  CreditCard,
  Landmark,
  Receipt,
  RefreshCw,
} from 'lucide-react';
import { DashboardNavbar } from '../components/layout/DashboardNavbar';
import { Sidebar } from '../components/layout/Sidebar';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import {
  getBankAndReceivables,
  getCardsAndCash,
  getCompanyExpenses,
  getJournals,
  getRecurringExpenses,
  getVendorInvoices,
  getVendors,
  payVendorInvoice,
  verifyVendorInvoiceMatch,
} from '../lib/finance-overview-api';

export type FinanceOpsSection =
  | 'company-expenses'
  | 'vendors'
  | 'recurring'
  | 'cards-cash'
  | 'banking-ar'
  | 'journals';

const formatLkr = (v: string | number) =>
  new Intl.NumberFormat('en-LK', { style: 'currency', currency: 'LKR', maximumFractionDigits: 0 }).format(
    Number(v),
  );

export const FinanceOperationsPage: React.FC<{ defaultSection?: FinanceOpsSection }> = ({
  defaultSection = 'company-expenses',
}) => {
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [section, setSection] = useState<FinanceOpsSection>(defaultSection);
  const queryClient = useQueryClient();

  useEffect(() => {
    setSection(defaultSection);
  }, [defaultSection]);

  const companyQuery = useQuery({
    queryKey: ['finance-company-expenses'],
    queryFn: getCompanyExpenses,
    enabled: section === 'company-expenses',
  });
  const vendorsQuery = useQuery({
    queryKey: ['finance-vendors'],
    queryFn: getVendors,
    enabled: section === 'vendors',
  });
  const vendorInvoicesQuery = useQuery({
    queryKey: ['finance-vendor-invoices'],
    queryFn: getVendorInvoices,
    enabled: section === 'vendors',
  });
  const recurringQuery = useQuery({
    queryKey: ['finance-recurring'],
    queryFn: getRecurringExpenses,
    enabled: section === 'recurring',
  });
  const cardsCashQuery = useQuery({
    queryKey: ['finance-cards-cash'],
    queryFn: getCardsAndCash,
    enabled: section === 'cards-cash',
  });
  const bankArQuery = useQuery({
    queryKey: ['finance-bank-ar'],
    queryFn: getBankAndReceivables,
    enabled: section === 'banking-ar',
  });
  const journalsQuery = useQuery({
    queryKey: ['finance-journals'],
    queryFn: getJournals,
    enabled: section === 'journals',
  });

  const matchMutation = useMutation({
    mutationFn: (id: string) => verifyVendorInvoiceMatch(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['finance-vendor-invoices'] }),
  });

  const payMutation = useMutation({
    mutationFn: (id: string) => payVendorInvoice(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['finance-vendor-invoices'] }),
  });

  const tabs: Array<{ key: FinanceOpsSection; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { key: 'company-expenses', label: 'Company Expenses', icon: Receipt },
    { key: 'vendors', label: 'Vendors & AP (3-Way Match)', icon: Building2 },
    { key: 'recurring', label: 'Recurring & Subscriptions', icon: RefreshCw },
    { key: 'cards-cash', label: 'Cards, Advances & Petty Cash', icon: CreditCard },
    { key: 'banking-ar', label: 'Bank & Receivables (AR)', icon: Landmark },
    { key: 'journals', label: 'General Ledger', icon: BookOpen },
  ];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <DashboardNavbar onToggleSidebar={() => setIsSidebarOpen((p) => !p)} />
      <div className="flex flex-1">
        <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 dark:text-white">
              Finance Operations &amp; Accounting
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Manage company operating expenses, vendor procurement, subscriptions, corporate cards, petty cash, banking, AR, and GL journals.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {tabs.map((t) => {
              const Icon = t.icon;
              return (
                <button
                  key={t.key}
                  type="button"
                  onClick={() => setSection(t.key)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg flex items-center gap-1.5 transition-colors ${
                    section === t.key
                      ? 'bg-indigo-600 text-white'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  {t.label}
                </button>
              );
            })}
          </div>

          {section === 'company-expenses' && (
            <SectionBox title="Company Operating Expenses (Accrual vs. Payment Date)">
              {companyQuery.isLoading ? (
                <LoadingSpinner />
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {companyQuery.data?.map((e) => (
                    <div key={e.id} className="py-3 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-mono text-indigo-600 dark:text-indigo-400">{e.expenseCode}</span>
                        <span className="ml-2 font-semibold text-slate-900 dark:text-white">{e.description}</span>
                        <div className="text-slate-500 mt-0.5">
                          Category: {e.category} • Invoice Date: {String(e.invoiceDate).slice(0, 10)} • Due:{' '}
                          {e.dueDate ? String(e.dueDate).slice(0, 10) : '—'}
                        </div>
                      </div>
                      <div className="text-right">
                        <div className="font-bold text-slate-900 dark:text-white">{formatLkr(e.amount)}</div>
                        <span className="px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-950/60 text-amber-700 dark:text-amber-300">
                          {e.paymentStatus}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SectionBox>
          )}

          {section === 'vendors' && (
            <div className="space-y-4">
              <SectionBox title="Vendor Invoices & Three-Way Matching (PO + GRN + Invoice)">
                {vendorInvoicesQuery.isLoading ? (
                  <LoadingSpinner />
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-slate-800">
                    {vendorInvoicesQuery.data?.map((inv) => (
                      <div key={inv.id} className="py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                        <div>
                          <span className="font-mono font-semibold text-indigo-600 dark:text-indigo-400">
                            {inv.invoiceNumber}
                          </span>
                          <span className="ml-2 font-semibold text-slate-900 dark:text-white">
                            {inv.vendor?.companyName} — {inv.description}
                          </span>
                          <div className="text-slate-500 mt-0.5">
                            3-Way Match: <strong>{inv.threeWayMatchStatus}</strong> • Status: <strong>{inv.status}</strong> • Total: <strong>{formatLkr(inv.totalAmount)}</strong>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {inv.status !== 'PAID' && (
                            <>
                              <button
                                type="button"
                                onClick={() => matchMutation.mutate(inv.id)}
                                className="px-2.5 py-1 rounded-lg border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200"
                              >
                                Verify 3-Way Match
                              </button>
                              <button
                                type="button"
                                onClick={() => payMutation.mutate(inv.id)}
                                className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 flex items-center gap-1"
                              >
                                <CheckCircle2 className="w-3.5 h-3.5" /> Pay &amp; Post GL
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </SectionBox>

              <SectionBox title="Approved Vendors">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {vendorsQuery.data?.map((v) => (
                    <div key={v.id} className="p-3 rounded-lg border border-slate-100 dark:border-slate-800 text-xs">
                      <div className="font-mono text-indigo-600 dark:text-indigo-400">{v.code}</div>
                      <div className="font-semibold text-slate-900 dark:text-white">{v.companyName}</div>
                      <div className="text-slate-500">{v.category} • Net {v.paymentTermsDays}d</div>
                    </div>
                  ))}
                </div>
              </SectionBox>
            </div>
          )}

          {section === 'recurring' && (
            <SectionBox title="Recurring Expenses & SaaS Subscriptions">
              {recurringQuery.isLoading ? (
                <LoadingSpinner />
              ) : (
                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                  {recurringQuery.data?.map((r) => (
                    <div key={r.id} className="py-3 flex items-center justify-between text-xs">
                      <div>
                        <div className="font-semibold text-slate-900 dark:text-white">{r.name}</div>
                        <div className="text-slate-500">
                          {r.frequency} • Owner: {r.ownerName ?? '—'} • Next Renewal: {String(r.nextRenewalDate).slice(0, 10)}
                          {r.unusedLicenseCount > 0 && (
                            <span className="ml-2 text-amber-600 font-medium">
                              ({r.unusedLicenseCount} unused licenses)
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="font-bold text-slate-900 dark:text-white">
                        {formatLkr(r.expectedAmount)}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SectionBox>
          )}

          {section === 'cards-cash' && (
            <div className="space-y-4">
              {cardsCashQuery.isLoading ? (
                <LoadingSpinner />
              ) : (
                <>
                  <SectionBox title="Corporate Cards (Masked PAN Only)">
                    {cardsCashQuery.data?.cards.map((c) => (
                      <div key={c.id} className="py-2 flex items-center justify-between text-xs">
                        <div>
                          <span className="font-semibold text-slate-900 dark:text-white">{c.cardholderName}</span>
                          <span className="ml-2 font-mono text-slate-500">**** {c.maskedLast4}</span>
                        </div>
                        <div>Limit: {formatLkr(c.spendingLimit)} • {c.status}</div>
                      </div>
                    ))}
                  </SectionBox>
                  <SectionBox title="Petty Cash Accounts">
                    {cardsCashQuery.data?.pettyCash.map((pc) => (
                      <div key={pc.id} className="py-2 flex items-center justify-between text-xs">
                        <div>
                          <span className="font-semibold text-slate-900 dark:text-white">{pc.name}</span>
                          <span className="ml-2 text-slate-500">Custodian: {pc.custodianName}</span>
                        </div>
                        <div className="font-bold text-emerald-600 dark:text-emerald-400">
                          Balance: {formatLkr(pc.currentBalance)} / {formatLkr(pc.floatLimit)}
                        </div>
                      </div>
                    ))}
                  </SectionBox>
                </>
              )}
            </div>
          )}

          {section === 'banking-ar' && (
            <div className="space-y-4">
              {bankArQuery.isLoading ? (
                <LoadingSpinner />
              ) : (
                <>
                  <SectionBox title="Bank & Cash Accounts">
                    {bankArQuery.data?.bankAccounts.map((b) => (
                      <div key={b.id} className="py-2 flex items-center justify-between text-xs">
                        <div>
                          <div className="font-semibold text-slate-900 dark:text-white">{b.accountName}</div>
                          <div className="text-slate-500">{b.bankName} ({b.accountNumberMasked})</div>
                        </div>
                        <div className="text-sm font-bold text-slate-900 dark:text-white">
                          {formatLkr(b.currentBalance)}
                        </div>
                      </div>
                    ))}
                  </SectionBox>
                  <SectionBox title="Customer Invoices (Accounts Receivable)">
                    {bankArQuery.data?.customerInvoices.map((inv) => (
                      <div key={inv.id} className="py-2 flex items-center justify-between text-xs">
                        <div>
                          <span className="font-mono text-indigo-600 dark:text-indigo-400">{inv.invoiceNumber}</span>
                          <span className="ml-2 font-semibold text-slate-900 dark:text-white">
                            {inv.customer?.name} — {inv.description}
                          </span>
                          <div className="text-slate-500">Due: {String(inv.dueDate).slice(0, 10)} • {inv.status}</div>
                        </div>
                        <div className="text-right">
                          <div className="font-bold">{formatLkr(inv.totalAmount)}</div>
                          <div className="text-emerald-600">Paid: {formatLkr(inv.paidAmount)}</div>
                        </div>
                      </div>
                    ))}
                  </SectionBox>
                </>
              )}
            </div>
          )}

          {section === 'journals' && (
            <SectionBox title="General Ledger Journal Entries (Double-Entry)">
              {journalsQuery.isLoading ? (
                <LoadingSpinner />
              ) : journalsQuery.data?.length === 0 ? (
                <p className="text-xs text-slate-500">No journal entries posted yet.</p>
              ) : (
                <div className="space-y-3">
                  {journalsQuery.data?.map((je) => (
                    <div key={je.id} className="p-3 rounded-lg border border-slate-100 dark:border-slate-800 text-xs space-y-1.5">
                      <div className="flex justify-between font-semibold">
                        <span className="font-mono text-indigo-600 dark:text-indigo-400">
                          {je.entryNumber} ({je.sourceModule})
                        </span>
                        <span>{String(je.entryDate).slice(0, 10)}</span>
                      </div>
                      <div className="text-slate-700 dark:text-slate-300">{je.description}</div>
                      <div className="pt-1 space-y-0.5 text-[11px] text-slate-500">
                        {je.lines?.map((l: any) => (
                          <div key={l.id} className="flex justify-between">
                            <span>{l.accountCode} {l.accountName}</span>
                            <span>
                              {Number(l.debit) > 0 ? `DR ${formatLkr(l.debit)}` : `CR ${formatLkr(l.credit)}`}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </SectionBox>
          )}
        </main>
      </div>
    </div>
  );
};

const SectionBox: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
  <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-5">
    <h2 className="text-sm font-semibold text-slate-900 dark:text-white mb-3">{title}</h2>
    {children}
  </div>
);
