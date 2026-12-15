export const ROLE_REDIRECT: Record<string, string> = {
  SUPER_ADMIN: '/super-admin/dashboard',
  ADMIN: '/admin/dashboard',
  HR_MANAGER: '/hr/dashboard',
  HR_EXECUTIVE: '/users',
  RECRUITER: '/recruitment',
  FINANCE_MANAGER: '/finance/dashboard',
  FINANCE_EXECUTIVE: '/finance/payroll',
  MANAGER: '/manager/team',
  TEAM_LEAD: '/team-lead/tasks',
  EMPLOYEE: '/employee/dashboard',
};

export function getRoleRedirect(role: string, defaultRoute?: string | null): string {
  if (
    defaultRoute &&
    defaultRoute.startsWith('/') &&
    !defaultRoute.startsWith('//')
  ) {
    const pathname = defaultRoute.split('?')[0].split('#')[0];
    if (!NON_REDIRECTABLE_PATHS.has(pathname)) {
      return defaultRoute;
    }
  }
  return ROLE_REDIRECT[role] ?? '/dashboard';
}

export const ROUTE_PERMISSIONS = {
  usersDirectory: ['users.directory.read'],
  leaveManage: ['leave.approve', 'leave.manage'],
  timesheetManage: ['timesheets.approve'],
  hrDashboard: ['hr.overview.read'],
  onboarding: ['onboarding.read', 'onboarding.manage'],
  probation: ['probation.read', 'probation.assess', 'probation.decide'],
  offboarding: ['offboarding.read', 'offboarding.manage'],
  lifecycleChanges: ['promotions.request', 'promotions.approve', 'lifecycle.events.create'],
  lifecycleHistory: ['lifecycle.history.read'],
  documents: ['documents.read', 'documents.verify', 'templates.read'],
  assets: ['assets.read', 'assets.manage'],
  loans: ['loans.read', 'loans.manage', 'loans.disburse'],
  benefits: ['benefits.manage'],
  rostering: ['rostering.manage'],
  hrReports: ['lifecycle.reports.read'],
  attendance: ['attendance.read', 'attendance.manage'],
  payroll: ['payroll.read', 'payroll.manage', 'payroll.approve', 'payroll.pay', 'payroll.config.manage'],
  helpdesk: ['helpdesk.read', 'helpdesk.manage'],
  policies: ['policies.read', 'policies.manage'],
  lms: ['lms.read', 'lms.manage'],
  compensation: ['compensation.read', 'compensation.manage'],
  succession: ['succession.read', 'succession.manage'],
  grievances: ['grievances.read', 'grievances.manage'],
  engagement: ['engagement.read', 'engagement.manage'],
  recruitment: ['recruitment.read', 'recruitment.manage', 'recruitment.admin'],
  finance: ['finance.read', 'finance.manage', 'finance.expenses.approve', 'finance.settings.read', 'payroll.pay'],
} as const;

export const ROUTE_ROLES = {
  usersDirectory: [
    'SUPER_ADMIN',
    'ADMIN',
    'HR_MANAGER',
    'HR_EXECUTIVE',
    'RECRUITER',
    'MANAGER',
    'TEAM_LEAD',
  ],
  superAdmin: ['SUPER_ADMIN'],
  admin: ['SUPER_ADMIN', 'ADMIN'],
  leaveAndTimesheetManage: [
    'SUPER_ADMIN',
    'ADMIN',
    'HR_MANAGER',
    'HR_EXECUTIVE',
    'MANAGER',
    'TEAM_LEAD',
  ],
  hr: ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE', 'RECRUITER'],
  recruiter: ['SUPER_ADMIN', 'ADMIN', 'HR_MANAGER', 'RECRUITER'],
  finance: ['SUPER_ADMIN', 'ADMIN', 'FINANCE_MANAGER', 'FINANCE_EXECUTIVE'],
  manager: ['SUPER_ADMIN', 'ADMIN', 'MANAGER'],
  teamLead: ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'TEAM_LEAD'],
  employee: ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'TEAM_LEAD', 'EMPLOYEE'],
};

/**
 * Maps every known protected route pathname to its allowed roles.
 * `null` means any authenticated user can access the route.
 */
