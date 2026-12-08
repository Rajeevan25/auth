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
  ProbationRecommendation,
  ProbationStatus,
  UserRole,
} from '@prisma/client';
import { z } from 'zod';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { ProbationService } from './probation.service';

const createPolicySchema = z.object({
  name: z.string().min(2).max(120),
  legalEntityId: z.string().uuid().optional(),
  gradeId: z.string().uuid().optional(),
  employmentType: z.nativeEnum(EmploymentType).optional(),
  employeeCategoryId: z.string().uuid().optional(),
  durationMonths: z.number().int().min(1).max(24).optional(),
  reviewScheduleDays: z.array(z.number().int().min(1).max(365)).optional(),
  maxExtensions: z.number().int().min(0).max(5).optional(),
  maxExtensionMonths: z.number().int().min(1).max(12).optional(),
  isDefault: z.boolean().optional(),
});

const startSchema = z.object({
  employeeId: z.string().uuid(),
  startDate: z.string().optional(),
  durationMonths: z.number().int().min(1).max(24).optional(),
});

const managerAssessmentSchema = z.object({
  skills: z.string().optional(),
  conduct: z.string().optional(),
  goals: z.string().optional(),
  summary: z.string().min(3).max(3000),
  performanceRating: z.number().int().min(1).max(5),
  recommendation: z.nativeEnum(ProbationRecommendation),
  extensionMonths: z.number().int().min(1).max(12).optional(),
  performanceReviewId: z.string().uuid().optional(),
});

const hrReviewSchema = z.object({
  notes: z.string().min(2).max(3000),
  recommendation: z.nativeEnum(ProbationRecommendation),
  extensionMonths: z.number().int().min(1).max(12).optional(),
});

const decideSchema = z.object({
  decision: z.nativeEnum(ProbationRecommendation),
  notes: z.string().max(2000).optional(),
  extensionMonths: z.number().int().min(1).max(12).optional(),
});

@Controller('probation')
@UseGuards(AuthGuard, RolesGuard)
export class ProbationController {
  constructor(private readonly service: ProbationService) {}

  @Get('overview')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.HR_EXECUTIVE)
  async overview() {
    const data = await this.service.getOverview();
    return { success: true, data };
  }

  @Get('policies')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.HR_EXECUTIVE)
  async listPolicies(@Query('legalEntityId') legalEntityId?: string) {
    const data = await this.service.listPolicies(legalEntityId);
    return { success: true, data };
  }

  @Post('policies')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER)
  async createPolicy(
    @Body(new ZodValidationPipe(createPolicySchema)) body: z.infer<typeof createPolicySchema>,
  ) {
    const data = await this.service.createPolicy(body);
    return { success: true, data };
  }

  @Get('records')
  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.ADMIN,
    UserRole.HR_MANAGER,
    UserRole.HR_EXECUTIVE,
    UserRole.MANAGER,
  )
  async listRecords(@Query('status') status?: ProbationStatus) {
    const data = await this.service.listRecords(status);
    return { success: true, data };
  }

  @Post('records/start')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.HR_EXECUTIVE)
  async start(
    @Body(new ZodValidationPipe(startSchema)) body: z.infer<typeof startSchema>,
  ) {
    const data = await this.service.startProbation(
      body.employeeId,
      body.startDate,
      body.durationMonths,
    );
    return { success: true, data };
  }

  @Get('reviews/upcoming')
  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.ADMIN,
    UserRole.HR_MANAGER,
    UserRole.HR_EXECUTIVE,
    UserRole.MANAGER,
  )
  async upcomingReviews(@Query('days') days?: string) {
    const data = await this.service.listUpcomingReviews(Number(days) || 30);
    return { success: true, data };
  }

  @Post('reviews/:id/manager-assessment')
  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.ADMIN,
    UserRole.HR_MANAGER,
    UserRole.MANAGER,
    UserRole.TEAM_LEAD,
  )
  async managerAssessment(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(managerAssessmentSchema))
    body: z.infer<typeof managerAssessmentSchema>,
  ) {
    const data = await this.service.submitManagerAssessment(id, req.user!.userId, body);
    return { success: true, data };
  }

  @Post('reviews/:id/hr-review')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.HR_EXECUTIVE)
  async hrReview(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(hrReviewSchema)) body: z.infer<typeof hrReviewSchema>,
  ) {
    const data = await this.service.submitHrReview(id, req.user!.userId, body);
    return { success: true, data };
  }

  @Post('records/:id/decide')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.HR_EXECUTIVE)
  async decide(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(decideSchema)) body: z.infer<typeof decideSchema>,
  ) {
    const data = await this.service.submitDecision(id, req.user!.userId, body, req.ip);
    return { success: true, data };
  }
}
