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
  Res,
  UseGuards,
} from '@nestjs/common';
import { ProjectStatus, UserRole } from '@prisma/client';
import type { FastifyReply } from 'fastify';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { WorkUserContext } from '../work-access/work-access.types';
import {
  ApproveProjectDto,
  approveProjectSchema,
  AssignProjectManagerBodyDto,
  assignProjectManagerBodySchema,
  AssignSprintTasksDto,
  assignSprintTasksSchema,
  CreateChangeRequestDto,
  createChangeRequestSchema,
  CreateMilestoneDto,
  createMilestoneSchema,
  CreateProjectBaselineDto,
  createProjectBaselineSchema,
  CreateProjectDto,
  CreateProjectIssueDto,
  createProjectIssueSchema,
  CreateProjectMeetingDto,
  createProjectMeetingSchema,
  CreateProjectRiskDto,
  createProjectRiskSchema,
  createProjectSchema,
  CreateSprintDto,
  createSprintSchema,
  DecideChangeRequestDto,
  decideChangeRequestSchema,
  ListProjectsQueryDto,
  listProjectsQuerySchema,
  RejectOrCancelProjectDto,
  rejectOrCancelProjectSchema,
  TransitionProjectDto,
  transitionProjectSchema,
  UpdateClosureChecklistDto,
  updateClosureChecklistSchema,
  UpdateMilestoneDto,
  updateMilestoneSchema,
  UpdateProjectDto,
  UpdateProjectIssueDto,
  updateProjectIssueSchema,
  UpdateProjectRiskDto,
  updateProjectRiskSchema,
  updateProjectSchema,
  UpdateSprintDto,
  updateSprintSchema,
  UploadProjectDocumentDto,
  uploadProjectDocumentSchema,
  UpsertParticipatingDepartmentDto,
  upsertParticipatingDepartmentSchema,
  UpsertProjectMemberDto,
  upsertProjectMemberSchema,
} from './dto/project.dto';
import { ProjectGovernanceService } from './project-governance.service';
import { ProjectsService } from './projects.service';

function toActor(req: AuthenticatedRequest): WorkUserContext {
  return {
    userId: req.user!.userId,
    role: req.user!.role as UserRole,
  };
}

@Controller('projects')
@UseGuards(AuthGuard, RolesGuard)
export class ProjectsController {
  constructor(
    private readonly projectsService: ProjectsService,
    private readonly governanceService: ProjectGovernanceService,
  ) {}

  @Get()
  async list(
    @Query(new ZodValidationPipe(listProjectsQuerySchema)) query: ListProjectsQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const projects = await this.projectsService.listProjects(query, toActor(req));
    return { success: true, projects };
  }

  @Post()
  async create(
    @Body(new ZodValidationPipe(createProjectSchema)) body: CreateProjectDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const project = await this.projectsService.createProject(body, toActor(req));
    return { success: true, message: 'Project created successfully', project };
  }

