import {
  Body,
  Controller,
  Get,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import {
  AttendanceHistoryQueryDto,
  attendanceHistoryQuerySchema,
  ClockActionDto,
  clockActionSchema,
  CreateCorrectionDto,
  createCorrectionSchema,
  StartBreakDto,
  startBreakSchema,
} from './dto/attendance.dto';
import { AttendanceService } from './attendance.service';

@Controller('attendance')
@UseGuards(AuthGuard, RolesGuard)
export class AttendanceController {
  constructor(private readonly attendanceService: AttendanceService) {}

  @Get('me/today')
  async getToday(@Req() req: AuthenticatedRequest) {
    const data = await this.attendanceService.getToday(req.user!.userId);
    return { success: true, ...data };
  }

  @Post('me/clock-in')
  async clockIn(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(clockActionSchema)) body: ClockActionDto,
  ) {
    const data = await this.attendanceService.clockIn(req.user!.userId, body.notes);
    return { success: true, ...data };
  }

  @Post('me/clock-out')
  async clockOut(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(clockActionSchema)) body: ClockActionDto,
  ) {
    const data = await this.attendanceService.clockOut(req.user!.userId, body.notes);
    return { success: true, ...data };
  }

  @Post('me/undo-clock-out')
  async undoClockOut(@Req() req: AuthenticatedRequest) {
    const data = await this.attendanceService.undoClockOut(req.user!.userId);
    return { success: true, ...data };
  }

  @Post('me/break/start')
  async startBreak(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(startBreakSchema)) body: StartBreakDto,
  ) {
    const data = await this.attendanceService.startBreak(req.user!.userId, body.breakType);
    return { success: true, ...data };
  }

  @Post('me/break/end')
  async endBreak(@Req() req: AuthenticatedRequest) {
    const data = await this.attendanceService.endBreak(req.user!.userId);
    return { success: true, ...data };
  }

  @Get('me/history')
  async getHistory(
    @Req() req: AuthenticatedRequest,
    @Query(new ZodValidationPipe(attendanceHistoryQuerySchema))
    query: AttendanceHistoryQueryDto,
  ) {
    const data = await this.attendanceService.getHistory(
      req.user!.userId,
      query.from,
      query.to,
      query.limit,
    );
    return { success: true, ...data };
  }

  @Post('me/corrections')
  async requestCorrection(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(createCorrectionSchema)) body: CreateCorrectionDto,
  ) {
    const data = await this.attendanceService.requestCorrection(req.user!.userId, body);
    return { success: true, ...data };
  }

  @Get('me/corrections')
  async getMyCorrections(@Req() req: AuthenticatedRequest) {
    const data = await this.attendanceService.getMyCorrections(req.user!.userId);
    return { success: true, ...data };
  }
}
