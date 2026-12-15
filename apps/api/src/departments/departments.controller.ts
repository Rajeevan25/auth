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
import { UserRole } from '@prisma/client';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { WorkUserContext } from '../work-access/work-access.types';
import { DepartmentGovernanceService } from './department-governance.service';
import { DepartmentsService } from './departments.service';
import {
  AssignDepartmentLeadershipDto,
  assignDepartmentLeadershipSchema,
  AssignProjectManagerDto,
  assignProjectManagerSchema,
  CreateDepartmentAnnouncementDto,
  createDepartmentAnnouncementSchema,
  CreateDepartmentDto,
  CreateDepartmentObjectiveDto,
  createDepartmentObjectiveSchema,
  CreateDepartmentRequestDto,
  createDepartmentRequestSchema,
  createDepartmentSchema,
  DecideDepartmentRequestDto,
  decideDepartmentRequestSchema,
  DecideProjectApprovalDto,
  decideProjectApprovalSchema,
  DepartmentCalendarQueryDto,
  departmentCalendarQuerySchema,
  ListDepartmentMembersQueryDto,
  listDepartmentMembersQuerySchema,
  ListDepartmentRequestsQueryDto,
  listDepartmentRequestsQuerySchema,
  ListDepartmentsQueryDto,
  listDepartmentsQuerySchema,
  UpdateDepartmentDto,
  UpdateDepartmentObjectiveDto,
  updateDepartmentObjectiveSchema,
  updateDepartmentSchema,
} from './dto/department.dto';

function toActor(req: AuthenticatedRequest): WorkUserContext {
  return {
    userId: req.user!.userId,
    role: req.user!.role as UserRole,
  };
}

@Controller('departments')
@UseGuards(AuthGuard, RolesGuard)
export class DepartmentsController {
  constructor(
    private readonly departmentsService: DepartmentsService,
    private readonly governanceService: DepartmentGovernanceService,
  ) {}

  @Get()
  async findAll(
    @Query(new ZodValidationPipe(listDepartmentsQuerySchema)) query: ListDepartmentsQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const departments = await this.departmentsService.findAll(query, {
      userId: req.user?.userId,
      role: req.user?.role,
    });
    return { success: true, departments };
  }

  @Get('tree')
  async getTree(@Req() req: AuthenticatedRequest) {
    const tree = await this.governanceService.getDepartmentTree(toActor(req));
    return { success: true, tree };
  }

  @Get('my')
  async getMyDepartments(@Req() req: AuthenticatedRequest) {
    const departments = await this.governanceService.getMyDepartments(toActor(req));
    return { success: true, departments };
  }

  @Post('requests/:requestId/decide')
  async decideRequest(
    @Param('requestId', ParseUUIDPipe) requestId: string,
    @Body(new ZodValidationPipe(decideDepartmentRequestSchema)) body: DecideDepartmentRequestDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const request = await this.governanceService.decideRequest(requestId, body, toActor(req));
    return {
      success: true,
      message: `Request ${body.decision.toLowerCase()}`,
      request,
    };
  }

  @Get(':id')
  async findById(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const department = await this.departmentsService.findById(id, {
      userId: req.user?.userId,
      role: req.user?.role,
    });
    return { success: true, department };
  }

