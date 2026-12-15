import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  EmploymentType,
  OnboardingCaseStatus,
  OnboardingTaskPhase,
} from '@prisma/client';
import { z } from 'zod';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { RequireAnyPermission, RequirePermissions } from '../auth/permissions.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { OnboardingService } from './onboarding.service';

const createTemplateSchema = z.object({
  code: z.string().min(2).max(50),
  name: z.string().min(2).max(160),
  legalEntityId: z.string().uuid().optional(),
  departmentId: z.string().uuid().optional(),
  designationId: z.string().uuid().optional(),
  employmentType: z.nativeEnum(EmploymentType).optional(),
  isDefault: z.boolean().optional(),
  publishImmediately: z.boolean().optional(),
  tasks: z.array(
    z.object({
      title: z.string().min(2).max(200),
      description: z.string().max(1000).optional(),
      phase: z.nativeEnum(OnboardingTaskPhase),
      ownerRole: z.string().min(2).max(40),
      dueOffsetDays: z.number().int(),
      actionType: z.string().optional(),
      requiresEvidence: z.boolean().optional(),
      requiresReviewer: z.boolean().optional(),
      isMandatory: z.boolean().optional(),
    }),
  ),
});

const createCaseSchema = z.object({
  candidateName: z.string().trim().min(2).max(160),
  candidateEmail: z.string().trim().email(),
  joiningDate: z.string().min(8),
  legalEntityId: z.string().uuid().optional(),
  templateId: z.string().uuid().optional(),
});

const completeTaskSchema = z.object({
  comments: z.string().max(1000).optional(),
  evidenceIds: z.array(z.string().uuid()).optional(),
});

@Controller('onboarding')
@UseGuards(AuthGuard, RolesGuard)
export class OnboardingController {
  constructor(private readonly service: OnboardingService) {}

  @Get('overview')
  @RequirePermissions('onboarding.read')
  async overview() {
    const data = await this.service.getOverview();
    return { success: true, data };
  }

  @Get('templates')
  @RequirePermissions('onboarding.read')
  async templates() {
    const data = await this.service.listTemplates();
    return { success: true, data };
  }

  @Post('templates')
  @RequirePermissions('onboarding.activate')
  async createTemplate(
    @Body(new ZodValidationPipe(createTemplateSchema))
    body: z.infer<typeof createTemplateSchema>,
  ) {
    const data = await this.service.createTemplate(body);
    return { success: true, data };
  }

  @Get('cases')
  @RequirePermissions('onboarding.read')
  async listCases(@Query('status') status?: OnboardingCaseStatus) {
    const data = await this.service.listCases(status);
    return { success: true, data };
  }

  @Post('cases')
  @RequirePermissions('onboarding.manage')
  async createCase(
    @Body(new ZodValidationPipe(createCaseSchema)) body: z.infer<typeof createCaseSchema>,
  ) {
    const data = await this.service.createStandaloneCase(body);
    return { success: true, data };
  }

  @Post('cases/from-handover/:handoverId')
  @RequireAnyPermission('onboarding.manage', 'recruitment.manage')
  async fromHandover(@Param('handoverId') handoverId: string) {
    const data = await this.service.createCaseFromHandover(handoverId);
    return { success: true, data };
  }

  @Get('cases/:id')
  @RequirePermissions('onboarding.read')
  async getCase(@Param('id') id: string) {
    const data = await this.service.getCaseById(id);
    return { success: true, data };
  }

  @Get('me')
  async myOnboarding(@Req() req: AuthenticatedRequest) {
    const data = await this.service.listMyOnboarding(req.user!.userId);
    return { success: true, data };
  }

  @Post('cases/:id/preboarding-link')
  @RequirePermissions('onboarding.manage')
  async issueLink(@Param('id') id: string) {
    const data = await this.service.issuePreboardingLink(id);
    return { success: true, data };
  }

  @Post('cases/:id/buddy')
  @RequirePermissions('onboarding.read')
  async assignBuddy(@Param('id') id: string, @Body() body: { buddyId: string }) {
    const data = await this.service.assignBuddy(id, body.buddyId);
    return { success: true, data };
  }

  @Post('cases/:id/link-employee')
  @RequirePermissions('onboarding.activate')
  async linkEmployee(@Param('id') id: string, @Body() body: { userId: string }) {
    const data = await this.service.linkActivatedEmployee(id, body.userId);
    return { success: true, data };
  }

  @Post('tasks/:taskId/complete')
  async completeTask(
    @Req() req: AuthenticatedRequest,
    @Param('taskId') taskId: string,
    @Body(new ZodValidationPipe(completeTaskSchema)) body: z.infer<typeof completeTaskSchema>,
  ) {
    const data = await this.service.completeTask(taskId, req.user!.userId, body);
    return { success: true, data };
  }

  @Post('tasks/:taskId/review')
  @RequirePermissions('onboarding.read')
  async reviewTask(
    @Req() req: AuthenticatedRequest,
    @Param('taskId') taskId: string,
    @Body() body: { approved: boolean },
  ) {
    const data = await this.service.reviewTask(taskId, req.user!.userId, body.approved);
    return { success: true, data };
  }
}
