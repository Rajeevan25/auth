import React, { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  Building2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  GitBranch,
  LayoutList,
  Mail,
  Search,
  Users,
} from 'lucide-react';
import {
  getDepartments,
  getDesignations,
  getOrgDirectory,
  OrgDirectoryEntry,
  updateOrgDirectoryVisibility,
} from '../lib/hrm-api';
import { DashboardNavbar } from '../components/layout/DashboardNavbar';
import { Sidebar } from '../components/layout/Sidebar';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { useAuth } from '../hooks/useAuth';

interface DirTreeNode {
  entry: OrgDirectoryEntry;
  children: DirTreeNode[];
  totalDescendants: number;
  matchesSearch: boolean;
  hasMatchingDescendant: boolean;
}

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

function buildDirForest(entries: OrgDirectoryEntry[], search: string): DirTreeNode[] {
  const q = search.trim().toLowerCase();
  const byId = new Map<string, OrgDirectoryEntry>();
  for (const e of entries) byId.set(e.id, e);

  const childrenMap = new Map<string, OrgDirectoryEntry[]>();
  const roots: OrgDirectoryEntry[] = [];

  for (const e of entries) {
    if (e.managerId && byId.has(e.managerId) && e.managerId !== e.id) {
      const list = childrenMap.get(e.managerId) ?? [];
      list.push(e);
      childrenMap.set(e.managerId, list);
    } else {
      roots.push(e);
    }
  }

  const sortEntries = (list: OrgDirectoryEntry[]) =>
    list.sort((a, b) => {
      const levelDiff = (b.designation?.level ?? -1) - (a.designation?.level ?? -1);
      if (levelDiff !== 0) return levelDiff;
      return a.name.localeCompare(b.name);
    });

  const visited = new Set<string>();
  const toNode = (entry: OrgDirectoryEntry): DirTreeNode => {
    visited.add(entry.id);
    const rawChildren = sortEntries([...(childrenMap.get(entry.id) ?? [])]);
    const children: DirTreeNode[] = [];
    let totalDescendants = 0;
    let hasMatchingDescendant = false;

    for (const child of rawChildren) {
      if (visited.has(child.id)) continue;
      const childNode = toNode(child);
      children.push(childNode);
      totalDescendants += 1 + childNode.totalDescendants;
      if (childNode.matchesSearch || childNode.hasMatchingDescendant) {
        hasMatchingDescendant = true;
      }
    }

    const matchesSearch = Boolean(
      q &&
        (entry.name.toLowerCase().includes(q) ||
          entry.email.toLowerCase().includes(q) ||
          (entry.department?.name ?? '').toLowerCase().includes(q) ||
          (entry.designation?.name ?? '').toLowerCase().includes(q)),
    );

    return { entry, children, totalDescendants, matchesSearch, hasMatchingDescendant };
  };

  const forest = sortEntries([...roots]).map((r) => toNode(r));
  for (const e of entries) {
    if (!visited.has(e.id)) forest.push(toNode(e));
  }
  return forest;
}

