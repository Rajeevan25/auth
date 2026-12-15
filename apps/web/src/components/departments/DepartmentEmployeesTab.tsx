import React, { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { AlertTriangle, ExternalLink, Mail, Phone, Search } from 'lucide-react';
import { getDepartmentWorkload } from '../../lib/departments-api';
import type { OrgMember } from '../../types';

interface DepartmentEmployeesTabProps {
  departmentId: string;
  members: OrgMember[];
  canViewProfile: boolean;
  canViewWorkload?: boolean;
}

export const DepartmentEmployeesTab: React.FC<DepartmentEmployeesTabProps> = ({
  departmentId,
  members,
  canViewProfile,
  canViewWorkload = false,
}) => {
  const [search, setSearch] = useState('');

  const workloadQuery = useQuery({
    queryKey: ['department-workload', departmentId],
    enabled: canViewWorkload,
    queryFn: () => getDepartmentWorkload(departmentId).then((r) => r.data),
  });

  const workloadMap = useMemo(() => {
    const map = new Map<string, NonNullable<typeof workloadQuery.data>['employees'][number]>();
    for (const emp of workloadQuery.data?.employees ?? []) {
      map.set(emp.userId, emp);
    }
    return map;
  }, [workloadQuery.data]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return members;
    return members.filter(
      (m) =>
        m.name.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        (m.designation?.name.toLowerCase().includes(q) ?? false) ||
        (m.profile?.employeeCode?.toLowerCase().includes(q) ?? false),
    );
  }, [members, search]);

  return (
    <div className="space-y-4">
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          type="text"
          className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-brand-500"
          placeholder="Filter department employees…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 py-16 text-center text-sm text-slate-500">
          No employees match your filter.
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {filtered.map((member) => {
            const wl = workloadMap.get(member.id);
            return (
              <div
                key={member.id}
                className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h3 className="text-sm font-bold text-slate-900 dark:text-white">
                        {member.name}
                      </h3>
                      {member.role && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                          {member.role.replace(/_/g, ' ')}
                        </span>
                      )}
                      {member.designation && (
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                          {member.designation.name}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-0.5">
                      <Mail className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{member.email}</span>
                    </div>
                    {member.profile?.phone && (
                      <div className="flex items-center gap-1.5 text-xs text-slate-500 mt-0.5">
                        <Phone className="w-3.5 h-3.5 shrink-0" />
                        <span>{member.profile.phone}</span>
                      </div>
                    )}
                  </div>

                  {canViewProfile && (
                    <Link
                      to={`/users/${member.id}`}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-brand-600 dark:text-brand-400 bg-brand-50 dark:bg-brand-950/40 hover:bg-brand-100 transition shrink-0"
                    >
                      Profile
                      <ExternalLink className="w-3 h-3" />
                    </Link>
                  )}
                </div>

                {wl && (
                  <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between flex-wrap gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full font-semibold ${
                          wl.isOverAllocated
                            ? 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                            : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        }`}
                      >
                        {wl.isOverAllocated && <AlertTriangle className="w-3 h-3" />}
                        {wl.totalAllocationPercent}% Allocated
                      </span>
                      <span className="text-slate-500">
                        {wl.openTaskCount} open task{wl.openTaskCount === 1 ? '' : 's'}
                      </span>
                    </div>
                    {wl.overdueTaskCount > 0 && (
                      <span className="text-red-600 dark:text-red-400 font-semibold">
                        {wl.overdueTaskCount} overdue
                      </span>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