const PROTECTED_ROUTE_ROLES: Record<string, readonly string[] | null> = {
  '/dashboard': null,
  '/change-password': null,
  '/profile': null,
  '/departments': null,
  '/directory': null,
  '/designations': null,
  '/projects': null,
  '/teams': null,
  '/tasks': null,
  '/workspace': null,
  '/employee/leave': null,
  '/employee/timesheet': null,
  '/employee/payslip': null,
  '/employee/expenses': null,
  '/me/approvals': null,
  '/me/documents': null,
  '/me/assets': null,
  '/me/loans': null,
  '/me/benefits': null,
  '/me/helpdesk': null,
  '/me/policies': null,
  '/me/learning': null,
  '/me/skills-career': null,
  '/me/referrals': null,
  '/me/total-rewards': null,
  '/me/grievances': null,
  '/me/engagement': null,
  '/intranet': null,
  '/me/travel': null,
  '/me/onboarding': null,
  '/me/resignation': null,
  '/performance': null,
  '/recruitment': null,

  '/users': ROUTE_ROLES.usersDirectory,
  '/organization/custom-roles': ROUTE_ROLES.admin,
  '/organization/system-roles': ROUTE_ROLES.superAdmin,

  '/super-admin/dashboard': ROUTE_ROLES.superAdmin,
  '/super-admin/users-pulse': ROUTE_ROLES.superAdmin,
  '/super-admin/settings': ROUTE_ROLES.superAdmin,
  '/super-admin/ops': ROUTE_ROLES.superAdmin,
  '/super-admin/roles': ROUTE_ROLES.superAdmin,
  '/super-admin/feature-flags': ROUTE_ROLES.superAdmin,
  '/super-admin/providers': ROUTE_ROLES.superAdmin,
  '/super-admin/maintenance': ROUTE_ROLES.superAdmin,
  '/super-admin/rate-limits': ROUTE_ROLES.superAdmin,
  '/super-admin/infrastructure': ROUTE_ROLES.superAdmin,
  '/super-admin/deployment': ROUTE_ROLES.superAdmin,
  '/super-admin/tickets': ROUTE_ROLES.superAdmin,
  '/super-admin/audit': ROUTE_ROLES.superAdmin,

  '/admin/dashboard': ROUTE_ROLES.admin,
  '/admin/org': ROUTE_ROLES.admin,
  '/admin/access': ROUTE_ROLES.admin,
  '/admin/security': ROUTE_ROLES.admin,
  '/admin/config': ROUTE_ROLES.admin,
  '/admin/data': ROUTE_ROLES.admin,
  '/admin/org/profile': ROUTE_ROLES.admin,
  '/admin/org/branches': ROUTE_ROLES.admin,
  '/admin/org/chart': ROUTE_ROLES.admin,
  '/admin/access/invites': ROUTE_ROLES.admin,
  '/admin/access/groups': ROUTE_ROLES.admin,
  '/admin/access/roles': ROUTE_ROLES.admin,
  '/admin/access/sessions': ROUTE_ROLES.admin,
  '/admin/access/lockouts': ROUTE_ROLES.admin,
  '/admin/config/general': ROUTE_ROLES.admin,
  '/admin/config/working-days': ROUTE_ROLES.admin,
  '/admin/config/notifications': ROUTE_ROLES.admin,
  '/admin/config/sequences': ROUTE_ROLES.admin,
  '/admin/config/custom-fields': ROUTE_ROLES.admin,
  '/admin/security/policies': ROUTE_ROLES.admin,
  '/admin/security/ip-rules': ROUTE_ROLES.admin,
  '/admin/security/events': ROUTE_ROLES.admin,
  '/admin/workflows': ROUTE_ROLES.admin,
  '/admin/workflows/delegation': ROUTE_ROLES.admin,
  '/admin/integrations/api-keys': ROUTE_ROLES.admin,
  '/admin/integrations/webhooks': ROUTE_ROLES.admin,
  '/admin/data/import-export': ROUTE_ROLES.admin,
  '/admin/data/retention': ROUTE_ROLES.admin,
  '/admin/monitoring/logs': ROUTE_ROLES.admin,
  '/admin/monitoring/jobs': ROUTE_ROLES.admin,
  '/admin/audit': ROUTE_ROLES.admin,

  '/leave/manage': ROUTE_ROLES.leaveAndTimesheetManage,
  '/timesheet/manage': ROUTE_ROLES.leaveAndTimesheetManage,

  '/hr/dashboard': ROUTE_ROLES.hr,
  '/hr/employees': ROUTE_ROLES.hr,
  '/hr/lifecycle/onboarding': ROUTE_ROLES.hr,
  '/hr/lifecycle/onboarding/:id': ROUTE_ROLES.hr,
  '/hr/lifecycle/probation': ROUTE_ROLES.hr,
  '/hr/lifecycle/offboarding': ROUTE_ROLES.hr,
  '/hr/lifecycle/changes': ROUTE_ROLES.hr,
  '/hr/lifecycle/history': ROUTE_ROLES.hr,
  '/hr/services/documents': ROUTE_ROLES.hr,
  '/hr/services/assets': ROUTE_ROLES.hr,
  '/hr/services/loans': [...ROUTE_ROLES.hr, 'FINANCE_MANAGER', 'FINANCE_EXECUTIVE'],
  '/hr/services/benefits': ROUTE_ROLES.hr,
  '/hr/workforce/rostering': [...ROUTE_ROLES.hr, 'MANAGER'],
  '/hr/reports': [...ROUTE_ROLES.hr, 'FINANCE_MANAGER', 'FINANCE_EXECUTIVE'],
  '/hr/attendance': ROUTE_ROLES.hr,
  '/hr/payroll': ROUTE_ROLES.hr,
  '/hr/leave': ROUTE_ROLES.hr,
  '/hr/helpdesk': ROUTE_ROLES.hr,
  '/hr/policies': ROUTE_ROLES.hr,
  '/hr/learning': ROUTE_ROLES.hr,
  '/hr/compensation': ROUTE_ROLES.hr,
  '/hr/succession': ROUTE_ROLES.hr,
  '/hr/grievances': ROUTE_ROLES.hr,
  '/hr/engagement': ROUTE_ROLES.hr,

  '/hr/recruitment': ROUTE_ROLES.recruiter,
  '/hr/candidates': ROUTE_ROLES.recruiter,

  '/finance/dashboard': ROUTE_ROLES.finance,
  '/finance/payroll': ROUTE_ROLES.finance,
  '/finance/expenses': ROUTE_ROLES.finance,
  '/finance/operations': ROUTE_ROLES.finance,
  '/finance/company-expenses': ROUTE_ROLES.finance,
  '/finance/vendors': ROUTE_ROLES.finance,
  '/finance/recurring': ROUTE_ROLES.finance,
  '/finance/cards-cash': ROUTE_ROLES.finance,
  '/finance/banking': ROUTE_ROLES.finance,
  '/finance/gl': ROUTE_ROLES.finance,
  '/finance/budgets': ROUTE_ROLES.finance,
  '/finance/settings': ROUTE_ROLES.finance,

  '/manager/team': ROUTE_ROLES.manager,
  '/manager/leave-approvals': ROUTE_ROLES.manager,
  '/manager/payroll-verification': ROUTE_ROLES.manager,
  '/manager/kpi': ROUTE_ROLES.manager,

  '/team-lead/tasks': ROUTE_ROLES.teamLead,

  '/employee/dashboard': ROUTE_ROLES.employee,
  '/employee/profile': ROUTE_ROLES.employee,
};

