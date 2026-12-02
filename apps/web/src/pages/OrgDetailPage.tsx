import React, { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  Search,
  Mail,
  Phone,
  MapPin,
  Calendar,
  Briefcase,
  Building2,
  Award,
  UserCheck,
  ExternalLink,
  AlertCircle,
  Users,
} from 'lucide-react';
import { getDepartmentById, getDesignationById } from '../lib/hrm-api';
import type { Department, Designation, OrgMember } from '../types';
import { DashboardNavbar } from '../components/layout/DashboardNavbar';
import { Sidebar } from '../components/layout/Sidebar';
import { LoadingSpinner } from '../components/common/LoadingSpinner';
import { useAuth } from '../hooks/useAuth';
import { ROUTE_ROLES } from '../routes/routeAccess';

interface OrgDetailPageProps {
  type: 'department' | 'designation';
}

function getInitials(name: string): string {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('');
}

function formatDate(value?: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString();
}

function formatEmploymentType(type?: string | null): string | null {
  if (!type) return null;
  return type
    .split('_')
    .map((w) => w.charAt(0) + w.slice(1).toLowerCase())
    .join(' ');
}

export const OrgDetailPage: React.FC<OrgDetailPageProps> = ({ type }) => {
  const { id } = useParams<{ id: string }>();
  const { user: me } = useAuth();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [search, setSearch] = useState('');

  const canViewProfile = me ? ROUTE_ROLES.usersDirectory.includes(me.role) : false;

  const { data, isLoading, isError } = useQuery({
    queryKey: [type, id],
    enabled: Boolean(id),
    queryFn: async () => {
      if (type === 'department') {
        const res = await getDepartmentById(id!);
        return res.data.department;
      }
      const res = await getDesignationById(id!);
      return res.data.designation;
    },
  });

  const members: OrgMember[] = useMemo(() => data?.users ?? [], [data]);

  const filteredMembers = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return members;
    return members.filter((m) => {
      return (
        m.name.toLowerCase().includes(q) ||
        m.email.toLowerCase().includes(q) ||
        (m.profile?.employeeCode?.toLowerCase().includes(q) ?? false) ||
        (m.department?.name.toLowerCase().includes(q) ?? false) ||
        (m.designation?.name.toLowerCase().includes(q) ?? false)
      );
    });
  }, [members, search]);

  const dept = type === 'department' ? (data as Department | undefined) : undefined;
  const desig = type === 'designation' ? (data as Designation | undefined) : undefined;
  const backPath = type === 'department' ? '/departments' : '/designations';
  const backLabel = type === 'department' ? 'Back to Departments' : 'Back to Designations';

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      <DashboardNavbar onToggleSidebar={() => setIsSidebarOpen((p) => !p)} />
      <div className="flex flex-1">
        <Sidebar isOpen={isSidebarOpen} onClose={() => setIsSidebarOpen(false)} />
        <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 lg:px-8 pt-6 pb-10 space-y-5">
          {/* Back Link */}
          <div>
            <Link
              to={backPath}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 dark:text-slate-400 hover:text-brand-600 dark:hover:text-brand-400 transition"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              {backLabel}
            </Link>
          </div>

          {isLoading ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm flex items-center justify-center py-24">
              <LoadingSpinner size="lg" />
            </div>
          ) : isError || !data ? (
            <div className="bg-white dark:bg-slate-900 rounded-2xl border border-red-200 dark:border-red-800 p-8 text-center space-y-2">
              <AlertCircle className="w-7 h-7 text-red-500 mx-auto" />
              <h1 className="text-base font-bold text-slate-900 dark:text-white">
                {type === 'department' ? 'Department not found' : 'Designation not found'}
              </h1>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Could not load details for this {type}.
              </p>
            </div>
          ) : (
            <>
              {/* Summary Header Card */}
              <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm p-5 sm:p-6 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <div className="w-9 h-9 rounded-xl bg-brand-50 dark:bg-brand-950/50 text-brand-600 dark:text-brand-400 flex items-center justify-center shrink-0">
                      {type === 'department' ? (
                        <Building2 className="w-5 h-5" />
                      ) : (
                        <Award className="w-5 h-5" />
                      )}
                    </div>
                    <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
                      {data.name}
                    </h1>
                    <span className="font-mono text-xs px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-400">
                      {data.code}
                    </span>
                    <span
                      className={`inline-flex px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                        data.isActive
                          ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                          : 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                      }`}
                    >
                      {data.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>

                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-700 dark:text-slate-300 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 rounded-xl self-start sm:self-auto">
                    <Users className="w-4 h-4 text-slate-400" />
                    {members.length} {members.length === 1 ? 'member' : 'members'}
                  </div>
                </div>

                {data.description && (
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    {data.description}
                  </p>
                )}

                <div className="flex items-center gap-4 flex-wrap text-xs text-slate-600 dark:text-slate-400 pt-1">
                  {dept?.head && (
                    <span>
                      Department Head:{' '}
                      <strong className="text-slate-900 dark:text-slate-200">
                        {dept.head.name}
                      </strong>
                    </span>
                  )}
                  {desig && (
                    <>
                      <span>
                        Level:{' '}
                        <strong className="text-slate-900 dark:text-slate-200">
                          {desig.level}
                        </strong>
                      </span>
                      <span>
                        Leave Quota:{' '}
                        <strong className="text-slate-900 dark:text-slate-200">
                          {desig.leaveQuota} days
                        </strong>
                      </span>
                    </>
                  )}
                </div>
              </div>

              {/* Search */}
              <div className="relative max-w-md">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input
                  type="text"
                  className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm outline-none focus:ring-2 focus:ring-brand-500 placeholder-slate-400"
                  placeholder="Filter members by name, email, code, department, or designation…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>

              {/* Members Grid */}
              {filteredMembers.length === 0 ? (
                <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 shadow-sm text-center py-16 text-sm text-slate-500 dark:text-slate-400">
                  {members.length === 0
                    ? `No employees assigned to this ${type}.`
                    : 'No members match your filter.'}
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {filteredMembers.map((member) => {
                    const joinDate = formatDate(member.profile?.joiningDate);
                    const empType = formatEmploymentType(member.profile?.employmentType);
                    const locationParts = [
                      member.profile?.city,
                      member.profile?.country,
                    ].filter(Boolean);
                    const hasWorkDetails = Boolean(
                      member.profile?.employeeCode ||
                        empType ||
                        member.profile?.workLocation ||
                        joinDate,
                    );
                    const hasPersonalDetails = Boolean(
                      member.profile?.phone ||
                        member.profile?.personalEmail ||
                        locationParts.length > 0 ||
                        member.profile?.emergencyContactName ||
                        member.profile?.emergencyContactPhone,
                    );

                    return (
                      <div
                        key={member.id}
                        className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm space-y-3.5 hover:border-slate-300 dark:hover:border-slate-700 transition"
                      >
                        {/* Top Row */}
                        <div className="flex items-start justify-between gap-3 flex-wrap">
                          <div className="flex items-center gap-3 min-w-0">
                            {member.profile?.avatarUrl ? (
                              <img
                                src={member.profile.avatarUrl}
                                alt={member.name}
                                className="w-10 h-10 rounded-full object-cover border border-slate-200 dark:border-slate-700 shrink-0"
                              />
                            ) : (
                              <div className="w-10 h-10 rounded-full bg-brand-100 dark:bg-brand-950/60 text-brand-700 dark:text-brand-300 flex items-center justify-center text-xs font-bold shrink-0">
                                {getInitials(member.name)}
                              </div>
                            )}

                            <div className="min-w-0">
                              <div className="flex items-center gap-2 flex-wrap">
                                <h2 className="font-semibold text-sm text-slate-900 dark:text-white truncate">
                                  {member.name}
                                </h2>
                                {member.role && (
                                  <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300">
                                    {member.role.replace(/_/g, ' ')}
                                  </span>
                                )}
                                {member.isActive !== undefined && (
                                  <span
                                    className={`text-[10px] font-semibold px-2 py-0.5 rounded-full ${
                                      member.isActive
                                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                                        : 'bg-red-100 text-red-700 dark:bg-red-950/60 dark:text-red-300'
                                    }`}
                                  >
                                    {member.isActive ? 'Active' : 'Inactive'}
                                  </span>
                                )}
                              </div>
                              <div className="flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                                <Mail className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">{member.email}</span>
                              </div>
                            </div>
                          </div>

                          {canViewProfile && (
                            <Link
                              to={`/users/${member.id}`}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-brand-600 dark:text-brand-400 bg-brand-50 dark:bg-brand-950/40 hover:bg-brand-100 dark:hover:bg-brand-950/70 transition shrink-0"
                            >
                              View Profile
                              <ExternalLink className="w-3 h-3" />
                            </Link>
                          )}
                        </div>

                        {/* Basic Directory Details */}
                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs text-slate-600 dark:text-slate-300">
                          {member.department && (
                            <div className="flex items-center gap-1.5">
                              <Building2 className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span className="truncate">{member.department.name}</span>
                            </div>
                          )}
                          {member.designation && (
                            <div className="flex items-center gap-1.5">
                              <Award className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span className="truncate">{member.designation.name}</span>
                            </div>
                          )}
                          {member.manager && (
                            <div className="flex items-center gap-1.5">
                              <UserCheck className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span className="truncate">
                                Reports to {member.manager.name}
                              </span>
                            </div>
                          )}
                        </div>

                        {/* Work Details */}
                        {hasWorkDetails && (
                          <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs text-slate-600 dark:text-slate-300">
                            {member.profile?.employeeCode && (
                              <div>
                                <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
                                  Code
                                </span>
                                <span className="font-mono font-medium">
                                  {member.profile.employeeCode}
                                </span>
                              </div>
                            )}
                            {empType && (
                              <div>
                                <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
                                  Type
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <Briefcase className="w-3 h-3 text-slate-400" />
                                  {empType}
                                </span>
                              </div>
                            )}
                            {member.profile?.workLocation && (
                              <div>
                                <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
                                  Location
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <MapPin className="w-3 h-3 text-slate-400" />
                                  {member.profile.workLocation}
                                </span>
                              </div>
                            )}
                            {joinDate && (
                              <div>
                                <span className="text-[10px] uppercase tracking-wider text-slate-400 block">
                                  Joined
                                </span>
                                <span className="inline-flex items-center gap-1">
                                  <Calendar className="w-3 h-3 text-slate-400" />
                                  {joinDate}
                                </span>
                              </div>
                            )}
                          </div>
                        )}

                        {/* Personal / HR Details */}
                        {hasPersonalDetails && (
                          <div className="pt-2.5 border-t border-slate-100 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600 dark:text-slate-300">
                            {member.profile?.phone && (
                              <div className="flex items-center gap-1.5">
                                <Phone className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                <span>{member.profile.phone}</span>
                              </div>
                            )}
                            {member.profile?.personalEmail && (
                              <div className="flex items-center gap-1.5">
                                <Mail className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                <span className="truncate">
                                  Personal: {member.profile.personalEmail}
                                </span>
                              </div>
                            )}
                            {locationParts.length > 0 && (
                              <div className="flex items-center gap-1.5">
                                <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                <span>{locationParts.join(', ')}</span>
                              </div>
                            )}
                            {(member.profile?.emergencyContactName ||
                              member.profile?.emergencyContactPhone) && (
                              <div className="flex items-center gap-1.5">
                                <AlertCircle className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                                <span className="truncate">
                                  Emergency:{' '}
                                  {[
                                    member.profile.emergencyContactName,
                                    member.profile.emergencyContactRelation
                                      ? `(${member.profile.emergencyContactRelation})`
                                      : null,
                                    member.profile.emergencyContactPhone,
                                  ]
                                    .filter(Boolean)
                                    .join(' ')}
                                </span>
                              </div>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
};
