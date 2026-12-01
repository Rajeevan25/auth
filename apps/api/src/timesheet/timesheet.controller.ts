import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { TimesheetStatus } from '@prisma/client';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import {
  CalendarQueryDto,
  calendarQuerySchema,
  CreateTimeEntryDto,
  createTimeEntrySchema,
  DecideTimesheetDto,
  decideTimesheetSchema,
  SubmitTimesheetDto,
  submitTimesheetSchema,
  TimesheetHistoryQueryDto,
  timesheetHistoryQuerySchema,
  UpdateTimeEntryDto,
  updateTimeEntrySchema,
  WeekQueryDto,
  weekQuerySchema,
} from './dto/timesheet.dto';
import { TimesheetService } from './timesheet.service';

@Controller('timesheets')
@UseGuards(AuthGuard, RolesGuard)
export class TimesheetController {
  constructor(private readonly timesheetService: TimesheetService) {}

  @Get('me/projects')
  async getMyProjects(@Req() req: AuthenticatedRequest) {
    const data = await this.timesheetService.getMyProjects(req.user!.userId);
    return { success: true, ...data };
  }

  @Get('me/week')
  async getWeek(
    @Req() req: AuthenticatedRequest,
    @Query(new ZodValidationPipe(weekQuerySchema)) query: WeekQueryDto,
  ) {
    const data = await this.timesheetService.getWeekTimesheet(
      req.user!.userId,
      query.weekStart,
    );
    return { success: true, ...data };
  }

  @Post('me/entries')
  async createEntry(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(createTimeEntrySchema)) body: CreateTimeEntryDto,
  ) {
    const data = await this.timesheetService.createEntry(req.user!.userId, body);
    return { success: true, ...data };
  }

  @Patch('me/entries/:id')
  async updateEntry(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateTimeEntrySchema)) body: UpdateTimeEntryDto,
  ) {
    const data = await this.timesheetService.updateEntry(req.user!.userId, id, body);
    return { success: true, ...data };
  }

  @Delete('me/entries/:id')
  async deleteEntry(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const data = await this.timesheetService.deleteEntry(req.user!.userId, id);
    return { success: true, ...data };
  }

  @Get('me/calendar')
  async getCalendar(
    @Req() req: AuthenticatedRequest,
    @Query(new ZodValidationPipe(calendarQuerySchema)) query: CalendarQueryDto,
  ) {
    const data = await this.timesheetService.getCalendar(req.user!.userId, query.month);
    return { success: true, ...data };
  }

  @Get('me/history')
  async getHistory(
    @Req() req: AuthenticatedRequest,
    @Query(new ZodValidationPipe(timesheetHistoryQuerySchema))
    query: TimesheetHistoryQueryDto,
  ) {
    const data = await this.timesheetService.getHistory(
      req.user!.userId,
      query.status as TimesheetStatus | undefined,
      query.year,
      query.limit,
    );
    return { success: true, ...data };
  }

  @Post('me/submit')
  async submitTimesheet(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(submitTimesheetSchema)) body: SubmitTimesheetDto,
  ) {
    const data = await this.timesheetService.submitTimesheet(
      req.user!.userId,
      body.timesheetId,
      body.comment,
    );
    return { success: true, ...data };
  }

  @Get('approvals/pending')
  @Roles('SUPER_ADMIN', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE', 'MANAGER', 'TEAM_LEAD')
  async getPendingApprovals(@Req() req: AuthenticatedRequest) {
    const data = await this.timesheetService.getPendingApprovals(
      req.user!.userId,
      req.user!.role,
    );
    return { success: true, ...data };
  }

  @Post('approvals/:id/decide')
  @Roles('SUPER_ADMIN', 'ADMIN', 'HR_MANAGER', 'HR_EXECUTIVE', 'MANAGER', 'TEAM_LEAD')
  async decideTimesheet(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(decideTimesheetSchema)) body: DecideTimesheetDto,
  ) {
    const data = await this.timesheetService.decideTimesheet(
      req.user!.userId,
      req.user!.role,
      id,
      body.decision,
      body.comment,
    );
    return { success: true, ...data };
  }
}
