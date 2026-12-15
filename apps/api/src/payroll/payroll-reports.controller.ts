import { Controller, Get, Param, ParseUUIDPipe, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { RequirePermissions } from '../auth/permissions.guard';
import { RolesGuard } from '../auth/roles.guard';
import { PayrollReportsService } from './payroll-reports.service';

@Controller('payroll/reports')
@UseGuards(AuthGuard, RolesGuard)
@RequirePermissions('payroll.reports.read')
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
