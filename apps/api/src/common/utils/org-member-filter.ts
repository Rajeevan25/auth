import { Prisma } from '@prisma/client';

export const ORG_MEMBER_SELECT = {
  id: true,
  name: true,
  email: true,
  role: true,
  isActive: true,
  managerId: true,
  department: {
    select: { id: true, code: true, name: true },
  },
  designation: {
    select: { id: true, code: true, name: true },
  },
  manager: {
    select: { id: true, name: true, email: true },
  },
  profile: {
    select: {
      avatarUrl: true,
      employeeCode: true,
      employmentType: true,
      workLocation: true,
      joiningDate: true,
      phone: true,
      personalEmail: true,
      city: true,
      country: true,
      emergencyContactName: true,
      emergencyContactPhone: true,
      emergencyContactRelation: true,
    },
  },
} as const satisfies Prisma.UserSelect;

export interface RawOrgMemberProfile {
  avatarUrl?: string | null;
  employeeCode?: string | null;
  employmentType?: string | null;
  workLocation?: string | null;
  joiningDate?: Date | string | null;
  phone?: string | null;
  personalEmail?: string | null;
  city?: string | null;
  country?: string | null;
  emergencyContactName?: string | null;
  emergencyContactPhone?: string | null;
  emergencyContactRelation?: string | null;
}

export interface RawOrgMember {
  id: string;
  name: string;
  email: string;
  role?: string;
  isActive?: boolean;
  managerId?: string | null;
  department?: { id: string; code: string; name: string } | null;
  designation?: { id: string; code: string; name: string } | null;
  manager?: { id: string; name: string; email: string } | null;
  profile?: RawOrgMemberProfile | null;
}

export interface ViewerContext {
  userId?: string;
  role?: string;
}

const FULL_ACCESS_ROLES = new Set([
  'SUPER_ADMIN',
  'ADMIN',
  'HR_MANAGER',
  'HR_EXECUTIVE',
]);

const MANAGER_ROLES = new Set(['MANAGER', 'TEAM_LEAD']);

const WORK_ONLY_ROLES = new Set([
  'RECRUITER',
  'FINANCE_MANAGER',
  'FINANCE_EXECUTIVE',
]);

function toFullMember(u: RawOrgMember) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    isActive: u.isActive,
    managerId: u.managerId ?? null,
    department: u.department ?? null,
    designation: u.designation ?? null,
    manager: u.manager ?? null,
    profile: u.profile
      ? {
          avatarUrl: u.profile.avatarUrl ?? null,
          employeeCode: u.profile.employeeCode ?? null,
          employmentType: u.profile.employmentType ?? null,
          workLocation: u.profile.workLocation ?? null,
          joiningDate: u.profile.joiningDate ?? null,
          phone: u.profile.phone ?? null,
          personalEmail: u.profile.personalEmail ?? null,
          city: u.profile.city ?? null,
          country: u.profile.country ?? null,
          emergencyContactName: u.profile.emergencyContactName ?? null,
          emergencyContactPhone: u.profile.emergencyContactPhone ?? null,
          emergencyContactRelation: u.profile.emergencyContactRelation ?? null,
        }
      : null,
  };
}

function toWorkMember(u: RawOrgMember) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    isActive: u.isActive,
    department: u.department ?? null,
    designation: u.designation ?? null,
    manager: u.manager ?? null,
    profile: u.profile
      ? {
          avatarUrl: u.profile.avatarUrl ?? null,
          employeeCode: u.profile.employeeCode ?? null,
          employmentType: u.profile.employmentType ?? null,
          workLocation: u.profile.workLocation ?? null,
          joiningDate: u.profile.joiningDate ?? null,
        }
      : null,
  };
}

function toBasicMember(u: RawOrgMember) {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    department: u.department ?? null,
    designation: u.designation ?? null,
    manager: u.manager ?? null,
    profile:
      u.profile?.avatarUrl || u.profile?.phone
        ? {
            avatarUrl: u.profile?.avatarUrl ?? null,
            phone: u.profile?.phone ?? null,
          }
        : null,
  };
}

/**
 * Filters member fields according to the requesting user's role.
 */
export function filterOrgMembersForViewer<T extends RawOrgMember>(
  users: T[],
  viewer?: ViewerContext,
) {
  const role = viewer?.role ?? '';

  if (FULL_ACCESS_ROLES.has(role)) {
    return users.map(toFullMember);
  }

  if (MANAGER_ROLES.has(role)) {
    return users.map((u) => {
      const isDirectReportOrSelf =
        Boolean(viewer?.userId) &&
        (u.managerId === viewer?.userId || u.id === viewer?.userId);
      return isDirectReportOrSelf ? toFullMember(u) : toWorkMember(u);
    });
  }

  if (WORK_ONLY_ROLES.has(role)) {
    return users.map(toWorkMember);
  }

  return users.filter((u) => u.isActive !== false).map(toBasicMember);
}
