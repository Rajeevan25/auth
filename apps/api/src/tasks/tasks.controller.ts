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
import { UserRole } from '@prisma/client';
import type { FastifyReply } from 'fastify';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { WorkUserContext } from '../work-access/work-access.types';
import {
  AddDependencyDto,
  addDependencySchema,
  AssignTaskDto,
  assignTaskSchema,
  CreateTaskCommentDto,
  createTaskCommentSchema,
  CreateTaskDto,
  createTaskSchema,
  CreateWorkLabelDto,
  createWorkLabelSchema,
  DecideReviewDto,
  decideReviewSchema,
  ListTasksQueryDto,
  listTasksQuerySchema,
  RequestReviewDto,
  requestReviewSchema,
  TransitionTaskDto,
  transitionTaskSchema,
  UpdateTaskDto,
  updateTaskSchema,
  UploadTaskAttachmentDto,
  uploadTaskAttachmentSchema,
  UpsertRecurrenceDto,
  upsertRecurrenceSchema,
  UpsertWorkflowRulesDto,
  upsertWorkflowRulesSchema,
  WorkflowRulesQueryDto,
  workflowRulesQuerySchema,
} from './dto/task.dto';
import { TasksService } from './tasks.service';

function toActor(req: AuthenticatedRequest): WorkUserContext {
  return {
    userId: req.user!.userId,
    role: req.user!.role as UserRole,
  };
}

@Controller('tasks')
@UseGuards(AuthGuard, RolesGuard)
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  @Get()
  async list(
    @Query(new ZodValidationPipe(listTasksQuerySchema)) query: ListTasksQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const tasks = await this.tasksService.listTasks(query, toActor(req));
    return { success: true, tasks };
  }

  @Post()
  async create(
    @Body(new ZodValidationPipe(createTaskSchema)) body: CreateTaskDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const task = await this.tasksService.createTask(body, toActor(req));
    return { success: true, message: 'Task created successfully', task };
  }

  @Get('labels')
  async listLabels(@Query('projectId') projectId?: string) {
    const labels = await this.tasksService.listLabels(projectId);
    return { success: true, labels };
  }

  @Post('labels')
  async createLabel(
    @Body(new ZodValidationPipe(createWorkLabelSchema)) body: CreateWorkLabelDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const label = await this.tasksService.createLabel(body, toActor(req));
    return { success: true, label };
  }

  @Get('workflow-rules')
  async getWorkflowRules(
    @Query(new ZodValidationPipe(workflowRulesQuerySchema)) query: WorkflowRulesQueryDto,
  ) {
    const data = await this.tasksService.getWorkflowRules(query.projectId, query.departmentId);
    return { success: true, ...data };
  }

  @Put('workflow-rules')
  async upsertWorkflowRules(
    @Body(new ZodValidationPipe(upsertWorkflowRulesSchema)) body: UpsertWorkflowRulesDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const result = await this.tasksService.upsertWorkflowRules(body, toActor(req));
    return { success: true, ...result };
  }

  @Get(':id')
  async findById(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const task = await this.tasksService.getTaskById(id, toActor(req));
    return { success: true, task };
  }

  @Patch(':id')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateTaskSchema)) body: UpdateTaskDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const task = await this.tasksService.updateTask(id, body, toActor(req));
    return { success: true, message: 'Task updated', task };
  }

  @Post(':id/assign')
  async assign(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(assignTaskSchema)) body: AssignTaskDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const task = await this.tasksService.assignTask(id, body, toActor(req));
    return { success: true, message: 'Task assignment updated', task };
  }

  @Post(':id/transition')
  async transition(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(transitionTaskSchema)) body: TransitionTaskDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const task = await this.tasksService.transitionTask(id, body, toActor(req));
    return { success: true, message: `Task moved to ${body.toStatus}`, task };
  }

  @Post(':id/review-request')
  async requestReview(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(requestReviewSchema)) body: RequestReviewDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const task = await this.tasksService.requestReview(id, body, toActor(req));
    return { success: true, message: 'Task submitted for review', task };
  }

  @Post(':id/review-decision')
  async decideReview(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(decideReviewSchema)) body: DecideReviewDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const task = await this.tasksService.decideReview(id, body, toActor(req));
    return { success: true, message: `Review decision: ${body.decision}`, task };
  }

  @Post(':id/subtasks')
  async createSubtask(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(createTaskSchema)) body: CreateTaskDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const subtask = await this.tasksService.createTask(
      { ...body, parentTaskId: id },
      toActor(req),
    );
    return { success: true, message: 'Subtask created', subtask };
  }

  @Post(':id/dependencies')
  async addDependency(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(addDependencySchema)) body: AddDependencyDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const dependency = await this.tasksService.addDependency(id, body, toActor(req));
    return { success: true, dependency };
  }

  @Delete(':id/dependencies/:dependsOnTaskId')
  async removeDependency(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('dependsOnTaskId', ParseUUIDPipe) dependsOnTaskId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const result = await this.tasksService.removeDependency(id, dependsOnTaskId, toActor(req));
    return { success: true, ...result };
  }

  @Put(':id/recurrence')
  async upsertRecurrence(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(upsertRecurrenceSchema)) body: UpsertRecurrenceDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const recurrence = await this.tasksService.upsertRecurrence(id, body, toActor(req));
    return { success: true, recurrence };
  }

  @Post(':id/recurrence/generate')
  async generateOccurrence(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const task = await this.tasksService.generateNextOccurrence(id, toActor(req));
    return { success: true, task };
  }

  @Delete(':id/recurrence')
  async deleteRecurrence(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const result = await this.tasksService.deleteRecurrence(id, toActor(req));
    return { success: true, ...result };
  }

  @Post(':id/comments')
  async addComment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(createTaskCommentSchema)) body: CreateTaskCommentDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const comment = await this.tasksService.addComment(id, body, toActor(req));
    return { success: true, comment };
  }

  @Post(':id/attachments')
  async uploadAttachment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(uploadTaskAttachmentSchema)) body: UploadTaskAttachmentDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const attachment = await this.tasksService.uploadAttachment(id, body, toActor(req));
    return { success: true, attachment };
  }

  @Get(':id/attachments/:attachmentId/download')
  async downloadAttachment(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('attachmentId', ParseUUIDPipe) attachmentId: string,
    @Res() reply: FastifyReply,
  ) {
    const { attachment, buffer } = await this.tasksService.downloadAttachment(id, attachmentId);
    reply
      .header('Content-Type', attachment.mimeType || 'application/octet-stream')
      .header('Content-Disposition', `attachment; filename="${attachment.fileName}"`)
      .send(buffer);
  }

  @Delete(':id/attachments/:attachmentId')
  async deleteAttachment(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('attachmentId', ParseUUIDPipe) attachmentId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const result = await this.tasksService.deleteAttachment(id, attachmentId, toActor(req));
    return { success: true, ...result };
  }
}
