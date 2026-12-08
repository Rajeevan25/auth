import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  ExitCaseStatus,
  ExitType,
  NoticeBuyoutType,
  RehireEligibilityStatus,
  UserRole,
} from '@prisma/client';
import { z } from 'zod';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { OffboardingService } from './offboarding.service';

const submitResignationSchema = z.object({
  proposedLwd: z.string().min(8),
  reasonId: z.string().uuid(),
  description: z.string().min(5).max(3000),
  attachmentIds: z.array(z.string().uuid()).optional(),
  employeeConfirmed: z.boolean(),
});

const withdrawSchema = z.object({
  reason: z.string().max(1000).optional(),
});

const createExitCaseSchema = z.object({
  employeeId: z.string().uuid(),
  exitType: z.nativeEnum(ExitType),
  approvedLwd: z.string().min(8),
  contractualDays: z.number().int().min(0).max(365).optional(),
  noSettlementRequired: z.boolean().optional(),
});

const updateNoticeSchema = z.object({
  approvedLwd: z.string().min(8).optional(),
  waivedDays: z.number().int().min(0).optional(),
  shortfallDays: z.number().int().min(0).optional(),
  buyoutType: z.nativeEnum(NoticeBuyoutType).optional(),
  notes: z.string().max(2000).optional(),
});

const updateClearanceSchema = z.object({
  status: z.enum(['IN_PROGRESS', 'CLEARED', 'NOT_APPLICABLE']),
  comments: z.string().max(2000).optional(),
  evidenceIds: z.array(z.string().uuid()).optional(),
});

const waiveClearanceSchema = z.object({
  reason: z.string().min(5).max(2000),
  evidenceIds: z.array(z.string().uuid()).optional(),
});

const addKtSchema = z.object({
  topic: z.string().min(2).max(300),
  receiverId: z.string().uuid().optional(),
  dueDate: z.string().min(8),
  notes: z.string().max(1000).optional(),
});

const rehireSchema = z.object({
  status: z.nativeEnum(RehireEligibilityStatus),
  reason: z.string().min(3).max(2000),
  reviewDate: z.string().optional(),
});

@Controller('offboarding')
@UseGuards(AuthGuard, RolesGuard)
export class OffboardingController {
  constructor(private readonly service: OffboardingService) {}

  @Get('overview')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.HR_EXECUTIVE)
  async overview() {
    const data = await this.service.getOverview();
    return { success: true, data };
  }

  @Get('reasons')
  async reasons() {
    const data = await this.service.listReasons();
    return { success: true, data };
  }

  @Get('resignations/me')
  async myResignations(@Req() req: AuthenticatedRequest) {
    const data = await this.service.listMyResignations(req.user!.userId);
    return { success: true, data };
  }

  @Post('resignations')
  async submitResignation(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(submitResignationSchema))
    body: z.infer<typeof submitResignationSchema>,
  ) {
    const data = await this.service.submitResignation(req.user!.userId, body, req.ip);
    return { success: true, data };
  }

  @Post('resignations/:id/withdraw')
  async withdraw(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(withdrawSchema)) body: z.infer<typeof withdrawSchema>,
  ) {
    const data = await this.service.withdrawResignation(id, req.user!.userId, body.reason);
    return { success: true, data };
  }

  @Get('resignations')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.HR_EXECUTIVE)
  async listResignations() {
    const data = await this.service.listResignations();
    return { success: true, data };
  }

  @Get('exit-cases')
  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.ADMIN,
    UserRole.HR_MANAGER,
    UserRole.HR_EXECUTIVE,
    UserRole.FINANCE_MANAGER,
    UserRole.FINANCE_EXECUTIVE,
  )
  async listExitCases(@Query('status') status?: ExitCaseStatus) {
    const data = await this.service.listExitCases(status);
    return { success: true, data };
  }

  @Post('exit-cases')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER)
  async createExitCase(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(createExitCaseSchema))
    body: z.infer<typeof createExitCaseSchema>,
  ) {
    const data = await this.service.createExitCase(req.user!.userId, body);
    return { success: true, data };
  }

  @Get('exit-cases/:id')
  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.ADMIN,
    UserRole.HR_MANAGER,
    UserRole.HR_EXECUTIVE,
    UserRole.FINANCE_MANAGER,
    UserRole.FINANCE_EXECUTIVE,
  )
  async getExitCase(@Param('id') id: string) {
    const data = await this.service.getExitCaseById(id);
    return { success: true, data };
  }

  @Patch('exit-cases/:id/notice')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER)
  async updateNotice(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateNoticeSchema)) body: z.infer<typeof updateNoticeSchema>,
  ) {
    const data = await this.service.updateNoticePeriod(id, body);
    return { success: true, data };
  }

  @Patch('clearance/:itemId')
  async updateClearance(
    @Req() req: AuthenticatedRequest,
    @Param('itemId') itemId: string,
    @Body(new ZodValidationPipe(updateClearanceSchema))
    body: z.infer<typeof updateClearanceSchema>,
  ) {
    const data = await this.service.updateClearanceItem(itemId, req.user!.userId, body);
    return { success: true, data };
  }

  @Post('clearance/:itemId/waive')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER)
  async waiveClearance(
    @Req() req: AuthenticatedRequest,
    @Param('itemId') itemId: string,
    @Body(new ZodValidationPipe(waiveClearanceSchema))
    body: z.infer<typeof waiveClearanceSchema>,
  ) {
    const data = await this.service.waiveClearanceItem(itemId, req.user!.userId, body);
    return { success: true, data };
  }

  @Post('exit-cases/:id/kt')
  async addKt(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(addKtSchema)) body: z.infer<typeof addKtSchema>,
  ) {
    const data = await this.service.addKtItem(id, body);
    return { success: true, data };
  }

  @Post('kt/:itemId/complete')
  async completeKt(@Req() req: AuthenticatedRequest, @Param('itemId') itemId: string) {
    const data = await this.service.completeKtItem(itemId, req.user!.userId);
    return { success: true, data };
  }

  @Post('exit-cases/:id/exit-interview')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER)
  async submitInterview(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: { answers: Record<string, unknown> },
  ) {
    const data = await this.service.submitExitInterview(
      id,
      req.user!.userId,
      body.answers ?? {},
    );
    return { success: true, data };
  }

  @Post('exit-cases/:id/rehire-eligibility')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER)
  async setRehire(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(rehireSchema)) body: z.infer<typeof rehireSchema>,
  ) {
    const data = await this.service.setRehireEligibility(id, req.user!.userId, body);
    return { success: true, data };
  }

  @Post('exit-cases/:id/close')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER)
  async close(@Param('id') id: string) {
    const data = await this.service.closeExitCase(id);
    return { success: true, data };
  }
}