const NON_REDIRECTABLE_PATHS = new Set([
  '/',
  '/login',
  '/forgot-password',
  '/reset-password',
  '/unauthorized',
  '/change-password',
]);

export function canRoleAccessPath(
  role: string,
  pathname: string,
  permissions?: Record<string, unknown>,
): boolean {
  if (!role) {
    return false;
  }
  if (pathname.startsWith('/users/') || pathname.startsWith('/sign/')) {
    if (pathname.startsWith('/sign/')) return true;
    return (
      ROUTE_ROLES.usersDirectory.includes(role) ||
      Boolean(permissions?.['users.directory.read'])
    );
  }
  if (
    pathname.startsWith('/departments/') ||
    pathname.startsWith('/designations/') ||
    pathname.startsWith('/projects/') ||
    pathname.startsWith('/teams/')
  ) {
    return true;
  }
  if (!(pathname in PROTECTED_ROUTE_ROLES)) {
    return false;
  }
  const allowedRoles = PROTECTED_ROUTE_ROLES[pathname];
  if (allowedRoles === null) {
    return true;
  }
  if (allowedRoles.includes(role)) {
    return true;
  }
  if (permissions && pathname === '/admin/audit') {
    return Boolean(permissions['admin.audit.read']);
  }
  return false;
}

/**
 * Validates a post-login `from` target against safe internal paths and the
 * logged-in user's role, falling back to their role-specific dashboard.
 */
export function resolvePostLoginRedirect(
  from: string | null | undefined,
  role: string,
  defaultRoute?: string | null,
): string {
  const fallback = getRoleRedirect(role, defaultRoute);
  if (!from || !from.startsWith('/') || from.startsWith('//')) {
    return fallback;
  }

  const pathname = from.split('?')[0].split('#')[0];
  if (NON_REDIRECTABLE_PATHS.has(pathname)) {
    return fallback;
  }

  return canRoleAccessPath(role, pathname) ? from : fallback;
}
