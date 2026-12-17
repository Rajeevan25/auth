import React, { useMemo, useState } from 'react';
import {
  Building2,
  ChevronDown,
  ChevronRight,
  Edit2,
  GitBranch,
  Users,
} from 'lucide-react';
import type { User } from '../../types';

interface TreeNode {
  user: User;
  children: TreeNode[];
  totalDescendants: number;
  matchesSearch: boolean;
  hasMatchingDescendant: boolean;
}

interface EmployeeHierarchyViewProps {
  users: User[];
  search: string;
  isAdmin: boolean;
  currentUserId?: string;
  onSelectUser: (userId: string) => void;
  onEditOrg: (user: User) => void;
}

function buildForest(users: User[], searchQuery: string): TreeNode[] {
  const q = searchQuery.trim().toLowerCase();
  const byId = new Map<string, User>();
  for (const u of users) byId.set(u.id, u);

  const childrenMap = new Map<string, User[]>();
  const roots: User[] = [];

  for (const u of users) {
    if (u.managerId && byId.has(u.managerId) && u.managerId !== u.id) {
      const list = childrenMap.get(u.managerId) ?? [];
      list.push(u);
      childrenMap.set(u.managerId, list);
    } else {
      roots.push(u);
    }
  }

  const sortUsers = (list: User[]) =>
    list.sort((a, b) => {
      const levelDiff = (b.designation?.level ?? -1) - (a.designation?.level ?? -1);
      if (levelDiff !== 0) return levelDiff;
      return a.name.localeCompare(b.name);
    });

  const visited = new Set<string>();

  const toNode = (u: User): TreeNode => {
    visited.add(u.id);
    const rawChildren = sortUsers([...(childrenMap.get(u.id) ?? [])]);
    const children: TreeNode[] = [];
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
        (u.name.toLowerCase().includes(q) ||
          u.email.toLowerCase().includes(q) ||
          (u.profile?.employeeCode ?? '').toLowerCase().includes(q) ||
          (u.designation?.name ?? '').toLowerCase().includes(q) ||
          (u.department?.name ?? '').toLowerCase().includes(q)),
    );

    return {
      user: u,
      children,
      totalDescendants,
      matchesSearch,
      hasMatchingDescendant,
    };
  };

  const forest = sortUsers([...roots]).map((r) => toNode(r));
  // Safety fallback if any cycle left unvisited nodes
  for (const u of users) {
    if (!visited.has(u.id)) {
      forest.push(toNode(u));
    }
  }
  return forest;
}

const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('');

const HierarchyNodeCard: React.FC<{
  node: TreeNode;
  depth: number;
  collapsedMap: Record<string, boolean>;
  onToggleCollapse: (userId: string) => void;
  hasSearch: boolean;
  isAdmin: boolean;
  showDepartmentBadge: boolean;
  onSelectUser: (userId: string) => void;
  onEditOrg: (user: User) => void;
}> = ({
  node,
  depth,
  collapsedMap,
  onToggleCollapse,
  hasSearch,
  isAdmin,
  showDepartmentBadge,
  onSelectUser,
  onEditOrg,
}) => {
  const { user, children, totalDescendants, matchesSearch, hasMatchingDescendant } = node;
  const hasChildren = children.length > 0;
  // Auto-expand when searching and a descendant matches
  const isCollapsed = hasSearch && hasMatchingDescendant ? false : Boolean(collapsedMap[user.id]);

  // If searching and neither this node nor any descendant matches, dim it
  const dimmed = hasSearch && !matchesSearch && !hasMatchingDescendant;

  return (
    <div className={depth > 0 ? 'relative pl-6 before:content-[""] before:absolute before:left-2.5 before:top-0 before:bottom-0 before:w-px before:bg-slate-200 dark:before:bg-slate-800' : ''}>
      <div
        onClick={() => onSelectUser(user.id)}
        className={`group flex items-center justify-between gap-3 p-3 rounded-xl border transition cursor-pointer ${
          matchesSearch
            ? 'bg-brand-50/70 dark:bg-brand-950/30 border-brand-500 shadow-sm'
            : 'bg-white dark:bg-slate-900 border-slate-200 dark:border-slate-800 hover:border-brand-400 dark:hover:border-brand-600'
        } ${dimmed ? 'opacity-45' : ''}`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          {hasChildren ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onToggleCollapse(user.id);
              }}
              className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 text-slate-500 shrink-0"
              title={isCollapsed ? 'Expand reports' : 'Collapse reports'}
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
            {initialsOf(user.name)}
          </div>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="font-semibold text-xs text-slate-900 dark:text-white truncate">
                {user.name}
              </span>
              {user.profile?.employeeCode && (
                <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                  {user.profile.employeeCode}
                </span>
              )}
              <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-indigo-500/10 text-indigo-600 dark:text-indigo-300">
                {user.role.replace(/_/g, ' ')}
              </span>
              {!user.isActive && (
                <span className="text-[10px] font-semibold px-1.5 py-0.5 rounded bg-rose-500/10 text-rose-600">
                  Inactive
                </span>
              )}
            </div>

            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
              <span>
                {user.designation
                  ? `${user.designation.name}${typeof user.designation.level === 'number' ? ` (L${user.designation.level})` : ''}`
                  : 'No designation'}
              </span>
              {showDepartmentBadge && user.department && (
                <span className="inline-flex items-center gap-1 text-slate-400">
                  • <Building2 className="w-3 h-3" /> {user.department.name}
                </span>
              )}
              {depth === 0 && user.manager && (
                <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-700 dark:text-amber-300">
                  Reports to: {user.manager.name}
                </span>
              )}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          {hasChildren && (
            <span className="hidden sm:inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
              <Users className="w-3 h-3" />
              {children.length} direct
              {totalDescendants > children.length ? ` · ${totalDescendants} total` : ''}
            </span>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onEditOrg(user);
              }}
              className="p-1.5 rounded-lg text-slate-400 hover:text-brand-600 hover:bg-brand-50 dark:hover:bg-brand-950/60 opacity-70 group-hover:opacity-100 transition"
              title="Edit Org Placement"
            >
              <Edit2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {hasChildren && !isCollapsed && (
        <div className="mt-2 space-y-2">
          {children.map((child) => (
            <HierarchyNodeCard
              key={child.user.id}
              node={child}
              depth={depth + 1}
              collapsedMap={collapsedMap}
              onToggleCollapse={onToggleCollapse}
              hasSearch={hasSearch}
              isAdmin={isAdmin}
              showDepartmentBadge={showDepartmentBadge}
              onSelectUser={onSelectUser}
              onEditOrg={onEditOrg}
            />
          ))}
        </div>
      )}
    </div>
  );
};

