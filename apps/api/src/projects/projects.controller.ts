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
  CreateMilestoneDto,
  createMilestoneSchema,
  CreateProjectDto,
  createProjectSchema,
  ListProjectsQueryDto,
  listProjectsQuerySchema,
  RejectOrCancelProjectDto,
  rejectOrCancelProjectSchema,
  TransitionProjectDto,
  transitionProjectSchema,
  UpdateMilestoneDto,
  updateMilestoneSchema,
  UpdateProjectDto,
  updateProjectSchema,
  UploadProjectDocumentDto,
  uploadProjectDocumentSchema,
  UpsertParticipatingDepartmentDto,
  upsertParticipatingDepartmentSchema,
} from './dto/project.dto';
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
  constructor(private readonly projectsService: ProjectsService) {}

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
  async listMilestones(@Param('id', ParseUUIDPipe) id: string) {
    const milestones = await this.projectsService.listMilestones(id);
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
  async listDocuments(@Param('id', ParseUUIDPipe) id: string) {
    const documents = await this.projectsService.listDocuments(id);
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
    @Res() reply: FastifyReply,
  ) {
    const { doc, buffer } = await this.projectsService.downloadDocument(id, docId);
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
  async listAuditLogs(@Param('id', ParseUUIDPipe) id: string) {
    const auditLogs = await this.projectsService.listAuditLogs(id);
    return { success: true, auditLogs };
  }
}
