import { Controller, Get, Query, Req, UseGuards } from '@nestjs/common';
import { TaskStatus, UserRole } from '@prisma/client';
import { z } from 'zod';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { WorkAccessService } from '../work-access/work-access.service';
import { WorkspaceService } from './workspace.service';

const myTasksQuerySchema = z.object({
  scope: z
    .enum(['assigned', 'collaborating', 'watching', 'reviewing'])
    .optional()
    .default('assigned'),
  status: z.nativeEnum(TaskStatus).optional(),
});

@Controller('workspace')
@UseGuards(AuthGuard, RolesGuard)
export class WorkspaceController {
  constructor(
    private readonly workspaceService: WorkspaceService,
    private readonly workAccess: WorkAccessService,
  ) {}

  @Get('permissions')
  async getMyWorkPermissions(@Req() req: AuthenticatedRequest) {
    const summary = await this.workAccess.getEffectiveWorkAccessSummary({
      userId: req.user!.userId,
      role: req.user!.role as UserRole,
    });
    return { success: true, ...summary };
  }

  @Get('dashboard')
  async getDashboard(@Req() req: AuthenticatedRequest) {
    const dashboard = await this.workspaceService.getDashboard(req.user!.userId);
    return { success: true, ...dashboard };
  }

  @Get('my-tasks')
  async getMyTasks(
    @Req() req: AuthenticatedRequest,
    @Query(new ZodValidationPipe(myTasksQuerySchema))
    query: z.infer<typeof myTasksQuerySchema>,
  ) {
    const tasks = await this.workspaceService.getMyTasks(
      req.user!.userId,
      query.scope,
      query.status,
    );
    return { success: true, tasks };
  }

  @Get('my-subtasks')
  async getMySubtasks(@Req() req: AuthenticatedRequest) {
    const subtasks = await this.workspaceService.getMySubtasks(req.user!.userId);
    return { success: true, subtasks };
  }

  @Get('my-projects')
  async getMyProjects(@Req() req: AuthenticatedRequest) {
    const projects = await this.workspaceService.getMyProjects(req.user!.userId);
    return { success: true, projects };
  }

  @Get('my-teams')
  async getMyTeams(@Req() req: AuthenticatedRequest) {
    const teams = await this.workspaceService.getMyTeams(req.user!.userId);
    return { success: true, teams };
  }
}
