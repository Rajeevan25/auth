import {
  Body,
  Controller,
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
import {
  CancelRequisitionDto,
  cancelRequisitionSchema,
  CreatePositionDto,
  createPositionSchema,
  CreateRequisitionDto,
  createRequisitionSchema,
  CreateVacancyDto,
  createVacancySchema,
  DecideRequisitionStepDto,
  decideRequisitionStepSchema,
  ListPositionsQueryDto,
  listPositionsQuerySchema,
  ListRequisitionsQueryDto,
  listRequisitionsQuerySchema,
  ListVacanciesQueryDto,
  listVacanciesQuerySchema,
  PublishVacancyDto,
  publishVacancySchema,
  UpdateApprovalConfigDto,
  updateApprovalConfigSchema,
  UpdatePositionDto,
  updatePositionSchema,
  UpdateRequisitionDto,
  updateRequisitionSchema,
  UpdateVacancyDto,
  updateVacancySchema,
} from './dto/recruitment.dto';
import { RecruitmentActor, RecruitmentService } from './recruitment.service';

function toActor(req: AuthenticatedRequest): RecruitmentActor {
  return {
    userId: req.user!.userId,
    role: req.user!.role as UserRole,
  };
}

@Controller('recruitment')
@UseGuards(AuthGuard, RolesGuard)
export class RecruitmentController {
  constructor(private readonly recruitmentService: RecruitmentService) {}

  @Get('overview')
  async getOverview(@Req() req: AuthenticatedRequest) {
    const overview = await this.recruitmentService.getOverview(toActor(req));
    return { success: true, overview };
  }

  @Get('lookups')
  async getLookups() {
    const lookups = await this.recruitmentService.getFormLookups();
    return { success: true, ...lookups };
  }

  // ─── Positions ──────────────────────────────────────────────────────────────

  @Get('positions')
  async listPositions(
    @Query(new ZodValidationPipe(listPositionsQuerySchema))
    query: ListPositionsQueryDto,
  ) {
    const positions = await this.recruitmentService.listPositions(query);
    return { success: true, positions };
  }

  @Post('positions')
  async createPosition(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(createPositionSchema)) body: CreatePositionDto,
  ) {
    const position = await this.recruitmentService.createPosition(
      toActor(req),
      body,
    );
    return { success: true, position };
  }

  @Patch('positions/:id')
  async updatePosition(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updatePositionSchema)) body: UpdatePositionDto,
  ) {
    const position = await this.recruitmentService.updatePosition(
      toActor(req),
      id,
      body,
    );
    return { success: true, position };
  }

  // ─── Approval Config ────────────────────────────────────────────────────────

  @Get('approval-config')
  async getApprovalConfig() {
    const steps = await this.recruitmentService.getApprovalConfig();
    return { success: true, steps };
  }

  @Put('approval-config')
  async updateApprovalConfig(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(updateApprovalConfigSchema))
    body: UpdateApprovalConfigDto,
  ) {
    const steps = await this.recruitmentService.updateApprovalConfig(
      toActor(req),
      body,
    );
    return { success: true, steps };
  }

  // ─── Hiring Requisitions ────────────────────────────────────────────────────

  @Get('requisitions')
  async listRequisitions(
    @Req() req: AuthenticatedRequest,
    @Query(new ZodValidationPipe(listRequisitionsQuerySchema))
    query: ListRequisitionsQueryDto,
  ) {
    const requisitions = await this.recruitmentService.listRequisitions(
      toActor(req),
      query,
    );
    return { success: true, requisitions };
  }

  @Post('requisitions')
  async createRequisition(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(createRequisitionSchema))
    body: CreateRequisitionDto,
  ) {
    const requisition = await this.recruitmentService.createRequisition(
      toActor(req),
      body,
    );
    return { success: true, requisition };
  }

  @Patch('requisitions/:id')
  async updateRequisition(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateRequisitionSchema))
    body: UpdateRequisitionDto,
  ) {
    const requisition = await this.recruitmentService.updateRequisition(
      toActor(req),
      id,
      body,
    );
    return { success: true, requisition };
  }

  @Post('requisitions/:id/submit')
  async submitRequisition(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const requisition = await this.recruitmentService.submitRequisition(
      toActor(req),
      id,
    );
    return { success: true, requisition };
  }

  @Post('requisitions/:id/steps/:stepId/decide')
  async decideRequisitionStep(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Param('stepId', ParseUUIDPipe) stepId: string,
    @Body(new ZodValidationPipe(decideRequisitionStepSchema))
    body: DecideRequisitionStepDto,
  ) {
    const requisition = await this.recruitmentService.decideRequisitionStep(
      toActor(req),
      id,
      stepId,
      body,
    );
    return { success: true, requisition };
  }

  @Post('requisitions/:id/cancel')
  async cancelRequisition(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(cancelRequisitionSchema))
    body: CancelRequisitionDto,
  ) {
    const requisition = await this.recruitmentService.cancelRequisition(
      toActor(req),
      id,
      body,
    );
    return { success: true, requisition };
  }

  // ─── Job Vacancies ──────────────────────────────────────────────────────────

  @Get('vacancies')
  async listVacancies(
    @Query(new ZodValidationPipe(listVacanciesQuerySchema))
    query: ListVacanciesQueryDto,
  ) {
    const vacancies = await this.recruitmentService.listVacancies(query);
    return { success: true, vacancies };
  }

  @Post('vacancies')
  async createVacancy(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(createVacancySchema)) body: CreateVacancyDto,
  ) {
    const vacancy = await this.recruitmentService.createVacancy(
      toActor(req),
      body,
    );
    return { success: true, vacancy };
  }

  @Patch('vacancies/:id')
  async updateVacancy(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateVacancySchema)) body: UpdateVacancyDto,
  ) {
    const vacancy = await this.recruitmentService.updateVacancy(
      toActor(req),
      id,
      body,
    );
    return { success: true, vacancy };
  }

  @Post('vacancies/:id/publish')
  async publishVacancy(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(publishVacancySchema)) body: PublishVacancyDto,
  ) {
    const vacancy = await this.recruitmentService.publishVacancy(
      toActor(req),
      id,
      body,
    );
    return { success: true, vacancy };
  }

  @Post('vacancies/:id/close')
  async closeVacancy(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const vacancy = await this.recruitmentService.closeVacancy(
      toActor(req),
      id,
    );
    return { success: true, vacancy };
  }
}
