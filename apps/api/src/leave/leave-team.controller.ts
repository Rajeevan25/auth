import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { RequirePermissions } from '../auth/permissions.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { listLeaveRequestsQuerySchema } from './dto/leave.dto';
import { LeaveService } from './leave.service';
import { LeaveTeamService } from './leave-team.service';

const teamRequestsQuerySchema = listLeaveRequestsQuerySchema
  .omit({ leaveTypeId: true })
  .extend({ search: z.string().trim().max(100).optional() });

type TeamRequestsQueryDto = z.infer<typeof teamRequestsQuerySchema>;

@Controller('leave/team')
@UseGuards(AuthGuard, RolesGuard)
@RequirePermissions('leave.approve')
export class LeaveTeamController {
  constructor(
    private readonly teamService: LeaveTeamService,
    private readonly leaveService: LeaveService,
  ) {}

  @Get('requests')
  async listRequests(
    @Req() req: AuthenticatedRequest,
    @Query(new ZodValidationPipe(teamRequestsQuerySchema)) query: TeamRequestsQueryDto,
  ) {
    const data = await this.teamService.listTeamRequests(
      req.user!.userId,
      req.user!.role,
      query,
    );
    return { success: true, ...data };
  }

  @Get('calendar')
  async getCalendar(
    @Req() req: AuthenticatedRequest,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const data = await this.teamService.getTeamCalendar(
      req.user!.userId,
      req.user!.role,
      from,
      to,
    );
    return { success: true, ...data };
  }

  @Get('analytics')
  async getAnalytics(@Req() req: AuthenticatedRequest, @Query('year') year?: string) {
    const resolvedYear = await this.leaveService.resolveActiveYear(
      year ? Number(year) : undefined,
    );
    const data = await this.teamService.getTeamAnalytics(
      req.user!.userId,
      req.user!.role,
      resolvedYear,
    );
    return { success: true, ...data };
  }
}
