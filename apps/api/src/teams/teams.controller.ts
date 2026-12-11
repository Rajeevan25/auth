import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { WorkUserContext } from '../work-access/work-access.types';
import {
  AddTeamMemberDto,
  addTeamMemberSchema,
  AssignTeamHeadDto,
  assignTeamHeadSchema,
  AssignTeamLeadershipDto,
  assignTeamLeadershipSchema,
  CreateTeamDto,
  CreateTeamProgressReportDto,
  createTeamProgressReportSchema,
  createTeamSchema,
  ListTeamsQueryDto,
  listTeamsQuerySchema,
  TeamTimesheetsQueryDto,
  teamTimesheetsQuerySchema,
  UpdateTeamDto,
  UpdateTeamMemberDto,
  updateTeamMemberSchema,
  updateTeamSchema,
  UpsertTeamBoardColumnsDto,
  upsertTeamBoardColumnsSchema,
} from './dto/team.dto';
import { TeamsService } from './teams.service';

function toActor(req: AuthenticatedRequest): WorkUserContext {
  return {
    userId: req.user!.userId,
    role: req.user!.role as UserRole,
  };
}

@Controller('teams')
@UseGuards(AuthGuard, RolesGuard)
export class TeamsController {
  constructor(private readonly teamsService: TeamsService) {}

  @Get()
  async list(
    @Query(new ZodValidationPipe(listTeamsQuerySchema)) query: ListTeamsQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const teams = await this.teamsService.listTeams(query, toActor(req));
    return { success: true, teams };
  }

  @Post()
  async create(
    @Body(new ZodValidationPipe(createTeamSchema)) body: CreateTeamDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const team = await this.teamsService.createTeam(body, toActor(req));
    return { success: true, message: 'Team created successfully', team };
  }

  @Post('reports/:reportId/acknowledge')
  async acknowledgeReport(
    @Param('reportId', ParseUUIDPipe) reportId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const report = await this.teamsService.acknowledgeProgressReport(reportId, toActor(req));
    return { success: true, message: 'Progress report acknowledged', report };
  }

  @Get(':id')
  async findById(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const team = await this.teamsService.getTeamById(id, toActor(req));
    return { success: true, team };
  }

  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateTeamSchema)) body: UpdateTeamDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const team = await this.teamsService.updateTeam(id, body, toActor(req));
    return { success: true, message: 'Team updated successfully', team };
  }

  @Patch(':id/head')
  async assignHead(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(assignTeamHeadSchema)) body: AssignTeamHeadDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const team = await this.teamsService.assignTeamHead(id, body, toActor(req));
    return { success: true, message: 'Team head updated', team };
  }

  @Post(':id/members')
  async addMember(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(addTeamMemberSchema)) body: AddTeamMemberDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const result = await this.teamsService.addTeamMember(id, body, toActor(req));
    return { success: true, message: 'Team member saved', ...result };
  }

  @Patch(':id/members/:userId')
  async updateMember(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body(new ZodValidationPipe(updateTeamMemberSchema)) body: UpdateTeamMemberDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const result = await this.teamsService.updateTeamMember(id, userId, body, toActor(req));
    return { success: true, message: 'Team member updated', ...result };
  }

  @Delete(':id/members/:userId')
  async removeMember(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const result = await this.teamsService.removeTeamMember(id, userId, toActor(req));
    return { success: true, ...result };
  }

  @Get(':id/workload')
  async getWorkload(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const workload = await this.teamsService.getTeamWorkload(id, toActor(req));
    return { success: true, ...workload };
  }

  @Get(':id/performance')
  async getPerformance(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const performance = await this.teamsService.getTeamPerformance(id, toActor(req));
    return { success: true, performance };
  }

  @Get(':id/timesheets')
  async getTimesheets(
    @Param('id', ParseUUIDPipe) id: string,
    @Query(new ZodValidationPipe(teamTimesheetsQuerySchema)) query: TeamTimesheetsQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const data = await this.teamsService.getTeamTimesheets(id, toActor(req), query.weekStart);
    return { success: true, ...data };
  }

  @Get(':id/reports')
  async listReports(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const reports = await this.teamsService.listProgressReports(id, toActor(req));
    return { success: true, reports };
  }

  @Post(':id/reports')
  async createReport(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(createTeamProgressReportSchema))
    body: CreateTeamProgressReportDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const report = await this.teamsService.createProgressReport(id, body, toActor(req));
    return { success: true, message: 'Progress report submitted', report };
  }

  @Get(':id/activity')
  async listActivity(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const activityLogs = await this.teamsService.listActivityLogs(id, toActor(req));
    return { success: true, activityLogs };
  }

  @Get(':id/leadership')
  async listLeadership(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const data = await this.teamsService.listTeamLeadership(id, toActor(req));
    return { success: true, ...data };
  }

  @Post(':id/leadership')
  async assignLeadership(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(assignTeamLeadershipSchema)) body: AssignTeamLeadershipDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const assignment = await this.teamsService.assignTeamLeadership(id, body, toActor(req));
    return { success: true, message: 'Team leadership assigned', assignment };
  }

  @Get(':id/board')
  async getBoard(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const board = await this.teamsService.getTeamBoard(id, toActor(req));
    return { success: true, board };
  }

  @Put(':id/board/columns')
  async upsertBoardColumns(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(upsertTeamBoardColumnsSchema)) body: UpsertTeamBoardColumnsDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const board = await this.teamsService.upsertTeamBoardColumns(id, body, toActor(req));
    return { success: true, message: 'Team board updated', board };
  }
}
