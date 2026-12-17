import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { RequirePermissions } from '../auth/permissions.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import {
  ApproveMissedClockOutDto,
  approveMissedClockOutSchema,
  DecideCorrectionDto,
  decideCorrectionSchema,
  DecideOvertimeDto,
  decideOvertimeSchema,
  HrDailyQueryDto,
  hrDailyQuerySchema,
  HrMonthlyQueryDto,
  hrMonthlyQuerySchema,
  HrReportsQueryDto,
  hrReportsQuerySchema,
  UpdateUserAttendanceConfigDto,
  updateUserAttendanceConfigSchema,
  UpsertShiftDto,
  upsertShiftSchema,
} from './dto/attendance.dto';
import { HrAttendanceService } from './hr-attendance.service';

@Controller('hr/attendance')
@UseGuards(AuthGuard, RolesGuard)
@RequirePermissions('attendance.read')
export class HrAttendanceController {
  constructor(private readonly hrAttendanceService: HrAttendanceService) {}

  @Get('overview')
  async getOverview(@Query('date') date?: string) {
    const data = await this.hrAttendanceService.getOverview(date);
    return { success: true, ...data };
  }

  @Get('daily')
  async getDaily(
    @Query(new ZodValidationPipe(hrDailyQuerySchema)) query: HrDailyQueryDto,
  ) {
    const data = await this.hrAttendanceService.getDaily(
      query.date,
      query.departmentId,
      query.status,
      query.search,
    );
    return { success: true, ...data };
  }

  @Get('monthly')
  async getMonthly(
    @Query(new ZodValidationPipe(hrMonthlyQuerySchema)) query: HrMonthlyQueryDto,
  ) {
    const data = await this.hrAttendanceService.getMonthlyMatrix(
      query.month,
      query.departmentId,
    );
    return { success: true, ...data };
  }

  @Get('exceptions')
  async getExceptions() {
    const data = await this.hrAttendanceService.getExceptions();
    return { success: true, ...data };
  }

  @Post('corrections/:id/decide')
  async decideCorrection(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(decideCorrectionSchema)) body: DecideCorrectionDto,
  ) {
    const data = await this.hrAttendanceService.decideCorrection(
      req.user!.userId,
      id,
      body.decision,
      body.comment,
    );
    return { success: true, ...data };
  }

  @Post('overtime/:id/decide')
  async decideOvertime(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(decideOvertimeSchema)) body: DecideOvertimeDto,
  ) {
    const data = await this.hrAttendanceService.decideOvertime(
      id,
      body.decision,
      body.approvedMinutes,
    );
    return { success: true, ...data };
  }

  @Post('missed-clock-out/:id/approve')
  @RequirePermissions('attendance.manage')
  async approveMissedClockOut(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(approveMissedClockOutSchema)) body: ApproveMissedClockOutDto,
  ) {
    const data = await this.hrAttendanceService.approveMissedClockOut(
      req.user!.userId,
      id,
      body,
    );
    return { success: true, ...data };
  }

  @Get('shifts')
  async getShifts() {
    const data = await this.hrAttendanceService.getShiftsAndPolicies();
    return { success: true, ...data };
  }

  @Post('shifts')
  @RequirePermissions('attendance.manage')
  async createShift(
    @Body(new ZodValidationPipe(upsertShiftSchema)) body: UpsertShiftDto,
  ) {
    const data = await this.hrAttendanceService.createShift(body);
    return { success: true, ...data };
  }

  @Patch('shifts/:id')
  @RequirePermissions('attendance.manage')
  async updateShift(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(upsertShiftSchema.partial())) body: Partial<UpsertShiftDto>,
  ) {
    const data = await this.hrAttendanceService.updateShift(id, body);
    return { success: true, ...data };
  }

  @Patch('users/:userId/config')
  @RequirePermissions('attendance.manage')
  async updateUserConfig(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body(new ZodValidationPipe(updateUserAttendanceConfigSchema))
    body: UpdateUserAttendanceConfigDto,
  ) {
    const data = await this.hrAttendanceService.updateUserConfig(userId, body);
    return { success: true, ...data };
  }

  @Get('reports')
  async getReports(
    @Query(new ZodValidationPipe(hrReportsQuerySchema)) query: HrReportsQueryDto,
  ) {
    const data = await this.hrAttendanceService.getReports(
      query.from,
      query.to,
      query.departmentId,
    );
    return { success: true, ...data };
  }
}
