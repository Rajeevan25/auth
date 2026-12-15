import { PermissionScope, UserRole } from '@prisma/client';
import { WORK_PERMISSION_CATALOGUE } from '../../work-access/work-permissions.catalogue';

export interface PermissionDef {
  key: string;
  module: string;
  description: string;
  superAdminOnly?: boolean;
}

export const CORE_PERMISSION_CATALOGUE: PermissionDef[] = [
  // System (SUPER_ADMIN exclusive)
  { key: 'system.dashboard.read', module: 'system', description: 'View Super Admin system health dashboard', superAdminOnly: true },
  { key: 'system.settings.write', module: 'system', description: 'Manage feature flags, providers, and system settings', superAdminOnly: true },
  { key: 'system.maintenance.write', module: 'system', description: 'Toggle maintenance mode and system announcements', superAdminOnly: true },
  { key: 'system.audit.read', module: 'system', description: 'View system-level audit logs', superAdminOnly: true },

  // Admin Console
  { key: 'admin.dashboard.read', module: 'admin', description: 'View Admin Console dashboard and metrics' },
  { key: 'admin.org.read', module: 'organization', description: 'View company profile, branches, and org chart' },
  { key: 'admin.org.write', module: 'organization', description: 'Edit company profile, branches, and org structure' },
  { key: 'admin.users.read', module: 'users', description: 'View user accounts, groups, invites, and sessions' },
  { key: 'admin.users.write', module: 'users', description: 'Manage user accounts, invites, groups, and lockouts' },
  { key: 'admin.roles.read', module: 'roles', description: 'View roles and permission assignments' },
  { key: 'admin.roles.write', module: 'roles', description: 'Create/edit custom roles and permissions' },
  { key: 'admin.audit.read', module: 'audit', description: 'View company audit logs and activity history' },
  { key: 'admin.config.write', module: 'admin', description: 'Manage company settings, sequences, working days, and custom fields' },
  { key: 'admin.security.write', module: 'admin', description: 'Manage IP rules and view security events' },
  { key: 'admin.workflows.write', module: 'admin', description: 'Manage approval workflows and delegations' },
  { key: 'admin.integrations.write', module: 'admin', description: 'Manage API keys and webhooks' },
  { key: 'admin.data.manage', module: 'admin', description: 'Run data imports and exports' },
  { key: 'admin.monitoring.read', module: 'admin', description: 'View system logs and background jobs' },

  // Users & Organization
  { key: 'users.directory.read', module: 'users', description: 'View employee directory and profiles' },
  { key: 'users.manage', module: 'users', description: 'Create, update, and manage employee user accounts' },
  { key: 'org.departments.manage', module: 'organization', description: 'Create, update, and manage departments' },
  { key: 'org.designations.manage', module: 'organization', description: 'Create, update, and manage designations' },
  { key: 'org.entities.manage', module: 'organization', description: 'Manage legal entities' },

  // HR Overview & Lifecycle
  { key: 'hr.overview.read', module: 'hr', description: 'View HR overview dashboard and headcount metrics' },
  { key: 'lifecycle.history.read', module: 'lifecycle', description: 'View employment history' },
  { key: 'lifecycle.events.create', module: 'lifecycle', description: 'Create lifecycle events' },
  { key: 'lifecycle.events.approve', module: 'lifecycle', description: 'Approve lifecycle events' },
  { key: 'lifecycle.events.correct', module: 'lifecycle', description: 'Apply direct org corrections' },
  { key: 'lifecycle.events.apply', module: 'lifecycle', description: 'Retry or apply lifecycle events' },
  { key: 'lifecycle.reports.read', module: 'lifecycle', description: 'View HR lifecycle reports and analytics' },
  { key: 'probation.read', module: 'lifecycle', description: 'View probation records and reviews' },
  { key: 'probation.assess', module: 'lifecycle', description: 'Submit probation assessments' },
  { key: 'probation.decide', module: 'lifecycle', description: 'Decide probation confirmation or extension' },
  { key: 'promotions.request', module: 'lifecycle', description: 'Submit promotion or transfer requests' },
  { key: 'promotions.approve', module: 'lifecycle', description: 'Approve promotion or transfer requests' },

  // Onboarding & Offboarding
  { key: 'onboarding.read', module: 'onboarding', description: 'View onboarding cases and tasks' },
  { key: 'onboarding.manage', module: 'onboarding', description: 'Manage onboarding cases, templates, and buddies' },
  { key: 'onboarding.activate', module: 'onboarding', description: 'Activate pre-boarding candidates as employees' },
  { key: 'offboarding.read', module: 'offboarding', description: 'View offboarding and exit cases' },
  { key: 'offboarding.manage', module: 'offboarding', description: 'Manage exit cases and notice periods' },
  { key: 'offboarding.clearance.waive', module: 'offboarding', description: 'Waive exit clearance items' },
  { key: 'offboarding.rehire.manage', module: 'offboarding', description: 'Manage confidential rehire eligibility' },
  { key: 'settlement.prepare', module: 'offboarding', description: 'Prepare final settlement components' },
  { key: 'settlement.verify', module: 'offboarding', description: 'Finance verify final settlement' },
  { key: 'settlement.approve', module: 'offboarding', description: 'Approve final settlement' },
  { key: 'settlement.pay', module: 'offboarding', description: 'Record final settlement payment' },

  // Documents & Templates
  { key: 'documents.read', module: 'documents', description: 'View employee documents' },
  { key: 'documents.sensitive.read', module: 'documents', description: 'View restricted identity/bank/payroll documents' },
  { key: 'documents.verify', module: 'documents', description: 'Verify or reject uploaded documents' },
  { key: 'templates.read', module: 'documents', description: 'View document templates' },
  { key: 'templates.manage', module: 'documents', description: 'Create, edit, and publish document templates' },

  // Assets, Loans, Benefits & Rostering
  { key: 'assets.read', module: 'assets', description: 'View company asset register' },
  { key: 'assets.manage', module: 'assets', description: 'Register, assign, inspect, and dispose assets' },
  { key: 'assets.direct_assign', module: 'assets', description: 'Directly assign assets bypassing approval workflow' },
  { key: 'loans.read', module: 'loans', description: 'View employee loans and advances' },
  { key: 'loans.manage', module: 'loans', description: 'Manage loan products and deductions' },
  { key: 'loans.disburse', module: 'loans', description: 'Disburse approved loans and record settlements' },
  { key: 'rostering.manage', module: 'rostering', description: 'Create and publish shift rosters' },
  { key: 'benefits.manage', module: 'benefits', description: 'Manage benefit plans and enrolments' },
  { key: 'benefits.medical.read', module: 'benefits', description: 'View confidential medical claim details' },

  // HR Services & Talent
  { key: 'policies.read', module: 'hr_services', description: 'View policy acknowledgements and compliance status' },
  { key: 'policies.manage', module: 'hr_services', description: 'Create and publish company policies' },
  { key: 'helpdesk.read', module: 'hr_services', description: 'View HR helpdesk tickets and SLA metrics' },
  { key: 'helpdesk.manage', module: 'hr_services', description: 'Manage HR helpdesk categories and assignments' },
  { key: 'lms.read', module: 'learning', description: 'View LMS courses and enrolments' },
  { key: 'lms.manage', module: 'learning', description: 'Create and manage LMS courses and training' },
  { key: 'skills.read', module: 'talent', description: 'View skills inventory and career paths' },
  { key: 'skills.manage', module: 'talent', description: 'Manage competency frameworks and career paths' },
  { key: 'compensation.read', module: 'compensation', description: 'View compensation cycles and reviews' },
  { key: 'compensation.manage', module: 'compensation', description: 'Manage compensation cycles and salary adjustments' },
  { key: 'succession.read', module: 'talent', description: 'View succession plans and key roles' },
  { key: 'succession.manage', module: 'talent', description: 'Manage succession plans and talent pools' },
  { key: 'grievances.read', module: 'grievances', description: 'View employee grievance cases' },
  { key: 'grievances.manage', module: 'grievances', description: 'Investigate and resolve grievance cases' },
  { key: 'engagement.read', module: 'engagement', description: 'View engagement survey results and eNPS' },
  { key: 'engagement.manage', module: 'engagement', description: 'Create and publish engagement surveys' },
  { key: 'referrals.manage', module: 'recruitment', description: 'Review and reward employee referrals' },
  { key: 'travel.approve', module: 'travel', description: 'Review and approve employee travel requests' },

  // Leave, Attendance & Timesheets
  { key: 'leave.approve', module: 'leave', description: 'View and decide team/employee leave requests' },
  { key: 'leave.manage', module: 'leave', description: 'Manage team leave balances and encashments' },
  { key: 'leave.admin', module: 'leave', description: 'Configure leave types, policies, and holidays' },
  { key: 'attendance.read', module: 'attendance', description: 'View company-wide attendance records' },
  { key: 'attendance.manage', module: 'attendance', description: 'Edit attendance records, shifts, and policies' },
  { key: 'timesheets.approve', module: 'timesheets', description: 'View and approve submitted timesheets' },

  // Payroll
  { key: 'payroll.read', module: 'payroll', description: 'View payroll runs and payslips' },
  { key: 'payroll.manage', module: 'payroll', description: 'Create, calculate, and adjust payroll runs' },
  { key: 'payroll.approve', module: 'payroll', description: 'Approve or reject payroll runs' },
  { key: 'payroll.pay', module: 'payroll', description: 'Process payroll bank payments and mark paid' },
  { key: 'payroll.config.manage', module: 'payroll', description: 'Configure payroll components and statutory rules' },
  { key: 'payroll.reports.read', module: 'payroll', description: 'View payroll statutory and summary reports' },
  { key: 'payroll.salaries.read', module: 'payroll', description: 'View employee salary structures' },
  { key: 'payroll.salaries.manage', module: 'payroll', description: 'Create and approve employee salary structures' },

  // Finance
  { key: 'finance.read', module: 'finance', description: 'View finance overview, budgets, and operations' },
  { key: 'finance.manage', module: 'finance', description: 'Manage vendors, invoices, GL journals, and payments' },
  { key: 'finance.expenses.approve', module: 'finance', description: 'Review and reimburse employee expense claims' },
  { key: 'finance.settings.read', module: 'finance', description: 'View finance settings and chart of accounts' },
  { key: 'finance.settings.manage', module: 'finance', description: 'Modify finance settings and fiscal periods' },

  // Recruitment
  { key: 'recruitment.read', module: 'recruitment', description: 'View vacancies, requisitions, and candidates' },
  { key: 'recruitment.manage', module: 'recruitment', description: 'Manage job postings, candidates, and interviews' },
  { key: 'recruitment.admin', module: 'recruitment', description: 'Manage recruitment approval config and offers' },
  { key: 'recruitment.analytics.read', module: 'recruitment', description: 'View recruitment pipeline analytics' },
];

