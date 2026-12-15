import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD, APP_PIPE } from '@nestjs/core';
import { PermissionsGuard } from './auth/permissions.guard';
import { IpRuleGuard } from './common/guards/ip-rule.guard';
import { MaintenanceGuard } from './common/guards/maintenance.guard';
import { DynamicRateLimitGuard } from './common/guards/dynamic-rate-limit.guard';
import { FeatureFlagGuard } from './common/guards/feature-flag.guard';
import { GlobalZodValidationPipe } from './common/pipes/zod-validation.pipe';
import { PrismaModule } from './prisma/prisma.module';
import { MailModule } from './mail/mail.module';
import { HealthModule } from './health/health.module';
import { AuthModule } from './auth/auth.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { DepartmentsModule } from './departments/departments.module';
import { DesignationsModule } from './designations/designations.module';
import { RolesModule } from './roles/roles.module';
import { UsersModule } from './users/users.module';
import { LeaveModule } from './leave/leave.module';
import { AttendanceModule } from './attendance/attendance.module';
import { TimesheetModule } from './timesheet/timesheet.module';
import { PayrollModule } from './payroll/payroll.module';
import { WorkAccessModule } from './work-access/work-access.module';
import { ProjectsModule } from './projects/projects.module';
import { TeamsModule } from './teams/teams.module';
import { TasksModule } from './tasks/tasks.module';
import { WorkspaceModule } from './workspace/workspace.module';
import { PerformanceModule } from './performance/performance.module';
import { RecruitmentModule } from './recruitment/recruitment.module';
import { HrOverviewModule } from './hr-overview/hr-overview.module';
import { FinanceSettingsModule } from './finance-settings/finance-settings.module';
import { FinanceModule } from './finance/finance.module';
import { ExpensesModule } from './expenses/expenses.module';
import { AuditModule } from './audit/audit.module';
import { AdminConsoleModule } from './admin-console/admin-console.module';
import { SuperAdminModule } from './super-admin/super-admin.module';
import { PlatformModule } from './platform/platform.module';
import { LifecycleModule } from './lifecycle/lifecycle.module';
import { OffboardingModule } from './offboarding/offboarding.module';
import { DocumentsModule } from './documents/documents.module';
import { OnboardingModule } from './onboarding/onboarding.module';
import { AssetsModule } from './assets/assets.module';
import { LoansModule } from './loans/loans.module';
import { RosteringModule } from './rostering/rostering.module';
import { BenefitsModule } from './benefits/benefits.module';
import { HrHelpdeskModule } from './hr-helpdesk/hr-helpdesk.module';
import { PoliciesModule } from './policies/policies.module';
import { SkillsCareerModule } from './skills-career/skills-career.module';
import { LmsModule } from './lms/lms.module';
import { ReferralsModule } from './referrals/referrals.module';
import { CompensationModule } from './compensation/compensation.module';
import { SuccessionModule } from './succession/succession.module';
import { GrievanceModule } from './grievance/grievance.module';
import { EngagementModule } from './engagement/engagement.module';
import { IntranetModule } from './intranet/intranet.module';
import { TravelModule } from './travel/travel.module';

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 100,
      },
    ]),
    PrismaModule,
    PlatformModule,
    LifecycleModule,
    OffboardingModule,
    DocumentsModule,
    OnboardingModule,
    AssetsModule,
    LoansModule,
    RosteringModule,
    BenefitsModule,
    HrHelpdeskModule,
    PoliciesModule,
    SkillsCareerModule,
    LmsModule,
    ReferralsModule,
    CompensationModule,
    SuccessionModule,
    GrievanceModule,
    EngagementModule,
    IntranetModule,
    TravelModule,
    WorkAccessModule,
    MailModule,
    HealthModule,
    AuthModule,
    DashboardModule,
    DepartmentsModule,
    DesignationsModule,
    RolesModule,
    UsersModule,
    LeaveModule,
    AttendanceModule,
    TimesheetModule,
    PayrollModule,
    ProjectsModule,
    TeamsModule,
    TasksModule,
    WorkspaceModule,
    PerformanceModule,
    RecruitmentModule,
    HrOverviewModule,
    FinanceSettingsModule,
    FinanceModule,
    ExpensesModule,
    AuditModule,
    AdminConsoleModule,
    SuperAdminModule,
  ],
  providers: [
    {
      provide: APP_PIPE,
      useClass: GlobalZodValidationPipe,
    },
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
    {
      provide: APP_GUARD,
      useClass: IpRuleGuard,
    },
    {
      provide: APP_GUARD,
      useClass: MaintenanceGuard,
    },
    {
      provide: APP_GUARD,
      useClass: DynamicRateLimitGuard,
    },
    {
      provide: APP_GUARD,
      useClass: FeatureFlagGuard,
    },
    {
      provide: APP_GUARD,
      useClass: PermissionsGuard,
    },
  ],
})
export class AppModule {}
