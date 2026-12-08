import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { ThrottlerModule, ThrottlerGuard } from '@nestjs/throttler';
import { APP_GUARD } from '@nestjs/core';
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
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