export const PERMISSION_CATALOGUE: PermissionDef[] = [
  ...CORE_PERMISSION_CATALOGUE,
  ...WORK_PERMISSION_CATALOGUE.map((w) => ({
    key: w.key,
    module: w.module.toLowerCase(),
    description: w.description,
  })),
];

export const SUPER_ADMIN_ONLY_PERMISSION_KEYS = new Set(
  PERMISSION_CATALOGUE.filter((p) => p.superAdminOnly).map((p) => p.key),
);

const ALL_NON_SYSTEM_KEYS = PERMISSION_CATALOGUE.filter((p) => !p.superAdminOnly).map(
  (p) => p.key,
);

const HR_EXEC_KEYS = [
  'admin.org.read',
  'admin.users.read',
  'users.directory.read',
  'hr.overview.read',
  'lifecycle.history.read',
  'lifecycle.events.create',
  'lifecycle.reports.read',
  'probation.read',
  'probation.assess',
  'promotions.request',
  'offboarding.read',
  'offboarding.manage',
  'onboarding.read',
  'onboarding.manage',
  'documents.read',
  'templates.read',
  'assets.read',
  'assets.manage',
  'assets.direct_assign',
  'loans.read',
  'rostering.manage',
  'benefits.manage',
  'policies.read',
  'helpdesk.read',
  'lms.read',
  'skills.read',
  'grievances.read',
  'engagement.read',
  'engagement.manage',
  'leave.approve',
  'leave.manage',
  'attendance.read',
  'timesheets.approve',
  'payroll.read',
  'payroll.manage',
  'payroll.reports.read',
  'payroll.salaries.read',
  'payroll.salaries.manage',
  'recruitment.read',
  'recruitment.manage',
];

