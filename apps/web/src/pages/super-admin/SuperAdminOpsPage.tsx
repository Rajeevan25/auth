import React, { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Plus, RefreshCw, Search, X } from 'lucide-react';
import { SuperAdminLayout } from './SuperAdminLayout';
import {
  createSupportTicket,
  getDeploymentInfo,
  getInfrastructureStatus,
  listSupportTickets,
  updateSupportTicketStatus,
} from '../../lib/super-admin-api';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';
import { TabbedPage } from '../../components/common/TabbedPage';
import { AdminMonitoringPage } from '../admin/AdminMonitoringPage';

function formatUptime(totalSeconds?: number): string {
  const s = Math.max(0, totalSeconds ?? 0);
  const days = Math.floor(s / 86400);
  const hours = Math.floor((s % 86400) / 3600);
  const mins = Math.floor((s % 3600) / 60);
  const secs = s % 60;
  if (days > 0) return `${days}d ${hours}h ${mins}m`;
  if (hours > 0) return `${hours}h ${mins}m`;
  if (mins > 0) return `${mins}m ${secs}s`;
  return `${secs}s`;
}

export const SuperAdminOpsPage: React.FC = () => {
  const qc = useQueryClient();
  const [searchParams] = useSearchParams();
  const activeTab = searchParams.get('tab') ?? 'infrastructure';

  const infraQuery = useQuery({
    queryKey: ['super-admin-infra'],
    queryFn: () => getInfrastructureStatus().then((r) => r.data),
    enabled: activeTab === 'infrastructure',
  });

  const deployQuery = useQuery({
    queryKey: ['super-admin-deployment'],
    queryFn: () => getDeploymentInfo().then((r) => r.data.deployment),
    enabled: activeTab === 'deployment',
  });

  const ticketsQuery = useQuery({
    queryKey: ['super-admin-tickets'],
    queryFn: () => listSupportTickets().then((r) => r.data.tickets),
  });

  const openTicketCount = (ticketsQuery.data ?? []).filter(
    (t) => t.status === 'OPEN' || t.status === 'IN_PROGRESS',
  ).length;

  const [ticketForm, setTicketForm] = useState({
    subject: '',
    description: '',
    category: 'INFRA',
    priority: 'MEDIUM',
  });

  const [ticketSearch, setTicketSearch] = useState('');
  const [ticketStatusFilter, setTicketStatusFilter] = useState('');
  const [ticketPriorityFilter, setTicketPriorityFilter] = useState('');
  const [ticketCategoryFilter, setTicketCategoryFilter] = useState('');

  const filteredTickets = useMemo(() => {
    const q = ticketSearch.trim().toLowerCase();
    return (ticketsQuery.data ?? []).filter((t) => {
      if (ticketStatusFilter && t.status !== ticketStatusFilter) return false;
      if (ticketPriorityFilter && t.priority !== ticketPriorityFilter) return false;
      if (ticketCategoryFilter && t.category !== ticketCategoryFilter) return false;
      if (q) {
        const hay = `${t.ticketNumber} ${t.subject} ${t.description} ${t.createdByEmail ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [ticketsQuery.data, ticketSearch, ticketStatusFilter, ticketPriorityFilter, ticketCategoryFilter]);

  const createTicketMutation = useMutation({
    mutationFn: () => createSupportTicket(ticketForm),
    onSuccess: () => {
      setTicketForm({
        subject: '',
        description: '',
        category: 'INFRA',
        priority: 'MEDIUM',
      });
      qc.invalidateQueries({ queryKey: ['super-admin-tickets'] });
      qc.invalidateQueries({ queryKey: ['super-admin-dashboard'] });
    },
  });

  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      updateSupportTicketStatus(id, status),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['super-admin-tickets'] });
      qc.invalidateQueries({ queryKey: ['super-admin-dashboard'] });
    },
  });

  return (
    <SuperAdminLayout>
      <TabbedPage
        title="Infrastructure & Ops"
        subtitle="Monitor real-time server & database health, deployment runtime, and internal support tickets."
        defaultTab="infrastructure"
        actions={
          activeTab === 'infrastructure' ? (
            <button
              type="button"
              onClick={() => infraQuery.refetch()}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${infraQuery.isFetching ? 'animate-spin' : ''}`} />
              Refresh Health
            </button>
          ) : undefined
        }
        tabs={[
          {
            key: 'infrastructure',
            label: 'Server & DB Health',
            render: () =>
              infraQuery.isLoading ? (
                <LoadingSpinner />
              ) : (
                <div className="space-y-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
                      <p className="text-xs text-slate-500">Database</p>
                      <p className="text-lg font-bold text-emerald-600">
                        {infraQuery.data?.database.status} ({infraQuery.data?.database.latencyMs} ms)
                      </p>
                      <p className="text-xs text-slate-500">
                        Process Uptime: {formatUptime(infraQuery.data?.server.uptimeSeconds)}
                      </p>
                    </div>
                    <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
                      <p className="text-xs text-slate-500">Host & CPUs</p>
                      <p className="text-lg font-bold">
                        {infraQuery.data?.server.hostname} ({infraQuery.data?.server.cpuCount} cores)
                      </p>
                      <p className="text-xs text-slate-500">
                        {infraQuery.data?.server.platform} · Load Avg:{' '}
                        {(infraQuery.data?.server.loadAvg ?? [0, 0, 0])
                          .map((n) => n.toFixed(2))
                          .join(' / ')}
                      </p>
                    </div>
                    <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
                      <p className="text-xs text-slate-500">Host Memory (Free / Total)</p>
                      <p className="text-lg font-bold">
                        {infraQuery.data?.server.freeMemoryMb} / {infraQuery.data?.server.totalMemoryMb} MB
                      </p>
                      <p className="text-xs text-slate-500">
                        Node RSS: {infraQuery.data?.server.processRssMb} MB · Heap:{' '}
                        {infraQuery.data?.server.processHeapUsedMb} MB
                      </p>
                    </div>
                  </div>

                  {/* Platform Storage & Table Counts */}
                  <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-3">
                    <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                      Database & System Record Counts
                    </h2>
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                      <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                        <p className="text-xs text-slate-500">Users</p>
                        <p className="text-lg font-extrabold mt-0.5">
                          {infraQuery.data?.counts.users ?? 0}
                        </p>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                        <p className="text-xs text-slate-500">Audit Logs</p>
                        <p className="text-lg font-extrabold mt-0.5">
                          {infraQuery.data?.counts.auditLogs ?? 0}
                        </p>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                        <p className="text-xs text-slate-500">System Logs</p>
                        <p className="text-lg font-extrabold mt-0.5">
                          {infraQuery.data?.counts.systemLogs ?? 0}
                        </p>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                        <p className="text-xs text-slate-500">Background Jobs</p>
                        <p className="text-lg font-extrabold mt-0.5">
                          {infraQuery.data?.counts.backgroundJobs ?? 0}
                        </p>
                      </div>
                      <div className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                        <p className="text-xs text-slate-500">Open Tickets</p>
                        <p className="text-lg font-extrabold mt-0.5 text-amber-600">
                          {infraQuery.data?.counts.openTickets ?? 0}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              ),
          },
          {
            key: 'deployment',
            label: 'Deployment Info',
            render: () =>
              deployQuery.isLoading ? (
                <LoadingSpinner />
              ) : (
                <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                  {Object.entries(deployQuery.data ?? {}).map(([k, v]) => (
                    <div key={k} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                      <p className="text-xs text-slate-500 font-mono">{k}</p>
                      <p className="font-semibold mt-0.5">
                        {k === 'uptimeSeconds' ? formatUptime(Number(v)) : String(v)}
                      </p>
                    </div>
                  ))}
                </div>
              ),
          },
          {
            key: 'tickets',
            label: 'Support Tickets',
            badge: openTicketCount,
            render: () => (
              <div className="space-y-4">
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    createTicketMutation.mutate();
                  }}
                  className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-5 gap-3"
                >
                  <input
                    required
                    placeholder="Ticket Subject"
                    value={ticketForm.subject}
                    onChange={(e) =>
                      setTicketForm((p) => ({ ...p, subject: e.target.value }))
                    }
                    className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                  <input
                    required
                    placeholder="Description"
                    value={ticketForm.description}
                    onChange={(e) =>
                      setTicketForm((p) => ({ ...p, description: e.target.value }))
                    }
                    className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  />
                  <select
                    value={ticketForm.category}
                    onChange={(e) =>
                      setTicketForm((p) => ({ ...p, category: e.target.value }))
                    }
                    className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="INFRA">INFRA</option>
                    <option value="ACCESS">ACCESS</option>
                    <option value="CONFIG">CONFIG</option>
                    <option value="BUG">BUG</option>
                  </select>
                  <select
                    value={ticketForm.priority}
                    onChange={(e) =>
                      setTicketForm((p) => ({ ...p, priority: e.target.value }))
                    }
                    className="px-3 py-2 text-sm rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="LOW">LOW</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HIGH">HIGH</option>
                    <option value="CRITICAL">CRITICAL</option>
                  </select>
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg bg-amber-600 hover:bg-amber-700 text-white"
                  >
                    <Plus className="w-4 h-4" />
                    Create Ticket
                  </button>
                </form>

                {/* Filter Bar */}
                <div className="p-3 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-5 gap-2.5">
                  <div className="relative sm:col-span-2">
                    <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      value={ticketSearch}
                      onChange={(e) => setTicketSearch(e.target.value)}
                      placeholder="Search tickets by number, subject, description..."
                      className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    />
                  </div>
                  <select
                    value={ticketStatusFilter}
                    onChange={(e) => setTicketStatusFilter(e.target.value)}
                    className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="">All Statuses</option>
                    <option value="OPEN">OPEN</option>
                    <option value="IN_PROGRESS">IN_PROGRESS</option>
                    <option value="RESOLVED">RESOLVED</option>
                    <option value="CLOSED">CLOSED</option>
                  </select>
                  <select
                    value={ticketPriorityFilter}
                    onChange={(e) => setTicketPriorityFilter(e.target.value)}
                    className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                  >
                    <option value="">All Priorities</option>
                    <option value="LOW">LOW</option>
                    <option value="MEDIUM">MEDIUM</option>
                    <option value="HIGH">HIGH</option>
                    <option value="CRITICAL">CRITICAL</option>
                  </select>
                  <div className="flex items-center gap-2">
                    <select
                      value={ticketCategoryFilter}
                      onChange={(e) => setTicketCategoryFilter(e.target.value)}
                      className="flex-1 px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                    >
                      <option value="">All Categories</option>
                      <option value="INFRA">INFRA</option>
                      <option value="ACCESS">ACCESS</option>
                      <option value="CONFIG">CONFIG</option>
                      <option value="BUG">BUG</option>
                    </select>
                    {(ticketSearch || ticketStatusFilter || ticketPriorityFilter || ticketCategoryFilter) && (
                      <button
                        type="button"
                        onClick={() => {
                          setTicketSearch('');
                          setTicketStatusFilter('');
                          setTicketPriorityFilter('');
                          setTicketCategoryFilter('');
                        }}
                        className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 hover:text-slate-900 dark:hover:text-white"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {ticketsQuery.isLoading ? (
                  <LoadingSpinner />
                ) : (
                  <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                    {filteredTickets.length === 0 ? (
                      <p className="p-6 text-xs text-slate-500">No support tickets match the current filters.</p>
                    ) : (
                      filteredTickets.map((t) => (
                        <div
                          key={t.id}
                          className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                        >
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-xs font-mono font-bold text-amber-600">
                                {t.ticketNumber}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold text-slate-600 dark:text-slate-300">
                                {t.category}
                              </span>
                              <span className="text-sm font-semibold">{t.subject}</span>
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {t.priority} • {t.description}
                            </p>
                          </div>
                          <select
                            value={t.status}
                            onChange={(e) =>
                              statusMutation.mutate({ id: t.id, status: e.target.value })
                            }
                            className="px-2.5 py-1.5 text-xs rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800"
                          >
                            <option value="OPEN">OPEN</option>
                            <option value="IN_PROGRESS">IN_PROGRESS</option>
                            <option value="RESOLVED">RESOLVED</option>
                            <option value="CLOSED">CLOSED</option>
                          </select>
                        </div>
                      ))
                    )}
                  </div>
                )}
              </div>
            ),
          },
          {
            key: 'logs',
            label: 'App & Error Logs',
            render: () => <AdminMonitoringPage section="logs" embedded />,
          },
          {
            key: 'jobs',
            label: 'Background Jobs',
            render: () => <AdminMonitoringPage section="jobs" embedded />,
          },
        ]}
      />
    </SuperAdminLayout>
  );
};
