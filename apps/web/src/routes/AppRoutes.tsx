import React, { lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { ProtectedRoute } from './ProtectedRoute';
import { PublicOnlyRoute } from './PublicOnlyRoute';
import { ROUTE_PERMISSIONS, ROUTE_ROLES } from './routeAccess';

function lazyPage<T extends Record<string, React.ComponentType<any>>>(
  loader: () => Promise<T>,
  exportName: keyof T,
) {
  return lazy(() => loader().then((m) => ({ default: m[exportName] })));
}

const LoginPage = lazyPage(() => import('../pages/LoginPage'), 'LoginPage');
const ForgotPasswordPage = lazyPage(() => import('../pages/ForgotPasswordPage'), 'ForgotPasswordPage');
const ResetPasswordPage = lazyPage(() => import('../pages/ResetPasswordPage'), 'ResetPasswordPage');
const DashboardPage = lazyPage(() => import('../pages/DashboardPage'), 'DashboardPage');
const ChangePasswordPage = lazyPage(() => import('../pages/ChangePasswordPage'), 'ChangePasswordPage');
const MyProfilePage = lazyPage(() => import('../pages/MyProfilePage'), 'MyProfilePage');
const UsersPage = lazyPage(() => import('../pages/UsersPage'), 'UsersPage');
const CompanyDirectoryPage = lazyPage(() => import('../pages/CompanyDirectoryPage'), 'CompanyDirectoryPage');
const UserDetailPage = lazyPage(() => import('../pages/UserDetailPage'), 'UserDetailPage');
const DepartmentsPage = lazyPage(() => import('../pages/DepartmentsPage'), 'DepartmentsPage');
const DepartmentDetailPage = lazyPage(() => import('../pages/DepartmentDetailPage'), 'DepartmentDetailPage');
const DesignationsPage = lazyPage(() => import('../pages/DesignationsPage'), 'DesignationsPage');
const ProjectsPage = lazyPage(() => import('../pages/ProjectsPage'), 'ProjectsPage');
const ProjectDetailPage = lazyPage(() => import('../pages/ProjectDetailPage'), 'ProjectDetailPage');
const TeamsPage = lazyPage(() => import('../pages/TeamsPage'), 'TeamsPage');
const TeamDetailPage = lazyPage(() => import('../pages/TeamDetailPage'), 'TeamDetailPage');
const TasksPage = lazyPage(() => import('../pages/TasksPage'), 'TasksPage');
const MyWorkspacePage = lazyPage(() => import('../pages/MyWorkspacePage'), 'MyWorkspacePage');
const OrgDetailPage = lazyPage(() => import('../pages/OrgDetailPage'), 'OrgDetailPage');
const LeavePage = lazyPage(() => import('../pages/LeavePage'), 'LeavePage');
const LeaveManagementPage = lazyPage(() => import('../pages/LeaveManagementPage'), 'LeaveManagementPage');
const TimesheetPage = lazyPage(() => import('../pages/TimesheetPage'), 'TimesheetPage');
const TimesheetManagementPage = lazyPage(() => import('../pages/TimesheetManagementPage'), 'TimesheetManagementPage');
const HrAttendancePage = lazyPage(() => import('../pages/HrAttendancePage'), 'HrAttendancePage');
const HrPayrollPage = lazyPage(() => import('../pages/HrPayrollPage'), 'HrPayrollPage');
const ManagerPayrollVerificationPage = lazyPage(
  () => import('../pages/ManagerPayrollVerificationPage'),
  'ManagerPayrollVerificationPage',
);
const MyPayrollPage = lazyPage(() => import('../pages/MyPayrollPage'), 'MyPayrollPage');
const PerformancePage = lazyPage(() => import('../pages/PerformancePage'), 'PerformancePage');
const RecruitmentPage = lazyPage(() => import('../pages/RecruitmentPage'), 'RecruitmentPage');
const HrOverviewPage = lazyPage(() => import('../pages/HrOverviewPage'), 'HrOverviewPage');
const FinanceSettingsPage = lazyPage(() => import('../pages/FinanceSettingsPage'), 'FinanceSettingsPage');
const MyExpensesPage = lazyPage(() => import('../pages/MyExpensesPage'), 'MyExpensesPage');
const FinanceBudgetsPage = lazyPage(() => import('../pages/FinanceBudgetsPage'), 'FinanceBudgetsPage');
const FinanceExpensesPage = lazyPage(() => import('../pages/FinanceExpensesPage'), 'FinanceExpensesPage');
const FinanceOverviewPage = lazyPage(() => import('../pages/FinanceOverviewPage'), 'FinanceOverviewPage');
const FinanceOperationsPage = lazyPage(() => import('../pages/FinanceOperationsPage'), 'FinanceOperationsPage');
const CareersBoardPage = lazyPage(() => import('../pages/careers/CareersBoardPage'), 'CareersBoardPage');
const CareerDetailApplyPage = lazyPage(
  () => import('../pages/careers/CareerDetailApplyPage'),
  'CareerDetailApplyPage',
);
const CandidatePortalPage = lazyPage(
  () => import('../pages/careers/CandidatePortalPage'),
  'CandidatePortalPage',
);
const NotFoundPage = lazyPage(() => import('../pages/NotFoundPage'), 'NotFoundPage');
const ForbiddenPage = lazyPage(() => import('../pages/ForbiddenPage'), 'ForbiddenPage');
const AdminDashboardPage = lazyPage(() => import('../pages/admin/AdminDashboardPage'), 'AdminDashboardPage');
const AdminOrgSettingsPage = lazyPage(() => import('../pages/admin/AdminOrgSettingsPage'), 'AdminOrgSettingsPage');
const AdminUsersAccessPage = lazyPage(() => import('../pages/admin/AdminUsersAccessPage'), 'AdminUsersAccessPage');
const AdminAuditLogsPage = lazyPage(() => import('../pages/admin/AdminAuditLogsPage'), 'AdminAuditLogsPage');
const AdminConfigPage = lazyPage(() => import('../pages/admin/AdminConfigPage'), 'AdminConfigPage');
const AdminSecurityPage = lazyPage(() => import('../pages/admin/AdminSecurityPage'), 'AdminSecurityPage');
const AdminWorkflowsPage = lazyPage(() => import('../pages/admin/AdminWorkflowsPage'), 'AdminWorkflowsPage');
const AdminIntegrationsPage = lazyPage(() => import('../pages/admin/AdminIntegrationsPage'), 'AdminIntegrationsPage');
const AdminDataManagementPage = lazyPage(
  () => import('../pages/admin/AdminDataManagementPage'),
  'AdminDataManagementPage',
);
const AdminMonitoringPage = lazyPage(() => import('../pages/admin/AdminMonitoringPage'), 'AdminMonitoringPage');
const SuperAdminDashboardPage = lazyPage(
  () => import('../pages/super-admin/SuperAdminDashboardPage'),
  'SuperAdminDashboardPage',
);
const SuperAdminSettingsPage = lazyPage(
  () => import('../pages/super-admin/SuperAdminSettingsPage'),
  'SuperAdminSettingsPage',
);
const SuperAdminOpsPage = lazyPage(() => import('../pages/super-admin/SuperAdminOpsPage'), 'SuperAdminOpsPage');
const SuperAdminRolesPage = lazyPage(() => import('../pages/super-admin/SuperAdminRolesPage'), 'SuperAdminRolesPage');
const OrganizationRolesPage = lazyPage(() => import('../pages/OrganizationRolesPage'), 'OrganizationRolesPage');
const MyApprovalsPage = lazyPage(() => import('../pages/MyApprovalsPage'), 'MyApprovalsPage');
const SignDocumentPage = lazyPage(() => import('../pages/SignDocumentPage'), 'SignDocumentPage');
const EmploymentHistoryPage = lazyPage(() => import('../pages/EmploymentHistoryPage'), 'EmploymentHistoryPage');
const ProbationManagementPage = lazyPage(() => import('../pages/ProbationManagementPage'), 'ProbationManagementPage');
const PromotionsTransfersPage = lazyPage(() => import('../pages/PromotionsTransfersPage'), 'PromotionsTransfersPage');
const OffboardingPage = lazyPage(() => import('../pages/OffboardingPage'), 'OffboardingPage');
const MyResignationPage = lazyPage(() => import('../pages/MyResignationPage'), 'MyResignationPage');
const EmployeeDocumentsPage = lazyPage(() => import('../pages/EmployeeDocumentsPage'), 'EmployeeDocumentsPage');
const MyDocumentsPage = lazyPage(() => import('../pages/MyDocumentsPage'), 'MyDocumentsPage');
const OnboardingManagementPage = lazyPage(
  () => import('../pages/OnboardingManagementPage'),
  'OnboardingManagementPage',
);
const OnboardingCaseDetailPage = lazyPage(
  () => import('../pages/OnboardingCaseDetailPage'),
  'OnboardingCaseDetailPage',
);
const PreboardingPortalPage = lazyPage(() => import('../pages/PreboardingPortalPage'), 'PreboardingPortalPage');
const MyOnboardingPage = lazyPage(() => import('../pages/MyOnboardingPage'), 'MyOnboardingPage');
const AssetManagementPage = lazyPage(() => import('../pages/AssetManagementPage'), 'AssetManagementPage');
const MyAssetsPage = lazyPage(() => import('../pages/MyAssetsPage'), 'MyAssetsPage');
const LoansManagementPage = lazyPage(() => import('../pages/LoansManagementPage'), 'LoansManagementPage');
const MyLoansPage = lazyPage(() => import('../pages/MyLoansPage'), 'MyLoansPage');
const ShiftRosteringPage = lazyPage(() => import('../pages/ShiftRosteringPage'), 'ShiftRosteringPage');
const BenefitsAdminPage = lazyPage(() => import('../pages/BenefitsAdminPage'), 'BenefitsAdminPage');
const MyBenefitsPage = lazyPage(() => import('../pages/MyBenefitsPage'), 'MyBenefitsPage');
const LifecycleReportsPage = lazyPage(() => import('../pages/LifecycleReportsPage'), 'LifecycleReportsPage');
const MyHelpdeskPage = lazyPage(() => import('../pages/MyHelpdeskPage'), 'MyHelpdeskPage');
const HrHelpdeskAdminPage = lazyPage(() => import('../pages/HrHelpdeskAdminPage'), 'HrHelpdeskAdminPage');
const MyPoliciesPage = lazyPage(() => import('../pages/MyPoliciesPage'), 'MyPoliciesPage');
const PolicyManagementPage = lazyPage(() => import('../pages/PolicyManagementPage'), 'PolicyManagementPage');
const MyLearningPage = lazyPage(() => import('../pages/MyLearningPage'), 'MyLearningPage');
const MySkillsCareerPage = lazyPage(() => import('../pages/MySkillsCareerPage'), 'MySkillsCareerPage');
const MyReferralsPage = lazyPage(() => import('../pages/MyReferralsPage'), 'MyReferralsPage');
const LmsAdminPage = lazyPage(() => import('../pages/LmsAdminPage'), 'LmsAdminPage');
const MyTotalRewardsPage = lazyPage(() => import('../pages/MyTotalRewardsPage'), 'MyTotalRewardsPage');
const CompensationPlanningPage = lazyPage(
  () => import('../pages/CompensationPlanningPage'),
  'CompensationPlanningPage',
);
const SuccessionTalentPage = lazyPage(() => import('../pages/SuccessionTalentPage'), 'SuccessionTalentPage');
const GrievanceManagementPage = lazyPage(() => import('../pages/GrievanceManagementPage'), 'GrievanceManagementPage');
const EngagementSurveysPage = lazyPage(() => import('../pages/EngagementSurveysPage'), 'EngagementSurveysPage');
const IntranetFeedPage = lazyPage(() => import('../pages/IntranetFeedPage'), 'IntranetFeedPage');
const TravelRequestsPage = lazyPage(() => import('../pages/TravelRequestsPage'), 'TravelRequestsPage');

export const AppRoutes: React.FC = () => {
  return (
    <Routes>
      {/* Root redirect to dashboard (ProtectedRoute redirects to /login if not authed) */}
      <Route path="/" element={<Navigate to="/dashboard" replace />} />

      {/* Public Career Portal & Passwordless Candidate Portal */}
      <Route path="/careers" element={<CareersBoardPage />} />
      <Route path="/careers/:slug" element={<CareerDetailApplyPage />} />
      <Route path="/candidate/portal" element={<CandidatePortalPage />} />
      <Route path="/preboarding" element={<PreboardingPortalPage />} />

      {/* Public Only Authentication Routes */}
      <Route element={<PublicOnlyRoute />}>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
      </Route>

      {/* ── Protected Routes: any authenticated user ─────────────────────── */}
      <Route element={<ProtectedRoute />}>
        <Route path="/dashboard" element={<DashboardPage />} />
        <Route path="/change-password" element={<ChangePasswordPage />} />
        <Route path="/profile" element={<MyProfilePage />} />
        <Route path="/departments" element={<DepartmentsPage />} />
        <Route path="/directory" element={<CompanyDirectoryPage />} />
        <Route path="/departments/:id" element={<DepartmentDetailPage />} />
        <Route path="/designations" element={<DesignationsPage />} />
        <Route path="/designations/:id" element={<OrgDetailPage type="designation" />} />
        <Route path="/projects" element={<ProjectsPage />} />
        <Route path="/projects/:id" element={<ProjectDetailPage />} />
        <Route path="/teams" element={<TeamsPage />} />
        <Route path="/teams/:id" element={<TeamDetailPage />} />
        <Route path="/tasks" element={<TasksPage />} />
        <Route path="/workspace" element={<MyWorkspacePage />} />
        <Route path="/employee/leave" element={<LeavePage />} />
        <Route path="/employee/timesheet" element={<TimesheetPage />} />
        <Route path="/employee/payslip" element={<MyPayrollPage />} />
        <Route path="/employee/expenses" element={<MyExpensesPage />} />
        <Route path="/me/approvals" element={<MyApprovalsPage />} />
        <Route path="/me/documents" element={<MyDocumentsPage />} />
        <Route path="/me/assets" element={<MyAssetsPage />} />
        <Route path="/me/loans" element={<MyLoansPage />} />
        <Route path="/me/benefits" element={<MyBenefitsPage />} />
        <Route path="/me/helpdesk" element={<MyHelpdeskPage />} />
        <Route path="/me/policies" element={<MyPoliciesPage />} />
        <Route path="/me/learning" element={<MyLearningPage />} />
        <Route path="/me/skills-career" element={<MySkillsCareerPage />} />
        <Route path="/me/referrals" element={<MyReferralsPage />} />
        <Route path="/me/total-rewards" element={<MyTotalRewardsPage />} />
        <Route path="/me/grievances" element={<GrievanceManagementPage mode="employee" />} />
        <Route path="/me/engagement" element={<EngagementSurveysPage mode="employee" />} />
        <Route path="/intranet" element={<IntranetFeedPage />} />
        <Route path="/me/travel" element={<TravelRequestsPage />} />
        <Route path="/me/onboarding" element={<MyOnboardingPage />} />
        <Route path="/me/resignation" element={<MyResignationPage />} />
        <Route path="/sign/:requestId" element={<SignDocumentPage />} />
        <Route path="/performance" element={<PerformancePage />} />
        <Route path="/recruitment" element={<RecruitmentPage />} />
      </Route>

      {/* ── Users / Employee Directory ────────────────────────────────────── */}
      <Route
        element={
          <ProtectedRoute
            allowedRoles={ROUTE_ROLES.usersDirectory}
            requiredPermissions={ROUTE_PERMISSIONS.usersDirectory}
          />
        }
      >
        <Route path="/users" element={<UsersPage />} />
        <Route path="/users/:id" element={<UserDetailPage />} />
      </Route>

      {/* ── Super Admin (Strict SUPER_ADMIN only) ─────────────────────────── */}
      <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.superAdmin} strictRoleOnly />}>
        <Route path="/organization/system-roles" element={<OrganizationRolesPage mode="super-admin" />} />
        <Route path="/super-admin/dashboard" element={<SuperAdminDashboardPage />} />
        <Route path="/super-admin/roles" element={<SuperAdminRolesPage />} />
        <Route path="/super-admin/feature-flags" element={<SuperAdminSettingsPage section="feature-flags" />} />
        <Route path="/super-admin/providers" element={<SuperAdminSettingsPage section="providers" />} />
        <Route path="/super-admin/maintenance" element={<SuperAdminSettingsPage section="maintenance" />} />
        <Route path="/super-admin/rate-limits" element={<SuperAdminSettingsPage section="rate-limits" />} />
        <Route path="/super-admin/infrastructure" element={<SuperAdminOpsPage section="infrastructure" />} />
        <Route path="/super-admin/deployment" element={<SuperAdminOpsPage section="deployment" />} />
        <Route path="/super-admin/tickets" element={<SuperAdminOpsPage section="tickets" />} />
        <Route path="/super-admin/audit" element={<SuperAdminSettingsPage section="audit" />} />
      </Route>

      {/* ── Admin (Strict ADMIN & SUPER_ADMIN; Audit also supports admin.audit.read) ── */}
      <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.admin} strictRoleOnly />}>
        <Route path="/organization/custom-roles" element={<OrganizationRolesPage mode="admin" />} />
        <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
        <Route path="/admin/org/profile" element={<AdminOrgSettingsPage section="profile" />} />
        <Route path="/admin/org/branches" element={<AdminOrgSettingsPage section="branches" />} />
        <Route path="/admin/org/chart" element={<AdminOrgSettingsPage section="chart" />} />
        <Route path="/admin/access/invites" element={<AdminUsersAccessPage section="invites" />} />
        <Route path="/admin/access/groups" element={<AdminUsersAccessPage section="groups" />} />
        <Route path="/admin/access/roles" element={<AdminUsersAccessPage section="roles" />} />
        <Route path="/admin/access/sessions" element={<AdminUsersAccessPage section="sessions" />} />
        <Route path="/admin/access/lockouts" element={<AdminUsersAccessPage section="lockouts" />} />
        <Route path="/admin/config/general" element={<AdminConfigPage section="general" />} />
        <Route path="/admin/config/working-days" element={<AdminConfigPage section="working-days" />} />
        <Route path="/admin/config/notifications" element={<AdminConfigPage section="notifications" />} />
        <Route path="/admin/config/sequences" element={<AdminConfigPage section="sequences" />} />
        <Route path="/admin/config/custom-fields" element={<AdminConfigPage section="custom-fields" />} />
        <Route path="/admin/security/policies" element={<AdminSecurityPage section="policies" />} />
        <Route path="/admin/security/ip-rules" element={<AdminSecurityPage section="ip-rules" />} />
        <Route path="/admin/security/events" element={<AdminSecurityPage section="events" />} />
        <Route path="/admin/workflows" element={<AdminWorkflowsPage section="workflows" />} />
        <Route path="/admin/workflows/delegation" element={<AdminWorkflowsPage section="delegation" />} />
        <Route path="/admin/integrations/api-keys" element={<AdminIntegrationsPage section="api-keys" />} />
        <Route path="/admin/integrations/webhooks" element={<AdminIntegrationsPage section="webhooks" />} />
        <Route path="/admin/data/import-export" element={<AdminDataManagementPage section="import-export" />} />
        <Route path="/admin/data/retention" element={<AdminDataManagementPage section="retention" />} />
        <Route path="/admin/monitoring/logs" element={<AdminMonitoringPage section="logs" />} />
        <Route path="/admin/monitoring/jobs" element={<AdminMonitoringPage section="jobs" />} />
      </Route>
      <Route
        element={
          <ProtectedRoute
            allowedRoles={ROUTE_ROLES.admin}
            requiredPermissions={['admin.audit.read']}
          />
        }
      >
        <Route path="/admin/audit" element={<AdminAuditLogsPage />} />
      </Route>

      {/* ── Leave & Timesheet Management ──────────────────────────────────── */}
      <Route
        element={
          <ProtectedRoute
            allowedRoles={ROUTE_ROLES.leaveAndTimesheetManage}
            requiredPermissions={ROUTE_PERMISSIONS.leaveManage}
          />
        }
      >
        <Route path="/leave/manage" element={<LeaveManagementPage />} />
      </Route>
      <Route
        element={
          <ProtectedRoute
            allowedRoles={ROUTE_ROLES.leaveAndTimesheetManage}
            requiredPermissions={ROUTE_PERMISSIONS.timesheetManage}
          />
        }
      >
        <Route path="/timesheet/manage" element={<TimesheetManagementPage />} />
      </Route>

      {/* ── HR Routes (Role or Custom Role Permission) ────────────────────── */}
      <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.hr} requiredPermissions={ROUTE_PERMISSIONS.hrDashboard} />}>
        <Route path="/hr/dashboard" element={<HrOverviewPage />} />
      </Route>
      <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.hr} requiredPermissions={ROUTE_PERMISSIONS.usersDirectory} />}>
        <Route path="/hr/employees" element={<Navigate to="/users" replace />} />
      </Route>
      <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.hr} requiredPermissions={ROUTE_PERMISSIONS.onboarding} />}>
        <Route path="/hr/lifecycle/onboarding" element={<OnboardingManagementPage />} />
        <Route path="/hr/lifecycle/onboarding/:id" element={<OnboardingCaseDetailPage />} />
      </Route>
      <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.hr} requiredPermissions={ROUTE_PERMISSIONS.probation} />}>
        <Route path="/hr/lifecycle/probation" element={<ProbationManagementPage />} />
      </Route>
      <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.hr} requiredPermissions={ROUTE_PERMISSIONS.offboarding} />}>
        <Route path="/hr/lifecycle/offboarding" element={<OffboardingPage />} />
      </Route>
      <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.hr} requiredPermissions={ROUTE_PERMISSIONS.lifecycleChanges} />}>
        <Route path="/hr/lifecycle/changes" element={<PromotionsTransfersPage />} />
      </Route>
      <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.hr} requiredPermissions={ROUTE_PERMISSIONS.lifecycleHistory} />}>
        <Route path="/hr/lifecycle/history" element={<EmploymentHistoryPage />} />
      </Route>
      <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.hr} requiredPermissions={ROUTE_PERMISSIONS.documents} />}>
        <Route path="/hr/services/documents" element={<EmployeeDocumentsPage />} />
      </Route>
      <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.hr} requiredPermissions={ROUTE_PERMISSIONS.assets} />}>
        <Route path="/hr/services/assets" element={<AssetManagementPage />} />
      </Route>
      <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.hr} requiredPermissions={ROUTE_PERMISSIONS.benefits} />}>
        <Route path="/hr/services/benefits" element={<BenefitsAdminPage />} />
      </Route>
      <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.hr} requiredPermissions={ROUTE_PERMISSIONS.helpdesk} />}>
        <Route path="/hr/helpdesk" element={<HrHelpdeskAdminPage />} />
      </Route>
      <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.hr} requiredPermissions={ROUTE_PERMISSIONS.policies} />}>
        <Route path="/hr/policies" element={<PolicyManagementPage />} />
      </Route>
      <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.hr} requiredPermissions={ROUTE_PERMISSIONS.lms} />}>
        <Route path="/hr/learning" element={<LmsAdminPage />} />
      </Route>
      <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.hr} requiredPermissions={ROUTE_PERMISSIONS.compensation} />}>
        <Route path="/hr/compensation" element={<CompensationPlanningPage />} />
      </Route>
      <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.hr} requiredPermissions={ROUTE_PERMISSIONS.succession} />}>
        <Route path="/hr/succession" element={<SuccessionTalentPage />} />
      </Route>
      <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.hr} requiredPermissions={ROUTE_PERMISSIONS.grievances} />}>
        <Route path="/hr/grievances" element={<GrievanceManagementPage mode="restricted" />} />
      </Route>
      <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.hr} requiredPermissions={ROUTE_PERMISSIONS.engagement} />}>
        <Route path="/hr/engagement" element={<EngagementSurveysPage mode="hr" />} />
      </Route>
      <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.hr} requiredPermissions={ROUTE_PERMISSIONS.attendance} />}>
        <Route path="/hr/attendance" element={<HrAttendancePage />} />
      </Route>
      <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.hr} requiredPermissions={ROUTE_PERMISSIONS.payroll} />}>
        <Route path="/hr/payroll" element={<HrPayrollPage />} />
      </Route>
      <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.hr} requiredPermissions={ROUTE_PERMISSIONS.leaveManage} />}>
        <Route path="/hr/leave" element={<Navigate to="/leave/manage" replace />} />
      </Route>

      <Route
        element={
          <ProtectedRoute
            allowedRoles={[...ROUTE_ROLES.hr, 'MANAGER']}
            requiredPermissions={ROUTE_PERMISSIONS.rostering}
          />
        }
      >
        <Route path="/hr/workforce/rostering" element={<ShiftRosteringPage />} />
      </Route>

      <Route
        element={
          <ProtectedRoute
            allowedRoles={[...ROUTE_ROLES.hr, 'FINANCE_MANAGER', 'FINANCE_EXECUTIVE']}
            requiredPermissions={ROUTE_PERMISSIONS.loans}
          />
        }
      >
        <Route path="/hr/services/loans" element={<LoansManagementPage />} />
      </Route>
      <Route
        element={
          <ProtectedRoute
            allowedRoles={[...ROUTE_ROLES.hr, 'FINANCE_MANAGER', 'FINANCE_EXECUTIVE']}
            requiredPermissions={ROUTE_PERMISSIONS.hrReports}
          />
        }
      >
        <Route path="/hr/reports" element={<LifecycleReportsPage />} />
      </Route>

      {/* ── Recruiter ─────────────────────────────────────────────────────── */}
      <Route
        element={
          <ProtectedRoute
            allowedRoles={ROUTE_ROLES.recruiter}
            requiredPermissions={ROUTE_PERMISSIONS.recruitment}
          />
        }
      >
        <Route path="/hr/recruitment" element={<Navigate to="/recruitment" replace />} />
        <Route path="/hr/candidates" element={<Navigate to="/recruitment?tab=candidates" replace />} />
      </Route>

      {/* ── Finance Routes ────────────────────────────────────────────────── */}
      <Route
        element={
          <ProtectedRoute
            allowedRoles={ROUTE_ROLES.finance}
            requiredPermissions={ROUTE_PERMISSIONS.finance}
          />
        }
      >
        <Route path="/finance/dashboard" element={<FinanceOverviewPage />} />
        <Route path="/finance/payroll" element={<HrPayrollPage defaultTab="payments" />} />
        <Route path="/finance/expenses" element={<FinanceExpensesPage />} />
        <Route path="/finance/operations" element={<FinanceOperationsPage defaultSection="company-expenses" />} />
        <Route path="/finance/company-expenses" element={<FinanceOperationsPage defaultSection="company-expenses" />} />
        <Route path="/finance/vendors" element={<FinanceOperationsPage defaultSection="vendors" />} />
        <Route path="/finance/recurring" element={<FinanceOperationsPage defaultSection="recurring" />} />
        <Route path="/finance/cards-cash" element={<FinanceOperationsPage defaultSection="cards-cash" />} />
        <Route path="/finance/banking" element={<FinanceOperationsPage defaultSection="banking-ar" />} />
        <Route path="/finance/gl" element={<FinanceOperationsPage defaultSection="journals" />} />
        <Route path="/finance/budgets" element={<FinanceBudgetsPage />} />
        <Route path="/finance/settings" element={<FinanceSettingsPage />} />
      </Route>

      {/* ── Manager Routes ────────────────────────────────────────────────── */}
      <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.manager} />}>
        <Route path="/manager/team" element={<TeamsPage />} />
        <Route path="/manager/leave-approvals" element={<Navigate to="/leave/manage" replace />} />
        <Route path="/manager/payroll-verification" element={<ManagerPayrollVerificationPage />} />
        <Route path="/manager/kpi" element={<Navigate to="/performance?tab=kpis" replace />} />
      </Route>

      {/* ── Team Lead Routes ──────────────────────────────────────────────── */}
      <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.teamLead} />}>
        <Route path="/team-lead/tasks" element={<TasksPage />} />
      </Route>

      {/* ── Employee Routes (all designations: SENIOR/JUNIOR/ASSOCIATE/TRAINEE) */}
      <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.employee} />}>
        <Route path="/employee/dashboard" element={<Navigate to="/dashboard" replace />} />
        <Route path="/employee/profile" element={<Navigate to="/profile" replace />} />
      </Route>

      {/* ── Unauthorized (403) ────────────────────────────────────────────── */}
      <Route path="/unauthorized" element={<ForbiddenPage />} />

      {/* 404 Catch-All */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
};
