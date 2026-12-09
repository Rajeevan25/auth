import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { LoginPage } from '../pages/LoginPage';
import { ForgotPasswordPage } from '../pages/ForgotPasswordPage';
import { ResetPasswordPage } from '../pages/ResetPasswordPage';
import { DashboardPage } from '../pages/DashboardPage';
import { ChangePasswordPage } from '../pages/ChangePasswordPage';
import { MyProfilePage } from '../pages/MyProfilePage';
import { UsersPage } from '../pages/UsersPage';
import { UserDetailPage } from '../pages/UserDetailPage';
import { DepartmentsPage } from '../pages/DepartmentsPage';
import { DepartmentDetailPage } from '../pages/DepartmentDetailPage';
import { DesignationsPage } from '../pages/DesignationsPage';
import { ProjectsPage } from '../pages/ProjectsPage';
import { ProjectDetailPage } from '../pages/ProjectDetailPage';
import { TeamsPage } from '../pages/TeamsPage';
import { TeamDetailPage } from '../pages/TeamDetailPage';
import { TasksPage } from '../pages/TasksPage';
import { MyWorkspacePage } from '../pages/MyWorkspacePage';
import { OrgDetailPage } from '../pages/OrgDetailPage';
import { LeavePage } from '../pages/LeavePage';
import { LeaveManagementPage } from '../pages/LeaveManagementPage';
import { TimesheetPage } from '../pages/TimesheetPage';
import { TimesheetManagementPage } from '../pages/TimesheetManagementPage';
import { HrAttendancePage } from '../pages/HrAttendancePage';
import { HrPayrollPage } from '../pages/HrPayrollPage';
import { ManagerPayrollVerificationPage } from '../pages/ManagerPayrollVerificationPage';
import { MyPayrollPage } from '../pages/MyPayrollPage';
import { PerformancePage } from '../pages/PerformancePage';
import { RecruitmentPage } from '../pages/RecruitmentPage';
import { HrOverviewPage } from '../pages/HrOverviewPage';
import { FinanceSettingsPage } from '../pages/FinanceSettingsPage';
import { MyExpensesPage } from '../pages/MyExpensesPage';
import { FinanceBudgetsPage } from '../pages/FinanceBudgetsPage';
import { FinanceExpensesPage } from '../pages/FinanceExpensesPage';
import { FinanceOverviewPage } from '../pages/FinanceOverviewPage';
import { FinanceOperationsPage } from '../pages/FinanceOperationsPage';
import { CareersBoardPage } from '../pages/careers/CareersBoardPage';
import { CareerDetailApplyPage } from '../pages/careers/CareerDetailApplyPage';
import { CandidatePortalPage } from '../pages/careers/CandidatePortalPage';
import { NotFoundPage } from '../pages/NotFoundPage';
import { AdminDashboardPage } from '../pages/admin/AdminDashboardPage';
import { AdminOrgSettingsPage } from '../pages/admin/AdminOrgSettingsPage';
import { AdminUsersAccessPage } from '../pages/admin/AdminUsersAccessPage';
import { AdminAuditLogsPage } from '../pages/admin/AdminAuditLogsPage';
import { AdminConfigPage } from '../pages/admin/AdminConfigPage';
import { AdminSecurityPage } from '../pages/admin/AdminSecurityPage';
import { AdminWorkflowsPage } from '../pages/admin/AdminWorkflowsPage';
import { AdminIntegrationsPage } from '../pages/admin/AdminIntegrationsPage';
import { AdminDataManagementPage } from '../pages/admin/AdminDataManagementPage';
import { AdminMonitoringPage } from '../pages/admin/AdminMonitoringPage';
import { SuperAdminDashboardPage } from '../pages/super-admin/SuperAdminDashboardPage';
import { SuperAdminSettingsPage } from '../pages/super-admin/SuperAdminSettingsPage';
import { SuperAdminOpsPage } from '../pages/super-admin/SuperAdminOpsPage';
import { MyApprovalsPage } from '../pages/MyApprovalsPage';
import { SignDocumentPage } from '../pages/SignDocumentPage';
import { EmploymentHistoryPage } from '../pages/EmploymentHistoryPage';
import { ProbationManagementPage } from '../pages/ProbationManagementPage';
import { PromotionsTransfersPage } from '../pages/PromotionsTransfersPage';
import { OffboardingPage } from '../pages/OffboardingPage';
import { MyResignationPage } from '../pages/MyResignationPage';
import { EmployeeDocumentsPage } from '../pages/EmployeeDocumentsPage';
import { MyDocumentsPage } from '../pages/MyDocumentsPage';
import { OnboardingManagementPage } from '../pages/OnboardingManagementPage';
import { OnboardingCaseDetailPage } from '../pages/OnboardingCaseDetailPage';
import { PreboardingPortalPage } from '../pages/PreboardingPortalPage';
import { MyOnboardingPage } from '../pages/MyOnboardingPage';
import { AssetManagementPage } from '../pages/AssetManagementPage';
import { MyAssetsPage } from '../pages/MyAssetsPage';
import { LoansManagementPage } from '../pages/LoansManagementPage';
import { MyLoansPage } from '../pages/MyLoansPage';
import { ShiftRosteringPage } from '../pages/ShiftRosteringPage';
import { BenefitsAdminPage } from '../pages/BenefitsAdminPage';
import { MyBenefitsPage } from '../pages/MyBenefitsPage';
import { LifecycleReportsPage } from '../pages/LifecycleReportsPage';
import { MyHelpdeskPage } from '../pages/MyHelpdeskPage';
import { HrHelpdeskAdminPage } from '../pages/HrHelpdeskAdminPage';
import { MyPoliciesPage } from '../pages/MyPoliciesPage';
import { PolicyManagementPage } from '../pages/PolicyManagementPage';
import { MyLearningPage } from '../pages/MyLearningPage';
import { MySkillsCareerPage } from '../pages/MySkillsCareerPage';
import { MyReferralsPage } from '../pages/MyReferralsPage';
import { LmsAdminPage } from '../pages/LmsAdminPage';
import { MyTotalRewardsPage } from '../pages/MyTotalRewardsPage';
import { CompensationPlanningPage } from '../pages/CompensationPlanningPage';
import { SuccessionTalentPage } from '../pages/SuccessionTalentPage';
import { GrievanceManagementPage } from '../pages/GrievanceManagementPage';
import { EngagementSurveysPage } from '../pages/EngagementSurveysPage';
import { IntranetFeedPage } from '../pages/IntranetFeedPage';
import { TravelRequestsPage } from '../pages/TravelRequestsPage';
import { ProtectedRoute } from './ProtectedRoute';
import { PublicOnlyRoute } from './PublicOnlyRoute';
import { ROUTE_ROLES } from './routeAccess';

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
      <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.usersDirectory} />}>
        <Route path="/users" element={<UsersPage />} />
        <Route path="/users/:id" element={<UserDetailPage />} />
      </Route>

      {/* ── Super Admin ───────────────────────────────────────────────────── */}
      <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.superAdmin} />}>
        <Route path="/super-admin/dashboard" element={<SuperAdminDashboardPage />} />
        <Route path="/super-admin/feature-flags" element={<SuperAdminSettingsPage section="feature-flags" />} />
        <Route path="/super-admin/providers" element={<SuperAdminSettingsPage section="providers" />} />
        <Route path="/super-admin/maintenance" element={<SuperAdminSettingsPage section="maintenance" />} />
        <Route path="/super-admin/rate-limits" element={<SuperAdminSettingsPage section="rate-limits" />} />
        <Route path="/super-admin/infrastructure" element={<SuperAdminOpsPage section="infrastructure" />} />
        <Route path="/super-admin/deployment" element={<SuperAdminOpsPage section="deployment" />} />
        <Route path="/super-admin/tickets" element={<SuperAdminOpsPage section="tickets" />} />
        <Route path="/super-admin/audit" element={<SuperAdminSettingsPage section="audit" />} />
      </Route>

      {/* ── Admin ─────────────────────────────────────────────────────────── */}
      <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.admin} />}>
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
        <Route path="/admin/audit" element={<AdminAuditLogsPage />} />
      </Route>

      {/* ── Leave Management (Approvers, HR & Admin) ──────────────────────── */}
      <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.leaveAndTimesheetManage} />}>
        <Route path="/leave/manage" element={<LeaveManagementPage />} />
        <Route path="/timesheet/manage" element={<TimesheetManagementPage />} />
      </Route>

      {/* ── HR Routes ─────────────────────────────────────────────────────── */}
      <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.hr} />}>
        <Route path="/hr/dashboard" element={<HrOverviewPage />} />
        <Route path="/hr/employees" element={<Navigate to="/users" replace />} />
        <Route path="/hr/lifecycle/onboarding" element={<OnboardingManagementPage />} />
        <Route path="/hr/lifecycle/onboarding/:id" element={<OnboardingCaseDetailPage />} />
        <Route path="/hr/lifecycle/probation" element={<ProbationManagementPage />} />
        <Route path="/hr/lifecycle/offboarding" element={<OffboardingPage />} />
        <Route path="/hr/lifecycle/changes" element={<PromotionsTransfersPage />} />
        <Route path="/hr/lifecycle/history" element={<EmploymentHistoryPage />} />
        <Route path="/hr/services/documents" element={<EmployeeDocumentsPage />} />
        <Route path="/hr/services/assets" element={<AssetManagementPage />} />
        <Route path="/hr/services/benefits" element={<BenefitsAdminPage />} />
        <Route path="/hr/helpdesk" element={<HrHelpdeskAdminPage />} />
        <Route path="/hr/policies" element={<PolicyManagementPage />} />
        <Route path="/hr/learning" element={<LmsAdminPage />} />
        <Route path="/hr/compensation" element={<CompensationPlanningPage />} />
        <Route path="/hr/succession" element={<SuccessionTalentPage />} />
        <Route path="/hr/grievances" element={<GrievanceManagementPage mode="restricted" />} />
        <Route path="/hr/engagement" element={<EngagementSurveysPage mode="hr" />} />
        <Route path="/hr/attendance" element={<HrAttendancePage />} />
        <Route path="/hr/payroll" element={<HrPayrollPage />} />
        <Route path="/hr/leave" element={<Navigate to="/leave/manage" replace />} />
      </Route>

      <Route element={<ProtectedRoute allowedRoles={[...ROUTE_ROLES.hr, 'MANAGER']} />}>
        <Route path="/hr/workforce/rostering" element={<ShiftRosteringPage />} />
      </Route>

      <Route element={<ProtectedRoute allowedRoles={[...ROUTE_ROLES.hr, 'FINANCE_MANAGER', 'FINANCE_EXECUTIVE']} />}>
        <Route path="/hr/services/loans" element={<LoansManagementPage />} />
        <Route path="/hr/reports" element={<LifecycleReportsPage />} />
      </Route>

      {/* ── Recruiter only ────────────────────────────────────────────────── */}
      <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.recruiter} />}>
        <Route path="/hr/recruitment" element={<Navigate to="/recruitment" replace />} />
        <Route path="/hr/candidates" element={<Navigate to="/recruitment?tab=candidates" replace />} />
      </Route>

      {/* ── Finance Routes ────────────────────────────────────────────────── */}
      <Route element={<ProtectedRoute allowedRoles={ROUTE_ROLES.finance} />}>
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
        <Route path="/employee/timesheet" element={<DashboardPage />} />
      </Route>

      {/* ── Unauthorized ──────────────────────────────────────────────────── */}
      <Route path="/unauthorized" element={<NotFoundPage />} />

      {/* 404 Catch-All */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
};