const HR_MANAGER_KEYS = [
  ...HR_EXEC_KEYS,
  'users.manage',
  'org.departments.manage',
  'org.designations.manage',
  'org.entities.manage',
  'lifecycle.events.approve',
  'lifecycle.events.correct',
  'lifecycle.events.apply',
  'probation.decide',
  'promotions.approve',
  'offboarding.clearance.waive',
  'offboarding.rehire.manage',
  'settlement.prepare',
  'settlement.approve',
  'onboarding.activate',
  'documents.sensitive.read',
  'documents.verify',
  'templates.manage',
  'loans.manage',
  'benefits.medical.read',
  'policies.manage',
  'helpdesk.manage',
  'lms.manage',
  'skills.manage',
  'compensation.read',
  'compensation.manage',
  'succession.read',
  'succession.manage',
  'grievances.manage',
  'referrals.manage',
  'travel.approve',
  'leave.admin',
  'attendance.manage',
  'payroll.approve',
  'payroll.config.manage',
  'recruitment.admin',
  'recruitment.analytics.read',
  'department.view',
  'department.manage',
  'department.members.view',
  'department.members.manage',
  'department.leadership.manage',
];

const FINANCE_EXEC_KEYS = [
  'admin.org.read',
  'loans.read',
  'loans.disburse',
  'settlement.verify',
  'payroll.read',
  'payroll.pay',
  'payroll.reports.read',
  'finance.read',
  'finance.manage',
  'finance.expenses.approve',
  'finance.settings.read',
];

