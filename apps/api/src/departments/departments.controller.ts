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
  AssignProjectManagerDto,
  assignProjectManagerSchema,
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
  ) {
    const departments = await this.departmentsService.findAll(query);
    return { success: true, departments };
  }

  @Get('tree')
  async getTree() {
    const tree = await this.governanceService.getDepartmentTree();
    return { success: true, tree };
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
  async listObjectives(@Param('id', ParseUUIDPipe) id: string) {
    const objectives = await this.governanceService.listObjectives(id);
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
  async getProjects(@Param('id', ParseUUIDPipe) id: string) {
    const data = await this.governanceService.getDepartmentProjects(id);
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
  async getWorkload(@Param('id', ParseUUIDPipe) id: string) {
    const data = await this.governanceService.getDepartmentWorkload(id);
    return { success: true, ...data };
  }

  @Get(':id/performance')
  async getPerformance(@Param('id', ParseUUIDPipe) id: string) {
    const data = await this.governanceService.getDepartmentPerformance(id);
    return { success: true, ...data };
  }

  // ─── Requests ──────────────────────────────────────────────────────────────

  @Get(':id/requests')
  async listRequests(
    @Param('id', ParseUUIDPipe) id: string,
    @Query(new ZodValidationPipe(listDepartmentRequestsQuerySchema))
    query: ListDepartmentRequestsQueryDto,
  ) {
    const data = await this.governanceService.listRequests(id, query.status);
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
  async getReport(@Param('id', ParseUUIDPipe) id: string) {
    const report = await this.governanceService.getDepartmentReport(id);
    return { success: true, report };
  }
}
