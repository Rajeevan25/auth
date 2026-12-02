import { Controller, Get, Param, ParseUUIDPipe, Query, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { AuthGuard } from '../auth/auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { PayrollReportsService } from './payroll-reports.service';

const REPORT_ROLES = [
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.HR_MANAGER,
  UserRole.HR_EXECUTIVE,
  UserRole.FINANCE_MANAGER,
  UserRole.FINANCE_EXECUTIVE,
];

@Controller('payroll/reports')
@UseGuards(AuthGuard, RolesGuard)
@Roles(...REPORT_ROLES)
export class PayrollReportsController {
  constructor(private readonly reportsService: PayrollReportsService) {}

  @Get('summary')
  async getSummary(@Query('year') year?: string) {
    const report = await this.reportsService.getSummaryReport(year ? Number(year) : undefined);
    return { success: true, ...report };
  }

  @Get('departments')
  async getDepartmentReport(@Query('runId') runId?: string) {
    const report = await this.reportsService.getDepartmentCostReport(runId);
    return { success: true, ...report };
  }

  @Get('statutory/:runId')
  async getStatutoryReport(@Param('runId', ParseUUIDPipe) runId: string) {
    const report = await this.reportsService.getStatutoryFilingReport(runId);
    return { success: true, ...report };
  }
}