const FINANCE_MANAGER_KEYS = [
  ...FINANCE_EXEC_KEYS,
  'lifecycle.reports.read',
  'loans.manage',
  'settlement.approve',
  'settlement.pay',
  'compensation.read',
  'compensation.manage',
  'travel.approve',
  'payroll.approve',
  'payroll.config.manage',
  'payroll.salaries.read',
  'finance.settings.manage',
];

const RECRUITER_KEYS = [
  'admin.org.read',
  'users.directory.read',
  'onboarding.read',
  'referrals.manage',
  'recruitment.read',
  'recruitment.manage',
  'recruitment.analytics.read',
];

const MANAGER_KEYS = [
  'admin.org.read',
  'users.directory.read',
  'probation.read',
  'probation.assess',
  'promotions.request',
  'onboarding.read',
  'rostering.manage',
  'skills.read',
  'compensation.read',
  'succession.read',
  'travel.approve',
  'leave.approve',
  'leave.manage',
  'timesheets.approve',
  'payroll.read',
  'department.view',
  'department.members.view',
  'project.view',
  'project.create',
  'project.update',
  'team.view',
  'task.view',
  'task.create',
  'task.assign',
  'task.update',
  'task.approve',
  'task.request_changes',
];

const TEAM_LEAD_KEYS = [
  'admin.org.read',
  'users.directory.read',
  'leave.approve',
  'timesheets.approve',
  'project.view',
  'team.view',
  'task.view',
  'task.create',
  'task.assign',
  'task.update',
  'task.approve',
  'task.request_changes',
];

const EMPLOYEE_KEYS = [
  'task.view',
  'task.create_subtask',
  'task.update_subtask',
  'task.submit_review',
];

export const SYSTEM_ROLE_SEED: Array<{
  code: UserRole;
  name: string;
  description: string;
  level: number;
  permissionKeys: string[];
  defaultScope?: PermissionScope;
}> = [
  {
    code: UserRole.SUPER_ADMIN,
    name: 'Super Admin',
    description: 'Full system owner control including infrastructure, feature flags, and system roles',
    level: 100,
    permissionKeys: PERMISSION_CATALOGUE.map((p) => p.key),
    defaultScope: PermissionScope.ALL,
  },
  {
    code: UserRole.ADMIN,
    name: 'Company Admin',
    description: 'Company-level administration, user management, custom roles, and org settings',
    level: 90,
    permissionKeys: ALL_NON_SYSTEM_KEYS,
    defaultScope: PermissionScope.ALL,
  },
  {
    code: UserRole.HR_MANAGER,
    name: 'HR Manager',
    description: 'Manage employees, departments, designations, and HR operations',
    level: 80,
    permissionKeys: HR_MANAGER_KEYS,
    defaultScope: PermissionScope.ALL,
  },
  {
    code: UserRole.HR_EXECUTIVE,
    name: 'HR Executive',
    description: 'HR operations and employee onboarding',
    level: 70,
    permissionKeys: HR_EXEC_KEYS,
    defaultScope: PermissionScope.ALL,
  },
  {
    code: UserRole.FINANCE_MANAGER,
    name: 'Finance Manager',
    description: 'Payroll and financial approvals',
    level: 80,
    permissionKeys: FINANCE_MANAGER_KEYS,
    defaultScope: PermissionScope.ALL,
  },
  {
    code: UserRole.FINANCE_EXECUTIVE,
    name: 'Finance Executive',
    description: 'Payroll processing and finance operations',
    level: 65,
    permissionKeys: FINANCE_EXEC_KEYS,
    defaultScope: PermissionScope.ALL,
  },
  {
    code: UserRole.RECRUITER,
    name: 'Recruiter',
    description: 'Talent acquisition and hiring pipeline',
    level: 60,
    permissionKeys: RECRUITER_KEYS,
    defaultScope: PermissionScope.ALL,
  },
  {
    code: UserRole.MANAGER,
    name: 'Manager',
    description: 'Department/team management and approvals',
    level: 60,
    permissionKeys: MANAGER_KEYS,
    defaultScope: PermissionScope.DEPARTMENT,
  },
  {
    code: UserRole.TEAM_LEAD,
    name: 'Team Lead',
    description: 'Lead small teams and direct reports',
    level: 50,
    permissionKeys: TEAM_LEAD_KEYS,
    defaultScope: PermissionScope.TEAM,
  },
  {
    code: UserRole.EMPLOYEE,
    name: 'Employee',
    description: 'Standard employee access',
    level: 10,
    permissionKeys: EMPLOYEE_KEYS,
    defaultScope: PermissionScope.OWN,
  },
];
