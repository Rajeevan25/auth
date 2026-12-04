import React, { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { LifeBuoy, Plus, Rocket, Server } from 'lucide-react';
import { SuperAdminLayout } from './SuperAdminLayout';
import {
  createSupportTicket,
  getDeploymentInfo,
  getInfrastructureStatus,
  listSupportTickets,
  updateSupportTicketStatus,
} from '../../lib/super-admin-api';
import { LoadingSpinner } from '../../components/common/LoadingSpinner';

type OpsSection = 'infrastructure' | 'tickets' | 'deployment';

export const SuperAdminOpsPage: React.FC<{ section: OpsSection }> = ({
  section,
}) => {
  const qc = useQueryClient();

  const infraQuery = useQuery({
    queryKey: ['super-admin-infra'],
    queryFn: () => getInfrastructureStatus().then((r) => r.data),
    enabled: section === 'infrastructure',
  });

  const deployQuery = useQuery({
    queryKey: ['super-admin-deployment'],
    queryFn: () => getDeploymentInfo().then((r) => r.data.deployment),
    enabled: section === 'deployment',
  });

  const ticketsQuery = useQuery({
    queryKey: ['super-admin-tickets'],
    queryFn: () => listSupportTickets().then((r) => r.data.tickets),
    enabled: section === 'tickets',
  });
  const [ticketForm, setTicketForm] = useState({
    subject: '',
    description: '',
    category: 'INFRA',
    priority: 'MEDIUM',
  });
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
    },
  });
  const statusMutation = useMutation({
    mutationFn: ({ id, status }: { id: string; status: string }) =>
      updateSupportTicketStatus(id, status),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['super-admin-tickets'] }),
  });

  return (
    <SuperAdminLayout>
      <div className="space-y-6">
        {section === 'infrastructure' && (
          <>
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <Server className="w-6 h-6 text-amber-500" />
                Infrastructure & Server Monitoring
              </h1>
              <p className="text-sm text-slate-500">
                Real-time host CPU, memory, and database health metrics.
              </p>
            </div>
            {infraQuery.isLoading ? (
              <LoadingSpinner />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
                  <p className="text-xs text-slate-500">Database</p>
                  <p className="text-lg font-bold text-emerald-600">
                    {infraQuery.data?.database.status} ({infraQuery.data?.database.latencyMs} ms)
                  </p>
                </div>
                <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
                  <p className="text-xs text-slate-500">Host & CPUs</p>
                  <p className="text-lg font-bold">
                    {infraQuery.data?.server.hostname} ({infraQuery.data?.server.cpuCount} cores)
                  </p>
                  <p className="text-xs text-slate-500">{infraQuery.data?.server.platform}</p>
                </div>
                <div className="p-5 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 space-y-1">
                  <p className="text-xs text-slate-500">Host Memory (Free / Total)</p>
                  <p className="text-lg font-bold">
                    {infraQuery.data?.server.freeMemoryMb} / {infraQuery.data?.server.totalMemoryMb} MB
                  </p>
                  <p className="text-xs text-slate-500">
                    Node RSS: {infraQuery.data?.server.processRssMb} MB
                  </p>
                </div>
              </div>
            )}
          </>
        )}

        {section === 'deployment' && (
          <>
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <Rocket className="w-6 h-6 text-amber-500" />
                Deployment Information
              </h1>
              <p className="text-sm text-slate-500">
                Active runtime build, environment, and process uptime details.
              </p>
            </div>
            {deployQuery.isLoading ? (
              <LoadingSpinner />
            ) : (
              <div className="p-6 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
                {Object.entries(deployQuery.data ?? {}).map(([k, v]) => (
                  <div key={k} className="p-3 rounded-lg bg-slate-50 dark:bg-slate-800/60">
                    <p className="text-xs text-slate-500 font-mono">{k}</p>
                    <p className="font-semibold mt-0.5">{String(v)}</p>
                  </div>
                ))}
              </div>
            )}
          </>
        )}

        {section === 'tickets' && (
          <>
            <div>
              <h1 className="text-2xl font-bold flex items-center gap-2">
                <LifeBuoy className="w-6 h-6 text-amber-500" />
                Internal Support Tickets
              </h1>
              <p className="text-sm text-slate-500">
                Track escalated company IT, access, and configuration issues.
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                createTicketMutation.mutate();
              }}
              className="p-4 rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-4 gap-3"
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

            {ticketsQuery.isLoading ? (
              <LoadingSpinner />
            ) : (
              <div className="rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 divide-y divide-slate-100 dark:divide-slate-800">
                {(ticketsQuery.data ?? []).length === 0 ? (
                  <p className="p-6 text-xs text-slate-500">No support tickets logged.</p>
                ) : (
                  (ticketsQuery.data ?? []).map((t) => (
                    <div
                      key={t.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-bold text-amber-600">
                            {t.ticketNumber}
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
          </>
        )}
      </div>
    </SuperAdminLayout>
  );
};