  @Post()
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER)
  async create(@Body(new ZodValidationPipe(createDepartmentSchema)) body: CreateDepartmentDto) {
    const department = await this.departmentsService.create(body);
    return {
      success: true,
      message: 'Department created successfully',
      department,
    };
  }

  @Patch(':id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER)
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateDepartmentSchema)) body: UpdateDepartmentDto,
  ) {
    const department = await this.departmentsService.update(id, body);
    return {
      success: true,
      message: 'Department updated successfully',
      department,
    };
  }

  @Delete(':id')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER)
  async deactivate(@Param('id', ParseUUIDPipe) id: string) {
    const department = await this.departmentsService.deactivate(id);
    return {
      success: true,
      message: 'Department deactivated successfully',
      department,
    };
  }

  // ─── Objectives ────────────────────────────────────────────────────────────

  @Get(':id/objectives')
  async listObjectives(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const objectives = await this.governanceService.listObjectives(id, toActor(req));
    return { success: true, objectives };
  }

  @Post(':id/objectives')
  async createObjective(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(createDepartmentObjectiveSchema))
    body: CreateDepartmentObjectiveDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const objective = await this.governanceService.createObjective(id, body, toActor(req));
    return { success: true, message: 'Department objective created', objective };
  }

  @Patch(':id/objectives/:objectiveId')
  async updateObjective(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('objectiveId', ParseUUIDPipe) objectiveId: string,
    @Body(new ZodValidationPipe(updateDepartmentObjectiveSchema))
    body: UpdateDepartmentObjectiveDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const objective = await this.governanceService.updateObjective(
      id,
      objectiveId,
      body,
      toActor(req),
    );
    return { success: true, message: 'Department objective updated', objective };
  }

  @Delete(':id/objectives/:objectiveId')
  async deleteObjective(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('objectiveId', ParseUUIDPipe) objectiveId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const result = await this.governanceService.deleteObjective(id, objectiveId, toActor(req));
    return { success: true, ...result };
  }

  // ─── Projects, PM Assignment & Approvals ───────────────────────────────────

  @Get(':id/projects')
  async getProjects(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const data = await this.governanceService.getDepartmentProjects(id, toActor(req));
    return { success: true, ...data };
  }

  @Patch(':id/projects/:projectId/manager')
  async assignProjectManager(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body(new ZodValidationPipe(assignProjectManagerSchema)) body: AssignProjectManagerDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const project = await this.governanceService.assignProjectManager(
      id,
      projectId,
      body,
      toActor(req),
    );
    return { success: true, message: 'Project manager assigned', project };
  }

  @Post(':id/projects/:projectId/approval')
  async decideProjectApproval(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('projectId', ParseUUIDPipe) projectId: string,
    @Body(new ZodValidationPipe(decideProjectApprovalSchema)) body: DecideProjectApprovalDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const project = await this.governanceService.decideProjectApproval(
      id,
      projectId,
      body,
      toActor(req),
    );
    return {
      success: true,
      message: `Project ${body.decision.toLowerCase()}`,
      project,
    };
  }

  // ─── Workload & Performance ────────────────────────────────────────────────

  @Get(':id/workload')
  async getWorkload(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const data = await this.governanceService.getDepartmentWorkload(id, toActor(req));
    return { success: true, ...data };
  }

  @Get(':id/performance')
  async getPerformance(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const data = await this.governanceService.getDepartmentPerformance(id, toActor(req));
    return { success: true, ...data };
  }

  // ─── Requests ──────────────────────────────────────────────────────────────

  @Get(':id/requests')
  async listRequests(
    @Param('id', ParseUUIDPipe) id: string,
    @Query(new ZodValidationPipe(listDepartmentRequestsQuerySchema))
    query: ListDepartmentRequestsQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const data = await this.governanceService.listRequests(id, toActor(req), query.status);
    return { success: true, ...data };
  }

  @Post(':id/requests')
  async createRequest(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(createDepartmentRequestSchema)) body: CreateDepartmentRequestDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const request = await this.governanceService.createRequest(id, body, toActor(req));
    return { success: true, message: 'Department request submitted', request };
  }

  // ─── Reports ───────────────────────────────────────────────────────────────

  @Get(':id/reports')
  async getReport(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const report = await this.governanceService.getDepartmentReport(id, toActor(req));
    return { success: true, report };
  }

  // ─── Effective-Dated Leadership ────────────────────────────────────────────

  @Get(':id/leadership')
  async listLeadership(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const data = await this.governanceService.listDepartmentLeadership(id, toActor(req));
    return { success: true, ...data };
  }

  @Post(':id/leadership')
  async assignLeadership(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(assignDepartmentLeadershipSchema))
    body: AssignDepartmentLeadershipDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const assignment = await this.governanceService.assignDepartmentLeadership(
      id,
      body,
      toActor(req),
    );
    return { success: true, message: 'Department leadership assigned', assignment };
  }

  @Delete(':id/leadership/:assignmentId')
  async endLeadership(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('assignmentId', ParseUUIDPipe) assignmentId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const result = await this.governanceService.endDepartmentLeadership(
      id,
      assignmentId,
      toActor(req),
    );
    return { success: true, ...result };
  }

  // ─── Phase 4: Dashboard, Members, Calendar, Announcements ──────────────────

  @Get(':id/dashboard')
  async getDashboard(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const dashboard = await this.governanceService.getDepartmentDashboard(id, toActor(req));
    return { success: true, ...dashboard };
  }

  @Get(':id/members')
  async getMembers(
    @Param('id', ParseUUIDPipe) id: string,
    @Query(new ZodValidationPipe(listDepartmentMembersQuerySchema))
    query: ListDepartmentMembersQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const members = await this.governanceService.getDepartmentMembers(
      id,
      query.tab,
      toActor(req),
    );
    return { success: true, members };
  }

  @Get(':id/calendar')
  async getCalendar(
    @Param('id', ParseUUIDPipe) id: string,
    @Query(new ZodValidationPipe(departmentCalendarQuerySchema))
    query: DepartmentCalendarQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const calendar = await this.governanceService.getDepartmentCalendar(id, query, toActor(req));
    return { success: true, ...calendar };
  }

  @Get(':id/announcements')
  async listAnnouncements(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const announcements = await this.governanceService.listAnnouncements(id, toActor(req));
    return { success: true, announcements };
  }

  @Post(':id/announcements')
  async createAnnouncement(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(createDepartmentAnnouncementSchema))
    body: CreateDepartmentAnnouncementDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const announcement = await this.governanceService.createAnnouncement(id, body, toActor(req));
    return { success: true, message: 'Announcement posted', announcement };
  }

  @Delete(':id/announcements/:announcementId')
  async deleteAnnouncement(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('announcementId', ParseUUIDPipe) announcementId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const result = await this.governanceService.deleteAnnouncement(
      id,
      announcementId,
      toActor(req),
    );
    return { success: true, ...result };
  }
}