export const EmployeeHierarchyView: React.FC<EmployeeHierarchyViewProps> = ({
  users,
  search,
  isAdmin,
  currentUserId,
  onSelectUser,
  onEditOrg,
}) => {
  const [groupMode, setGroupMode] = useState<'reporting' | 'department'>('reporting');
  const [collapsedMap, setCollapsedMap] = useState<Record<string, boolean>>({});
  const hasSearch = search.trim().length > 0;
  const onlySelfWithNoReports =
    !hasSearch && users.length === 1 && Boolean(currentUserId) && users[0].id === currentUserId;

  const reportingForest = useMemo(() => buildForest(users, search), [users, search]);

  const departmentGroups = useMemo(() => {
    const groups = new Map<string, { id: string; name: string; code: string; users: User[] }>();
    for (const u of users) {
      const key = u.department?.id ?? '__unassigned__';
      const existing = groups.get(key) ?? {
        id: key,
        name: u.department?.name ?? 'No Department Assigned',
        code: u.department?.code ?? 'UNASSIGNED',
        users: [],
      };
      existing.users.push(u);
      groups.set(key, existing);
    }
    return Array.from(groups.values())
      .sort((a, b) => a.name.localeCompare(b.name))
      .map((g) => ({
        ...g,
        forest: buildForest(g.users, search),
      }));
  }, [users, search]);

  const toggleCollapse = (userId: string) =>
    setCollapsedMap((prev) => ({ ...prev, [userId]: !prev[userId] }));

  const collapseAll = () => {
    const next: Record<string, boolean> = {};
    for (const u of users) next[u.id] = true;
    setCollapsedMap(next);
  };

  if (users.length === 0) {
    return (
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 text-center py-20 text-sm text-slate-500">
        No employees match your filters.
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Hierarchy Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 shadow-sm">
        <div className="flex items-center gap-3">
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
          <span className="text-xs text-slate-500 hidden sm:inline">
            {users.length} employee{users.length === 1 ? '' : 's'}
            {groupMode === 'reporting'
              ? ` · ${reportingForest.length} top-level node${reportingForest.length === 1 ? '' : 's'}`
              : ` · ${departmentGroups.length} department${departmentGroups.length === 1 ? '' : 's'}`}
          </span>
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
            onClick={collapseAll}
            className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-600 dark:text-slate-300"
          >
            Collapse All
          </button>
        </div>
      </div>

      {groupMode === 'reporting' ? (
        <div className="space-y-3">
          {reportingForest.map((node) => (
            <HierarchyNodeCard
              key={node.user.id}
              node={node}
              depth={0}
              collapsedMap={collapsedMap}
              onToggleCollapse={toggleCollapse}
              hasSearch={hasSearch}
              isAdmin={isAdmin}
              showDepartmentBadge={true}
              onSelectUser={onSelectUser}
              onEditOrg={onEditOrg}
            />
          ))}
          {onlySelfWithNoReports && (
            <div className="p-4 rounded-xl bg-slate-100/70 dark:bg-slate-800/40 border border-dashed border-slate-300 dark:border-slate-700 text-center text-xs text-slate-500">
              No direct reports assigned yet. When team members are assigned to report to you, they will appear under your node here.
            </div>
          )}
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
                  <h2 className="text-sm font-bold text-slate-900 dark:text-white">
                    {group.name}
                  </h2>
                  <span className="font-mono text-[10px] px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-500">
                    {group.code}
                  </span>
                </div>
                <span className="text-xs font-semibold text-slate-500">
                  {group.users.length} member{group.users.length === 1 ? '' : 's'}
                </span>
              </div>
              <div className="p-4 space-y-2.5">
                {group.forest.map((node) => (
                  <HierarchyNodeCard
                    key={node.user.id}
                    node={node}
                    depth={0}
                    collapsedMap={collapsedMap}
                    onToggleCollapse={toggleCollapse}
                    hasSearch={hasSearch}
                    isAdmin={isAdmin}
                    showDepartmentBadge={false}
                    onSelectUser={onSelectUser}
                    onEditOrg={onEditOrg}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