  @Get(':id')
  async findById(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const project = await this.projectsService.getProjectById(id, toActor(req));
    return { success: true, project };
  }

  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateProjectSchema)) body: UpdateProjectDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const project = await this.projectsService.updateProject(id, body, toActor(req));
    return { success: true, message: 'Project updated successfully', project };
  }

  @Patch(':id/manager')
  async assignManager(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(assignProjectManagerBodySchema))
    body: AssignProjectManagerBodyDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const project = await this.projectsService.assignProjectManager(id, body, toActor(req));
    return { success: true, message: 'Project manager assigned', project };
  }

  @Post(':id/transition')
  async transition(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(transitionProjectSchema)) body: TransitionProjectDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const project = await this.projectsService.transitionProject(id, body, toActor(req));
    return { success: true, message: `Project moved to ${body.toStatus}`, project };
  }

  @Post(':id/approve')
  async approve(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(approveProjectSchema)) body: ApproveProjectDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const project = await this.projectsService.transitionProject(
      id,
      {
        toStatus: ProjectStatus.ACTIVE,
        reason: body.reason ?? 'Project approved',
        forceCompleteWithOpenWork: false,
      },
      toActor(req),
    );
    return { success: true, message: 'Project approved', project };
  }

  @Post(':id/reject')
  async reject(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(rejectOrCancelProjectSchema)) body: RejectOrCancelProjectDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const project = await this.projectsService.transitionProject(
      id,
      {
        toStatus: ProjectStatus.REJECTED,
        reason: body.reason,
        forceCompleteWithOpenWork: false,
      },
      toActor(req),
    );
    return { success: true, message: 'Project rejected', project };
  }

  @Post(':id/cancel')
  async cancel(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(rejectOrCancelProjectSchema)) body: RejectOrCancelProjectDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const project = await this.projectsService.transitionProject(
      id,
      {
        toStatus: ProjectStatus.CANCELLED,
        reason: body.reason,
        forceCompleteWithOpenWork: false,
      },
      toActor(req),
    );
    return { success: true, message: 'Project cancelled', project };
  }

  // ─── Participating Departments ─────────────────────────────────────────────

  @Post(':id/departments')
  async addParticipatingDepartment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(upsertParticipatingDepartmentSchema))
    body: UpsertParticipatingDepartmentDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const link = await this.projectsService.addParticipatingDepartment(id, body, toActor(req));
    return { success: true, message: 'Participating department updated', link };
  }

  @Delete(':id/departments/:departmentId')
  async removeParticipatingDepartment(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('departmentId', ParseUUIDPipe) departmentId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const result = await this.projectsService.removeParticipatingDepartment(
      id,
      departmentId,
      toActor(req),
    );
    return { success: true, ...result };
  }

  // ─── Milestones ────────────────────────────────────────────────────────────

  @Get(':id/milestones')
  async listMilestones(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const milestones = await this.projectsService.listMilestones(id, toActor(req));
    return { success: true, milestones };
  }

  @Post(':id/milestones')
  async createMilestone(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(createMilestoneSchema)) body: CreateMilestoneDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const milestone = await this.projectsService.createMilestone(id, body, toActor(req));
    return { success: true, message: 'Milestone created', milestone };
  }

  @Patch(':id/milestones/:milestoneId')
  async updateMilestone(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('milestoneId', ParseUUIDPipe) milestoneId: string,
    @Body(new ZodValidationPipe(updateMilestoneSchema)) body: UpdateMilestoneDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const milestone = await this.projectsService.updateMilestone(
      id,
      milestoneId,
      body,
      toActor(req),
    );
    return { success: true, message: 'Milestone updated', milestone };
  }

  @Delete(':id/milestones/:milestoneId')
  async deleteMilestone(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('milestoneId', ParseUUIDPipe) milestoneId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const result = await this.projectsService.deleteMilestone(id, milestoneId, toActor(req));
    return { success: true, ...result };
  }

  // ─── Documents ─────────────────────────────────────────────────────────────

  @Get(':id/documents')
  async listDocuments(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const documents = await this.projectsService.listDocuments(id, toActor(req));
    return { success: true, documents };
  }

  @Post(':id/documents')
  async uploadDocument(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(uploadProjectDocumentSchema)) body: UploadProjectDocumentDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const document = await this.projectsService.uploadDocument(id, body, toActor(req));
    return { success: true, message: 'Document uploaded', document };
  }

  @Get(':id/documents/:docId/download')
  async downloadDocument(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('docId', ParseUUIDPipe) docId: string,
    @Req() req: AuthenticatedRequest,
    @Res() reply: FastifyReply,
  ) {
    const { doc, buffer } = await this.projectsService.downloadDocument(id, docId, toActor(req));
    reply
      .header('Content-Type', doc.mimeType || 'application/octet-stream')
      .header('Content-Disposition', `attachment; filename="${doc.fileName}"`)
      .send(buffer);
  }

  @Delete(':id/documents/:docId')
  async deleteDocument(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('docId', ParseUUIDPipe) docId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const result = await this.projectsService.deleteDocument(id, docId, toActor(req));
    return { success: true, ...result };
  }

  // ─── Audit Trail ───────────────────────────────────────────────────────────

  @Get(':id/audit')
  async listAuditLogs(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const auditLogs = await this.projectsService.listAuditLogs(id, toActor(req));
    return { success: true, auditLogs };
  }

  // ─── Project Members ───────────────────────────────────────────────────────

  @Get(':id/members')
  async listMembers(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const members = await this.projectsService.listProjectMembers(id, toActor(req));
    return { success: true, members };
  }

  @Post(':id/members')
  async upsertMember(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(upsertProjectMemberSchema)) body: UpsertProjectMemberDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const member = await this.projectsService.upsertProjectMember(id, body, toActor(req));
    return { success: true, message: 'Project member saved', member };
  }

  @Delete(':id/members/:userId')
  async removeMember(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('userId', ParseUUIDPipe) userId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const result = await this.projectsService.removeProjectMember(id, userId, toActor(req));
    return { success: true, ...result };
  }

  // ─── Phase 5: Dashboard, Risks, Issues, Baselines, Change Requests, Closure, Meetings

  @Get(':id/dashboard')
  async getDashboard(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const dashboard = await this.governanceService.getProjectDashboard(id, toActor(req));
    return { success: true, ...dashboard };
  }

  @Get(':id/risks')
  async listRisks(@Param('id', ParseUUIDPipe) id: string, @Req() req: AuthenticatedRequest) {
    const risks = await this.governanceService.listRisks(id, toActor(req));
    return { success: true, risks };
  }

  @Post(':id/risks')
  async createRisk(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(createProjectRiskSchema)) body: CreateProjectRiskDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const risk = await this.governanceService.createRisk(id, body, toActor(req));
    return { success: true, risk };
  }

  @Patch(':id/risks/:riskId')
  async updateRisk(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('riskId', ParseUUIDPipe) riskId: string,
    @Body(new ZodValidationPipe(updateProjectRiskSchema)) body: UpdateProjectRiskDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const risk = await this.governanceService.updateRisk(id, riskId, body, toActor(req));
    return { success: true, risk };
  }

  @Delete(':id/risks/:riskId')
  async deleteRisk(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('riskId', ParseUUIDPipe) riskId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const result = await this.governanceService.deleteRisk(id, riskId, toActor(req));
    return { success: true, ...result };
  }

  @Get(':id/issues')
  async listIssues(@Param('id', ParseUUIDPipe) id: string, @Req() req: AuthenticatedRequest) {
    const issues = await this.governanceService.listIssues(id, toActor(req));
    return { success: true, issues };
  }

  @Post(':id/issues')
  async createIssue(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(createProjectIssueSchema)) body: CreateProjectIssueDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const issue = await this.governanceService.createIssue(id, body, toActor(req));
    return { success: true, issue };
  }

  @Patch(':id/issues/:issueId')
  async updateIssue(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('issueId', ParseUUIDPipe) issueId: string,
    @Body(new ZodValidationPipe(updateProjectIssueSchema)) body: UpdateProjectIssueDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const issue = await this.governanceService.updateIssue(id, issueId, body, toActor(req));
    return { success: true, issue };
  }

  @Delete(':id/issues/:issueId')
  async deleteIssue(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('issueId', ParseUUIDPipe) issueId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const result = await this.governanceService.deleteIssue(id, issueId, toActor(req));
    return { success: true, ...result };
  }

  @Get(':id/baselines')
  async listBaselines(@Param('id', ParseUUIDPipe) id: string, @Req() req: AuthenticatedRequest) {
    const baselines = await this.governanceService.listBaselines(id, toActor(req));
    return { success: true, baselines };
  }

  @Post(':id/baselines')
  async createBaseline(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(createProjectBaselineSchema)) body: CreateProjectBaselineDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const baseline = await this.governanceService.createBaseline(id, body, toActor(req));
    return { success: true, baseline };
  }

  @Get(':id/change-requests')
  async listChangeRequests(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const changeRequests = await this.governanceService.listChangeRequests(id, toActor(req));
    return { success: true, changeRequests };
  }

  @Post(':id/change-requests')
  async createChangeRequest(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(createChangeRequestSchema)) body: CreateChangeRequestDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const changeRequest = await this.governanceService.createChangeRequest(id, body, toActor(req));
    return { success: true, changeRequest };
  }

  @Post(':id/change-requests/:crId/decide')
  async decideChangeRequest(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('crId', ParseUUIDPipe) crId: string,
    @Body(new ZodValidationPipe(decideChangeRequestSchema)) body: DecideChangeRequestDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const changeRequest = await this.governanceService.decideChangeRequest(
      id,
      crId,
      body,
      toActor(req),
    );
    return { success: true, changeRequest };
  }

  @Get(':id/closure')
  async getClosure(@Param('id', ParseUUIDPipe) id: string, @Req() req: AuthenticatedRequest) {
    const closure = await this.governanceService.getClosureRecord(id, toActor(req));
    return { success: true, closure };
  }

  @Put(':id/closure')
  async upsertClosure(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateClosureChecklistSchema)) body: UpdateClosureChecklistDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const closure = await this.governanceService.upsertClosureRecord(id, body, toActor(req));
    return { success: true, closure };
  }

  @Post(':id/closure/confirm')
  async confirmClosure(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const closure = await this.governanceService.confirmProjectClosure(id, toActor(req));
    return { success: true, message: 'Project closure confirmed', closure };
  }

  @Get(':id/meetings')
  async listMeetings(@Param('id', ParseUUIDPipe) id: string, @Req() req: AuthenticatedRequest) {
    const meetings = await this.governanceService.listMeetings(id, toActor(req));
    return { success: true, meetings };
  }

  @Post(':id/meetings')
  async createMeeting(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(createProjectMeetingSchema)) body: CreateProjectMeetingDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const meeting = await this.governanceService.createMeeting(id, body, toActor(req));
    return { success: true, meeting };
  }

  @Post(':id/meetings/:meetingId/action-items/:itemId/convert-to-task')
  async convertActionItem(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('meetingId', ParseUUIDPipe) meetingId: string,
    @Param('itemId', ParseUUIDPipe) itemId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const item = await this.governanceService.convertActionItemToTask(
      id,
      meetingId,
      itemId,
      toActor(req),
    );
    return { success: true, message: 'Action item converted to task', item };
  }

  // ─── Phase 6: Sprints, Gantt, & Delivery Reports ───────────────────────────

  @Get(':id/sprints')
  async listSprints(@Param('id', ParseUUIDPipe) id: string, @Req() req: AuthenticatedRequest) {
    const sprints = await this.governanceService.listSprints(id, toActor(req));
    return { success: true, sprints };
  }

  @Post(':id/sprints')
  async createSprint(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(createSprintSchema)) body: CreateSprintDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const sprint = await this.governanceService.createSprint(id, body, toActor(req));
    return { success: true, sprint };
  }

  @Patch(':id/sprints/:sprintId')
  async updateSprint(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('sprintId', ParseUUIDPipe) sprintId: string,
    @Body(new ZodValidationPipe(updateSprintSchema)) body: UpdateSprintDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const sprint = await this.governanceService.updateSprint(id, sprintId, body, toActor(req));
    return { success: true, sprint };
  }

  @Post(':id/sprints/:sprintId/tasks')
  async assignSprintTasks(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('sprintId', ParseUUIDPipe) sprintId: string,
    @Body(new ZodValidationPipe(assignSprintTasksSchema)) body: AssignSprintTasksDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const result = await this.governanceService.assignTasksToSprint(
      id,
      sprintId,
      body,
      toActor(req),
    );
    return { success: true, ...result };
  }

  @Get(':id/gantt')
  async getGantt(@Param('id', ParseUUIDPipe) id: string, @Req() req: AuthenticatedRequest) {
    const gantt = await this.governanceService.getProjectGantt(id, toActor(req));
    return { success: true, ...gantt };
  }

  @Get(':id/reports/delivery')
  async getDeliveryReport(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const report = await this.governanceService.getDeliveryReport(id, toActor(req));
    return { success: true, report };
  }
}
