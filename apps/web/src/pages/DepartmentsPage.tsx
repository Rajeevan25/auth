import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import {
  Plus,
  Edit2,
  Trash2,
  Search,
  Users,
  GitBranch,
  List,
  FolderKanban,
  MapPin,
  ChevronRight,
  Building2,
} from 'lucide-react';
import { getDepartments, deactivateDepartment } from '../lib/hrm-api';
import { getDepartmentTree } from '../lib/departments-api';
import type { Department, DepartmentTreeNode } from '../types';
import { DashboardNavbar } from '../components/layout/DashboardNavbar';
import { Sidebar } from '../components/layout/Sidebar';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { DepartmentFormModal } from '../components/departments/DepartmentFormModal';
import { formatMoney } from '../components/departments/department-ui.utils';
import { useAuth } from '../hooks/useAuth';
import { useWorkAccess } from '../hooks/useWorkAccess';

const MANAGE_ROLES = ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER'];

function TreeNodeCard({
  node,
  depth = 0,
  canViewFinancials,
  onNavigate,
}: {
  node: DepartmentTreeNode;
  depth?: number;
  canViewFinancials: boolean;
  onNavigate: (id: string) => void;
}) {
  return (
    <div className={depth > 0 ? 'ml-6 pl-4 border-l-2 border-slate-200 dark:border-slate-800' : ''}>
      <div
        onClick={() => onNavigate(node.id)}
        className="mb-2.5 p-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 hover:border-brand-400 dark:hover:border-brand-600 transition cursor-pointer flex flex-col sm:flex-row sm:items-center justify-between gap-3"
      >
        <div className="space-y-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <Building2 className="w-4 h-4 text-brand-600 dark:text-brand-400 shrink-0" />
            <span className="font-bold text-sm text-slate-900 dark:text-white">{node.name}</span>
            <span className="font-mono text-[11px] px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
              {node.code}
            </span>
            <span
              className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                node.isActive
                  ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                  : 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
              }`}
            >
              {node.isActive ? 'Active' : 'Inactive'}
            </span>
          </div>
          <div className="flex items-center gap-4 flex-wrap text-xs text-slate-500 dark:text-slate-400">
            <span>Head: {node.head?.name ?? 'Unassigned'}</span>
            {node.branchLocation && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="w-3 h-3" />
                {node.branchLocation}
              </span>
            )}
            {canViewFinancials && node.costCenter && <span>CC: {node.costCenter}</span>}
            {canViewFinancials && node.budget !== null && node.budget !== undefined && (
              <span>Budget: {formatMoney(node.budget, node.budgetCurrency)}</span>
            )}
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs text-slate-600 dark:text-slate-300 shrink-0">
          <span className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg">
            <Users className="w-3.5 h-3.5 text-slate-400" />
            {node._count.users}
          </span>
          {node._count.ownedProjects !== undefined && (
            <span className="inline-flex items-center gap-1 bg-slate-100 dark:bg-slate-800 px-2.5 py-1 rounded-lg">
              <FolderKanban className="w-3.5 h-3.5 text-slate-400" />
              {node._count.ownedProjects} projects
            </span>
          )}
          <ChevronRight className="w-4 h-4 text-slate-400" />
        </div>
      </div>

      {node.children.length > 0 && (
        <div className="space-y-1">
          {node.children.map((child) => (
            <TreeNodeCard
              key={child.id}
              node={child}
              depth={depth + 1}
              canViewFinancials={canViewFinancials}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export const DepartmentsPage: React.FC = () => {
  const navigate = useNavigate();
  const { user: me } = useAuth();
  const workAccess = useWorkAccess();
  const qc = useQueryClient();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [viewMode, setViewMode] = useState<'table' | 'tree'>('table');
  const [modalDept, setModalDept] = useState<Department | null | undefined>(undefined);
  const [deactivateTarget, setDeactivateTarget] = useState<Department | null>(null);

  const canManage = me ? MANAGE_ROLES.includes(me.role) : false;
  const canViewFinancials = Boolean(
    workAccess.isAdmin ||
      workAccess.headedDepartmentIds.length > 0 ||
      me?.role === 'HR_MANAGER' ||
      me?.role === 'FINANCE_MANAGER' ||
      me?.role === 'FINANCE_EXECUTIVE',
  );

  const { data, isLoading } = useQuery({
    queryKey: ['departments', search, statusFilter],
    queryFn: () =>
      getDepartments({
        search: search || undefined,
        isActive: statusFilter === 'all' ? undefined : statusFilter === 'active',
      }).then((r) => r.data),
    placeholderData: (prev) => prev,
  });

  const treeQuery = useQuery({
    queryKey: ['department-tree'],
    queryFn: () => getDepartmentTree().then((r) => r.data.tree),
    enabled: viewMode === 'tree',
  });

  const deactivateMutation = useMutation({
    mutationFn: (id: string) => deactivateDepartment(id),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['departments'] });
      qc.invalidateQueries({ queryKey: ['department-tree'] });
      setDeactivateTarget(null);
    },
  });

  const depts = data?.departments ?? [];

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <DashboardNavbar onToggleSidebar={() => setIsSidebarOpen((p) => !p)} />
      <div className="flex flex-1">
        <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
        <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">Departments</h1>
              <p className="text-xs text-slate-500 mt-0.5">
                {depts.length} {depts.length === 1 ? 'department' : 'departments'}
              </p>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              <div className="inline-flex rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    viewMode === 'table'
                      ? 'bg-brand-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <List className="w-3.5 h-3.5" />
                  Table
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('tree')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    viewMode === 'tree'
                      ? 'bg-brand-600 text-white'
                      : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  <GitBranch className="w-3.5 h-3.5" />
                  Hierarchy
                </button>
              </div>

              {canManage && (
                <button
                  type="button"
                  onClick={() => setModalDept(null)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-brand-600 hover:bg-brand-700 text-white text-xs sm:text-sm font-semibold transition shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  New Department
                </button>
              )}
            </div>
          </div>

          {viewMode === 'table' && (
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1 max-w-sm">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-brand-500"
                  placeholder="Search name, code, location, cost center…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              {canManage && (
                <select
                  aria-label="Filter by status"
                  value={statusFilter}
                  onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
                  className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-700 dark:text-slate-300 outline-none focus:ring-2 focus:ring-brand-500"
                >
                  <option value="all">All Statuses</option>
                  <option value="active">Active Only</option>
                  <option value="inactive">Inactive Only</option>
                </select>
              )}
            </div>
          )}

          {viewMode === 'tree' ? (
            <div className="space-y-2">
              {treeQuery.isLoading ? (
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-center py-20">
                  <LoadingSpinner size="lg" />
                </div>
              ) : (treeQuery.data ?? []).length === 0 ? (
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 text-center py-20 text-sm text-slate-500">
                  No departments found.
                </div>
              ) : (
                (treeQuery.data ?? []).map((node) => (
                  <TreeNodeCard
                    key={node.id}
                    node={node}
                    canViewFinancials={canViewFinancials}
                    onNavigate={(id) => navigate(`/departments/${id}`)}
                  />
                ))
              )}
            </div>
          ) : (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
              {isLoading ? (
                <div className="flex items-center justify-center py-20">
                  <LoadingSpinner size="lg" />
                </div>
              ) : depts.length === 0 ? (
                <div className="text-center py-20 text-sm text-slate-500">No departments found.</div>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                        <th className="text-left px-5 py-3 font-semibold">Department</th>
                        <th className="text-left px-5 py-3 font-semibold">Code</th>
                        <th className="text-left px-5 py-3 font-semibold hidden md:table-cell">Head</th>
                        <th className="text-left px-5 py-3 font-semibold hidden lg:table-cell">
                          {canViewFinancials ? 'Location / CC' : 'Location'}
                        </th>
                        {canViewFinancials && (
                          <th className="text-left px-5 py-3 font-semibold hidden xl:table-cell">
                            Budget
                          </th>
                        )}
                        <th className="text-left px-5 py-3 font-semibold">Members</th>
                        {canViewFinancials && (
                          <th className="text-left px-5 py-3 font-semibold hidden sm:table-cell">
                            Projects
                          </th>
                        )}
                        {canManage && <th className="text-left px-5 py-3 font-semibold">Status</th>}
                        {canManage && <th className="text-right px-5 py-3 font-semibold">Actions</th>}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                      {depts.map((d) => (
                        <tr
                          key={d.id}
                          onClick={() => navigate(`/departments/${d.id}`)}
                          className="hover:bg-slate-50 dark:hover:bg-slate-800/50 transition cursor-pointer"
                        >
                          <td className="px-5 py-3">
                            <div className="font-semibold text-slate-900 dark:text-white text-xs">
                              {d.name}
                            </div>
                            {d.parentDepartment && (
                              <div className="text-[11px] text-slate-400">
                                Under {d.parentDepartment.name}
                              </div>
                            )}
                          </td>
                          <td className="px-5 py-3">
                            <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                              {d.code}
                            </span>
                          </td>
                          <td className="px-5 py-3 hidden md:table-cell text-xs text-slate-700 dark:text-slate-300">
                            {d.head?.name ?? <span className="text-slate-400">—</span>}
                          </td>
                          <td className="px-5 py-3 hidden lg:table-cell text-xs text-slate-600 dark:text-slate-400">
                            <div>{d.branchLocation ?? '—'}</div>
                            {canViewFinancials && d.costCenter && (
                              <div className="font-mono text-[11px] text-slate-400">{d.costCenter}</div>
                            )}
                          </td>
                          {canViewFinancials && (
                            <td className="px-5 py-3 hidden xl:table-cell text-xs text-slate-700 dark:text-slate-300">
                              {formatMoney(d.budget, d.budgetCurrency ?? 'LKR')}
                            </td>
                          )}
                          <td className="px-5 py-3">
                            <div className="inline-flex items-center gap-1 text-xs text-slate-700 dark:text-slate-300">
                              <Users className="w-3.5 h-3.5 text-slate-400" />
                              {d._count?.users ?? 0}
                            </div>
                          </td>
                          {canViewFinancials && (
                            <td className="px-5 py-3 hidden sm:table-cell">
                              {d._count?.ownedProjects !== undefined ? (
                                <div className="inline-flex items-center gap-1 text-xs text-slate-700 dark:text-slate-300">
                                  <FolderKanban className="w-3.5 h-3.5 text-slate-400" />
                                  {d._count.ownedProjects}
                                </div>
                              ) : (
                                <span className="text-xs text-slate-400">—</span>
                              )}
                            </td>
                          )}
                          {canManage && (
                            <td className="px-5 py-3">
                              <span
                                className={`inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                                  d.isActive
                                    ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                    : 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                                }`}
                              >
                                {d.isActive ? 'Active' : 'Inactive'}
                              </span>
                            </td>
                          )}
                          {canManage && (
                            <td className="px-5 py-3 text-right">
                              <div className="flex items-center justify-end gap-1">
                                <button
                                  type="button"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setModalDept(d);
                                  }}
                                  className="p-1.5 rounded-lg text-slate-400 hover:text-brand-600 hover:bg-brand-50 dark:hover:bg-brand-950/60 transition"
                                  title="Edit"
                                >
                                  <Edit2 className="w-3.5 h-3.5" />
                                </button>
                                {d.isActive && (
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setDeactivateTarget(d);
                                    }}
                                    className="p-1.5 rounded-lg text-slate-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/60 transition"
                                    title="Deactivate"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                )}
                              </div>
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </main>
      </div>

      {modalDept !== undefined && (
        <DepartmentFormModal dept={modalDept} onClose={() => setModalDept(undefined)} />
      )}

      {deactivateTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            onClick={() => setDeactivateTarget(null)}
          />
          <div className="relative z-10 w-full max-w-sm bg-white dark:bg-slate-900 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-800 p-6 space-y-4">
            <h3 className="font-bold text-sm text-slate-900 dark:text-white">Deactivate Department?</h3>
            <p className="text-xs text-slate-600 dark:text-slate-400">
              Are you sure you want to deactivate <strong>{deactivateTarget.name}</strong>? Departments
              with active users, active sub-departments, or active owned projects cannot be
              deactivated.
            </p>
            {deactivateMutation.isError && (
              <p className="text-xs text-red-500">
                {(deactivateMutation.error as { response?: { data?: { message?: string } } })
                  ?.response?.data?.message ?? 'Failed to deactivate'}
              </p>
            )}
            <div className="flex gap-3">
              <button
                type="button"
                onClick={() => deactivateMutation.mutate(deactivateTarget.id)}
                disabled={deactivateMutation.isPending}
                className="flex-1 px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white text-sm font-semibold transition disabled:opacity-60"
              >
                {deactivateMutation.isPending ? 'Deactivating…' : 'Yes, Deactivate'}
              </button>
              <button
                type="button"
                onClick={() => setDeactivateTarget(null)}
                className="px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