const DirectoryNodeCard: React.FC<{
  node: DirTreeNode;
  depth: number;
  collapsedMap: Record<string, boolean>;
  onToggleCollapse: (id: string) => void;
  hasSearch: boolean;
  showDepartment: boolean;
}> = ({ node, depth, collapsedMap, onToggleCollapse, hasSearch, showDepartment }) => {
  const { entry, children, totalDescendants, matchesSearch, hasMatchingDescendant } = node;
  const hasChildren = children.length > 0;
  const isCollapsed = hasSearch && hasMatchingDescendant ? false : Boolean(collapsedMap[entry.id]);
  const dimmed = hasSearch && !matchesSearch && !hasMatchingDescendant;

  return (
    <div
      className={
        depth > 0
          ? 'relative pl-6 before:content-[""] before:absolute before:left-2.5 before:top-0 before:bottom-0 before:w-px before:bg-slate-200 dark:before:bg-slate-800'
          : ''
      }
    >
      <div
        className={`flex items-center justify-between gap-3 p-3 rounded-xl border transition ${
          matchesSearch
            ? 'bg-brand-50/70 dark:bg-brand-950/30 border-brand-500 shadow-sm'
            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800'
        } ${dimmed ? 'opacity-45' : ''}`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {hasChildren ? (
            <button
              type="button"
              onClick={() => onToggleCollapse(entry.id)}
              className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 shrink-0"
            >
              {isCollapsed ? (
                <ChevronRight className="w-4 h-4" />
              ) : (
                <ChevronDown className="w-4 h-4" />
              )}
            </button>
          ) : (
            <span className="w-6 shrink-0" />
          )}

          <div className="w-8 h-8 rounded-full bg-brand-100 dark:bg-brand-950/70 text-brand-700 dark:text-brand-300 font-bold text-xs flex items-center justify-center shrink-0">
            {initialsOf(entry.name)}
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-xs text-slate-900 dark:text-white truncate">
                {entry.name}
              </span>
              {entry.designation && (
                <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
                  {entry.designation.name}
                </span>
              )}
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
              <a
                href={`mailto:${entry.email}`}
                className="inline-flex items-center gap-1 hover:text-brand-600 transition"
              >
                <Mail className="w-3 h-3" />
                {entry.email}
              </a>
              {showDepartment && entry.department && (
                <span className="inline-flex items-center gap-1 text-slate-400">
                  • <Building2 className="w-3 h-3" /> {entry.department.name}
                </span>
              )}
              {depth === 0 && entry.manager && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-700 dark:text-amber-300">
                  Reports to: {entry.manager.name}
                </span>
              )}
            </div>
          </div>
        </div>

        {hasChildren && (
          <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 shrink-0">
            <Users className="w-3 h-3" />
            {children.length} direct
            {totalDescendants > children.length ? ` · ${totalDescendants} total` : ''}
          </span>
        )}
      </div>

      {hasChildren && !isCollapsed && (
        <div className="mt-2 space-y-2">
          {children.map((child) => (
            <DirectoryNodeCard
              key={child.entry.id}
              node={child}
              depth={depth + 1}
              collapsedMap={collapsedMap}
              onToggleCollapse={onToggleCollapse}
              hasSearch={hasSearch}
              showDepartment={showDepartment}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export const CompanyDirectoryPage: React.FC = () => {
  const { user: me } = useAuth();
  const qc = useQueryClient();
  const isSuperAdmin = me?.role === 'SUPER_ADMIN';

  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [viewMode, setViewMode] = useState<'table' | 'hierarchy'>('table');
  const [groupMode, setGroupMode] = useState<'reporting' | 'department'>('reporting');
  const [collapsedMap, setCollapsedMap] = useState<Record<string, boolean>>({});
  const [search, setSearch] = useState('');
  const [filterDept, setFilterDept] = useState('');
  const [filterDesig, setFilterDesig] = useState('');
  const [page, setPage] = useState(1);

  const { data: depts } = useQuery({
    queryKey: ['departments-all'],
    queryFn: () => getDepartments({ isActive: true, limit: 100 }).then((r) => r.data.departments),
  });
  const { data: desigs } = useQuery({
    queryKey: ['designations-all'],
    queryFn: () => getDesignations({ isActive: true, limit: 100 }).then((r) => r.data.designations),
  });

  const tableQuery = useQuery({
    queryKey: ['org-directory', page, search, filterDept, filterDesig],
    queryFn: () =>
      getOrgDirectory({
        page,
        limit: 25,
        search: search || undefined,
        departmentId: filterDept || undefined,
        designationId: filterDesig || undefined,
      }).then((r) => r.data),
    placeholderData: (prev) => prev,
    enabled: viewMode === 'table',
  });

  const treeQuery = useQuery({
    queryKey: ['org-directory-tree', filterDept, filterDesig],
    queryFn: async () => {
      const baseParams = {
        limit: 100,
        departmentId: filterDept || undefined,
        designationId: filterDesig || undefined,
      };
      const first = await getOrgDirectory({ ...baseParams, page: 1 }).then((r) => r.data);
      const entries = [...(first.entries ?? [])];
      const totalPages = Math.min(first.meta?.totalPages ?? 1, 10);
      if (first.enabled && totalPages > 1) {
        const rest = await Promise.all(
          Array.from({ length: totalPages - 1 }, (_, i) =>
            getOrgDirectory({ ...baseParams, page: i + 2 }).then((r) => r.data.entries ?? []),
          ),
        );
        for (const batch of rest) entries.push(...batch);
      }
      return { enabled: first.enabled, entries, total: first.meta?.total ?? entries.length };
    },
    enabled: viewMode === 'hierarchy',
  });

  const visibilityMutation = useMutation({
    mutationFn: (enabled: boolean) => updateOrgDirectoryVisibility(enabled),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['org-directory'] });
      qc.invalidateQueries({ queryKey: ['org-directory-tree'] });
    },
  });

  const activeData = viewMode === 'table' ? tableQuery.data : treeQuery.data;
  const isEnabled = activeData?.enabled !== false;
  const entries = tableQuery.data?.entries ?? [];
  const treeEntries = treeQuery.data?.entries ?? [];
  const meta = tableQuery.data?.meta;

  const reportingForest = useMemo(
    () => buildDirForest(treeEntries, search),
    [treeEntries, search],
  );

  const departmentGroups = useMemo(() => {
    const groups = new Map<string, { id: string; name: string; code: string; items: OrgDirectoryEntry[] }>();
    for (const e of treeEntries) {
      const key = e.department?.id ?? '__unassigned__';
      const existing = groups.get(key) ?? {
        id: key,
        name: e.department?.name ?? 'General / Unassigned',
        code: e.department?.code ?? 'GENERAL',
        items: [],
      };
      existing.items.push(e);
      groups.set(key, existing);
    }
    return Array.from(groups.values())
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((g) => ({ ...g, forest: buildDirForest(g.items, search) }));
  }, [treeEntries, search]);

  const toggleCollapse = (id: string) =>
    setCollapsedMap((prev) => ({ ...prev, [id]: !prev[id] }));

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <DashboardNavbar onToggleSidebar={() => setIsSidebarOpen((p) => !p)} />
      <div className="flex flex-1">
        <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
        <main className="flex-1 min-w-0 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10 space-y-5">
          {/* Header */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
                Company Directory
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                {viewMode === 'hierarchy'
                  ? `${treeQuery.data?.total ?? treeEntries.length} active colleagues`
                  : `${meta?.total ?? 0} active colleagues`}
                {' · '}Read-only work directory (Name, Work Email, Department, Designation)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {isSuperAdmin && (
                <button
                  type="button"
                  disabled={visibilityMutation.isPending}
                  onClick={() => visibilityMutation.mutate(!isEnabled)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border text-xs font-semibold transition ${
                    isEnabled
                      ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                      : 'border-rose-500/30 bg-rose-500/10 text-rose-700 dark:text-rose-300'
                  }`}
                  title="Toggle whether all employees can view the Company Directory"
                >
                  {isEnabled ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                  Employee Visibility: {isEnabled ? 'ON' : 'OFF'}
                </button>
              )}

              <div className="inline-flex bg-slate-200/70 dark:bg-slate-800 p-1 rounded-xl text-xs font-semibold">
                <button
                  type="button"
                  onClick={() => setViewMode('table')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition ${
                    viewMode === 'table'
                      ? 'bg-white dark:bg-slate-900 text-brand-600 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  <LayoutList className="w-3.5 h-3.5" />
                  Table
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('hierarchy')}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition ${
                    viewMode === 'hierarchy'
                      ? 'bg-white dark:bg-slate-900 text-brand-600 shadow-sm'
                      : 'text-slate-600 dark:text-slate-400 hover:text-slate-900'
                  }`}
                >
                  <GitBranch className="w-3.5 h-3.5" />
                  Org Chart
                </button>
              </div>
            </div>
          </div>

          {!isEnabled && !isSuperAdmin ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-12 text-center space-y-2">
              <EyeOff className="w-8 h-8 mx-auto text-slate-400" />
              <p className="text-sm font-semibold text-slate-700 dark:text-slate-200">
                Company Directory is currently disabled
              </p>
              <p className="text-xs text-slate-500">
                Your organization administrator has restricted access to the company-wide directory.
              </p>
            </div>
          ) : (
            <>
              {/* Filters */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="relative lg:col-span-2">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                  <input
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-brand-500"
                    placeholder="Search by name or work email…"
                    value={search}
                    onChange={(e) => {
                      setSearch(e.target.value);
                      setPage(1);
                    }}
                  />
                </div>
                <select
                  className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-brand-500"
                  value={filterDept}
                  onChange={(e) => {
                    setFilterDept(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">All Departments</option>
                  {depts?.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
                <select
                  className="px-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-brand-500"
                  value={filterDesig}
                  onChange={(e) => {
                    setFilterDesig(e.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">All Designations</option>
                  {desigs?.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              {viewMode === 'hierarchy' ? (
                treeQuery.isLoading ? (
                  <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 flex items-center justify-center py-20">
                    <LoadingSpinner size="lg" />
                  </div>
                ) : (
                  <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
                      <div className="inline-flex bg-slate-100 dark:bg-slate-800 p-1 rounded-xl text-xs font-semibold">
                        <button
                          type="button"
                          onClick={() => setGroupMode('reporting')}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition ${
                            groupMode === 'reporting'
                              ? 'bg-white dark:bg-slate-900 text-brand-600 shadow-sm'
                              : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          <GitBranch className="w-3.5 h-3.5" />
                          Reporting Tree
                        </button>
                        <button
                          type="button"
                          onClick={() => setGroupMode('department')}
                          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg transition ${
                            groupMode === 'department'
                              ? 'bg-white dark:bg-slate-900 text-brand-600 shadow-sm'
                              : 'text-slate-600 dark:text-slate-400'
                          }`}
                        >
                          <Building2 className="w-3.5 h-3.5" />
                          Group by Department
                        </button>
                      </div>
                      <div className="flex items-center gap-2 text-xs font-semibold">
                        <button
                          type="button"
                          onClick={() => setCollapsedMap({})}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                        >
                          Expand All
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            const next: Record<string, boolean> = {};
                            for (const e of treeEntries) next[e.id] = true;
                            setCollapsedMap(next);
                          }}
                          className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
                        >
                          Collapse All
                        </button>
                      </div>
                    </div>

                    {groupMode === 'reporting' ? (
                      <div className="space-y-3">
                        {reportingForest.map((node) => (
                          <DirectoryNodeCard
                            key={node.entry.id}
                            node={node}
                            depth={0}
                            collapsedMap={collapsedMap}
                            onToggleCollapse={toggleCollapse}
                            hasSearch={search.trim().length > 0}
                            showDepartment={true}
                          />
                        ))}
                      </div>
                    ) : (
                      <div className="space-y-4">
                        {departmentGroups.map((group) => (
                          <div
                            key={group.id}
                            className="rounded-2xl bg-slate-100/60 dark:bg-slate-900/50 border border-slate-200 dark:border-slate-800 overflow-hidden"
                          >
                            <div className="px-4 py-3 bg-white dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                              <div className="flex items-center gap-2">
                                <Building2 className="w-4 h-4 text-brand-600" />
                                <h2 className="text-sm font-bold">{group.name}</h2>
                                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                                  {group.code}
                                </span>
                              </div>
                              <span className="text-xs font-semibold text-slate-500">
                                {group.items.length} member{group.items.length === 1 ? '' : 's'}
                              </span>
                            </div>
                            <div className="p-4 space-y-2.5">
                              {group.forest.map((node) => (
                                <DirectoryNodeCard
                                  key={node.entry.id}
                                  node={node}
                                  depth={0}
                                  collapsedMap={collapsedMap}
                                  onToggleCollapse={toggleCollapse}
                                  hasSearch={search.trim().length > 0}
                                  showDepartment={false}
                                />
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )
              ) : (
                <>
                  <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm overflow-hidden">
                    {tableQuery.isLoading ? (
                      <div className="flex items-center justify-center py-20">
                        <LoadingSpinner size="lg" />
                      </div>
                    ) : entries.length === 0 ? (
                      <div className="text-center py-20 text-sm text-slate-500">
                        No colleagues match your search.
                      </div>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm">
                          <thead>
                            <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                              <th className="text-left px-5 py-3 font-semibold">Name</th>
                              <th className="text-left px-4 py-3 font-semibold">Work Email</th>
                              <th className="text-left px-4 py-3 font-semibold">Department</th>
                              <th className="text-left px-4 py-3 font-semibold">Designation</th>
                              <th className="text-left px-4 py-3 font-semibold hidden md:table-cell">
                                Reports To
                              </th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                            {entries.map((entry) => (
                              <tr
                                key={entry.id}
                                className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition"
                              >
                                <td className="px-5 py-3">
                                  <div className="flex items-center gap-2.5">
                                    <div className="w-8 h-8 rounded-full bg-brand-100 dark:bg-brand-950/70 text-brand-700 dark:text-brand-300 font-bold text-xs flex items-center justify-center shrink-0">
                                      {initialsOf(entry.name)}
                                    </div>
                                    <span className="font-semibold text-xs text-slate-900 dark:text-white">
                                      {entry.name}
                                    </span>
                                  </div>
                                </td>
                                <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-300">
                                  <a
                                    href={`mailto:${entry.email}`}
                                    className="hover:text-brand-600 transition"
                                  >
                                    {entry.email}
                                  </a>
                                </td>
                                <td className="px-4 py-3 text-xs text-slate-700 dark:text-slate-300">
                                  {entry.department ? entry.department.name : '—'}
                                </td>
                                <td className="px-4 py-3 text-xs">
                                  {entry.designation ? (
                                    <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300 font-medium text-[11px]">
                                      {entry.designation.name}
                                    </span>
                                  ) : (
                                    <span className="text-slate-400">—</span>
                                  )}
                                </td>
                                <td className="px-4 py-3 text-xs text-slate-600 dark:text-slate-400 hidden md:table-cell">
                                  {entry.manager?.name ?? '—'}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>

                  {meta && meta.totalPages > 1 && (
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>
                        Page {meta.page} of {meta.totalPages} · {meta.total} colleagues
                      </span>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => setPage((p) => Math.max(1, p - 1))}
                          disabled={page === 1}
                          className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                        >
                          <ChevronLeft className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPage((p) => Math.min(meta.totalPages, p + 1))}
                          disabled={page === meta.totalPages}
                          className="p-2 rounded-lg border border-slate-300 dark:border-slate-700 disabled:opacity-40 hover:bg-slate-100 dark:hover:bg-slate-800 transition"
                        >
                          <ChevronRight className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
};
