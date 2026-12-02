import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { PayslipPaymentStatus, UserRole } from '@prisma/client';
import { AuthenticatedRequest, AuthGuard } from '../auth/auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { ReissuePayslipDto, reissuePayslipSchema } from './dto/payroll.dto';
import { PayslipService } from './payslip.service';

const HR_PAYROLL_ROLES = [
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.HR_MANAGER,
  UserRole.HR_EXECUTIVE,
];

@Controller('payroll/payslips')
@UseGuards(AuthGuard, RolesGuard)
export class PayslipController {
  constructor(private readonly payslipService: PayslipService) {}

  // ── Employee My Space Endpoints ────────────────────────────────────────────

  @Get('my/overview')
  async getMyOverview(@Req() req: AuthenticatedRequest) {
    const overview = await this.payslipService.getMyOverview(req.user!.userId);
    return { success: true, overview };
  }

  @Get('my')
  async listMyPayslips(
    @Req() req: AuthenticatedRequest,
    @Query('year') year?: string,
    @Query('month') month?: string,
    @Query('paymentStatus') paymentStatus?: PayslipPaymentStatus,
    @Query('search') search?: string,
    @Query('includeHistory') includeHistory?: string,
  ) {
    const payslips = await this.payslipService.listMyPayslips(req.user!.userId, {
      year: year ? Number(year) : undefined,
      month: month ? Number(month) : undefined,
      paymentStatus,
      search,
      includeHistory: includeHistory === 'true',
    });
    return { success: true, payslips };
  }

  @Get('my/annual/:year')
  async getMyAnnualSummary(
    @Req() req: AuthenticatedRequest,
    @Param('year', ParseIntPipe) year: number,
  ) {
    const summary = await this.payslipService.getMyAnnualSummary(req.user!.userId, year);
    return { success: true, summary };
  }

  @Get('my/:id')
  async getMyPayslipDetail(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const detail = await this.payslipService.getMyPayslipDetail(req.user!.userId, id);
    return { success: true, ...detail };
  }

  // ── HR Payslip Management Endpoints ────────────────────────────────────────

  @Get()
  @Roles(...HR_PAYROLL_ROLES, UserRole.FINANCE_MANAGER, UserRole.FINANCE_EXECUTIVE)
  async listHrPayslips(
    @Query('runId') runId?: string,
    @Query('userId') userId?: string,
  ) {
    const payslips = await this.payslipService.listHrPayslips({ runId, userId });
    return { success: true, payslips };
  }

  @Post('run/:runId/publish')
  @Roles(...HR_PAYROLL_ROLES)
  async publishRunPayslips(@Param('runId', ParseUUIDPipe) runId: string) {
    const result = await this.payslipService.publishRunPayslips(runId);
    return { success: true, message: 'Payslips published to employees', ...result };
  }

  @Post(':id/reissue')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER)
  async reissuePayslip(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(reissuePayslipSchema)) body: ReissuePayslipDto,
  ) {
    const payslip = await this.payslipService.reissuePayslip(id, body);
    return { success: true, message: 'Payslip reissued with new version', payslip };
  }
}
