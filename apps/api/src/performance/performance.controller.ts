import {
  Body,
  Controller,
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
import { RolesGuard } from '../auth/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import {
  CreateCycleDto,
  createCycleSchema,
  CreateGoalDto,
  createGoalSchema,
  CreateKpiDto,
  createKpiSchema,
  CreateKpiTemplateDto,
  createKpiTemplateSchema,
  CreateRecognitionDto,
  createRecognitionSchema,
  CreateReviewDto,
  createReviewSchema,
  ListGoalsQueryDto,
  listGoalsQuerySchema,
  ListKpisQueryDto,
  listKpisQuerySchema,
  RecordKpiEntryDto,
  recordKpiEntrySchema,
  RequestFeedbackDto,
  requestFeedbackSchema,
  SubmitFeedbackDto,
  submitFeedbackSchema,
  SubmitManagerReviewDto,
  submitManagerReviewSchema,
  SubmitSelfAssessmentDto,
  submitSelfAssessmentSchema,
  UpdateCycleDto,
  updateCycleSchema,
  UpdateGoalDto,
  updateGoalSchema,
  UpdateKpiDto,
  updateKpiSchema,
  CreateCompetencyDto,
  createCompetencySchema,
  AssessCompetencyDto,
  assessCompetencySchema,
  CreateDevelopmentPlanDto,
  createDevelopmentPlanSchema,
  CreateDevelopmentActionDto,
  createDevelopmentActionSchema,
  UpdateDevelopmentActionDto,
  updateDevelopmentActionSchema,
  CreatePipDto,
  createPipSchema,
  CreatePipCheckInDto,
  createPipCheckInSchema,
  UpdatePipStatusDto,
  updatePipStatusSchema,
  CalibrateReviewDto,
  calibrateReviewSchema,
} from './dto/performance.dto';
import { PerformanceActor, PerformanceService } from './performance.service';
import { KpiSyncService } from './kpi-sync.service';

function toActor(req: AuthenticatedRequest): PerformanceActor {
  return {
    userId: req.user!.userId,
    role: req.user!.role as UserRole,
  };
}

@Controller('performance')
@UseGuards(AuthGuard, RolesGuard)
export class PerformanceController {
  constructor(
    private readonly performanceService: PerformanceService,
    private readonly kpiSyncService: KpiSyncService,
  ) {}

  @Get('overview')
  async getOverview(
    @Query('cycleId') cycleId: string | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    const overview = await this.performanceService.getOverview(
      toActor(req),
      cycleId,
    );
    return { success: true, overview };
  }

  // ─── Cycles ─────────────────────────────────────────────────────────────────
  @Get('cycles')
  async listCycles() {
    const cycles = await this.performanceService.listCycles();
    return { success: true, cycles };
  }

  @Post('cycles')
  async createCycle(
    @Body(new ZodValidationPipe(createCycleSchema)) body: CreateCycleDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const cycle = await this.performanceService.createCycle(body, toActor(req));
    return { success: true, message: 'Performance cycle created', cycle };
  }

  @Patch('cycles/:id')
  async updateCycle(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateCycleSchema)) body: UpdateCycleDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const cycle = await this.performanceService.updateCycle(
      id,
      body,
      toActor(req),
    );
    return { success: true, message: 'Performance cycle updated', cycle };
  }

  // ─── Goals ──────────────────────────────────────────────────────────────────
  @Get('goals')
  async listGoals(
    @Query(new ZodValidationPipe(listGoalsQuerySchema))
    query: ListGoalsQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const goals = await this.performanceService.listGoals(query, toActor(req));
    return { success: true, goals };
  }

  @Post('goals')
  async createGoal(
    @Body(new ZodValidationPipe(createGoalSchema)) body: CreateGoalDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const goal = await this.performanceService.createGoal(body, toActor(req));
    return { success: true, message: 'Goal created', goal };
  }

  @Patch('goals/:id')
  async updateGoal(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateGoalSchema)) body: UpdateGoalDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const goal = await this.performanceService.updateGoal(
      id,
      body,
      toActor(req),
    );
    return { success: true, message: 'Goal updated', goal };
  }

  @Get('goals/:id/alignment')
  async getGoalAlignment(@Param('id', ParseUUIDPipe) id: string) {
    const goal = await this.performanceService.getGoalAlignment(id);
    return { success: true, goal };
  }

  // ─── KPIs ───────────────────────────────────────────────────────────────────
  @Get('kpis')
  async listKpis(
    @Query(new ZodValidationPipe(listKpisQuerySchema)) query: ListKpisQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const kpis = await this.performanceService.listKpis(query, toActor(req));
    return { success: true, kpis };
  }

  @Post('kpis')
  async createKpi(
    @Body(new ZodValidationPipe(createKpiSchema)) body: CreateKpiDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const kpi = await this.performanceService.createKpi(body, toActor(req));
    return { success: true, message: 'KPI created', kpi };
  }

  @Patch('kpis/:id')
  async updateKpi(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateKpiSchema)) body: UpdateKpiDto,
  ) {
    const kpi = await this.performanceService.updateKpi(id, body);
    return { success: true, message: 'KPI updated', kpi };
  }

  @Post('kpis/:id/entries')
  async recordKpiEntry(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(recordKpiEntrySchema)) body: RecordKpiEntryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const entry = await this.performanceService.recordKpiEntry(
      id,
      body,
      toActor(req),
    );
    return { success: true, message: 'KPI value recorded', entry };
  }

  // ─── KPI Role Templates ─────────────────────────────────────────────────────
  @Get('kpi-templates')
  async listKpiTemplates(@Query('designationId') designationId?: string) {
    const templates =
      await this.performanceService.listKpiTemplates(designationId);
    return { success: true, templates };
  }

  @Post('kpi-templates')
  async createKpiTemplate(
    @Body(new ZodValidationPipe(createKpiTemplateSchema))
    body: CreateKpiTemplateDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const template = await this.performanceService.createKpiTemplate(
      body,
      toActor(req),
    );
    return { success: true, message: 'KPI template created', template };
  }

  // ─── Phase 2: 8-Dimension Reviews ───────────────────────────────────────────
  @Get('reviews')
  async listReviews(
    @Query('cycleId') cycleId: string | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    const reviews = await this.performanceService.listReviews(
      toActor(req),
      cycleId,
    );
    return { success: true, reviews };
  }

  @Post('reviews')
  async createOrGetReview(
    @Body(new ZodValidationPipe(createReviewSchema)) body: CreateReviewDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const review = await this.performanceService.createOrGetReview(
      body,
      toActor(req),
    );
    return { success: true, review };
  }

  @Post('reviews/:id/self-assessment')
  async submitSelfAssessment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(submitSelfAssessmentSchema))
    body: SubmitSelfAssessmentDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const review = await this.performanceService.submitSelfAssessment(
      id,
      body,
      toActor(req),
    );
    return { success: true, message: 'Self-assessment submitted', review };
  }

  @Post('reviews/:id/manager-review')
  async submitManagerReview(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(submitManagerReviewSchema))
    body: SubmitManagerReviewDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const review = await this.performanceService.submitManagerReview(
      id,
      body,
      toActor(req),
    );
    return { success: true, message: 'Manager review submitted', review };
  }

  @Post('reviews/:id/acknowledge')
  async acknowledgeReview(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const review = await this.performanceService.acknowledgeReview(
      id,
      toActor(req),
    );
    return { success: true, message: 'Review acknowledged', review };
  }

  // ─── Phase 2: 360° Feedback ─────────────────────────────────────────────────
  @Get('feedback')
  async listFeedback(@Req() req: AuthenticatedRequest) {
    const requests = await this.performanceService.listFeedbackRequests(
      toActor(req),
    );
    return { success: true, requests };
  }

  @Post('feedback/requests')
  async requestFeedback(
    @Body(new ZodValidationPipe(requestFeedbackSchema))
    body: RequestFeedbackDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const request = await this.performanceService.requestFeedback(
      body,
      toActor(req),
    );
    return { success: true, message: '360 feedback requested', request };
  }

  @Post('feedback/requests/:id/submit')
  async submitFeedback(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(submitFeedbackSchema)) body: SubmitFeedbackDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const response = await this.performanceService.submitFeedback(
      id,
      body,
      toActor(req),
    );
    return { success: true, message: 'Feedback submitted', response };
  }

  // ─── Phase 2: Recognition ───────────────────────────────────────────────────
  @Get('recognitions')
  async listRecognitions(@Req() req: AuthenticatedRequest) {
    const recognitions = await this.performanceService.listRecognitions(
      toActor(req),
    );
    return { success: true, recognitions };
  }

  @Post('recognitions')
  async giveRecognition(
    @Body(new ZodValidationPipe(createRecognitionSchema))
    body: CreateRecognitionDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const recognition = await this.performanceService.giveRecognition(
      body,
      toActor(req),
    );
    return { success: true, message: 'Recognition sent', recognition };
  }

  // ─── Phase 3: Live KPI Auto-Sync & Role Dashboards ──────────────────────────
  @Post('kpis/sync')
  async syncKpis(
    @Query('kpiId') kpiId: string | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    const result = await this.kpiSyncService.syncKpis(req.user!.userId, kpiId);
    await this.performanceService.recalculateGoals(result.touchedGoalIds);
    return {
      success: true,
      message: `Synced ${result.syncedCount} live KPI(s)`,
      syncedCount: result.syncedCount,
    };
  }

  @Get('dashboards/:perspective')
  async getRoleDashboard(
    @Param('perspective')
    perspective:
      | 'EMPLOYEE'
      | 'TEAM_HEAD'
      | 'PROJECT_MANAGER'
      | 'DEPARTMENT_HEAD'
      | 'COMPANY_EXEC',
    @Req() req: AuthenticatedRequest,
  ) {
    const dashboard = await this.performanceService.getRoleDashboard(
      perspective,
      toActor(req),
    );
    return { success: true, dashboard };
  }

  // ─── Phase 4: Competencies, Development Plans, PIP, Calibration & Analytics ─
  @Get('competencies')
  async listCompetencies(
    @Query('userId') userId: string | undefined,
    @Req() req: AuthenticatedRequest,
  ) {
    const competencies = await this.performanceService.listCompetencies(
      toActor(req),
      userId,
    );
    return { success: true, competencies };
  }

  @Post('competencies')
  async createCompetency(
    @Body(new ZodValidationPipe(createCompetencySchema))
    body: CreateCompetencyDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const competency = await this.performanceService.createCompetency(
      body,
      toActor(req),
    );
    return { success: true, competency };
  }

  @Post('competencies/assess')
  async assessCompetency(
    @Body(new ZodValidationPipe(assessCompetencySchema))
    body: AssessCompetencyDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const score = await this.performanceService.assessCompetency(
      body,
      toActor(req),
    );
    return { success: true, score };
  }

  @Get('development-plans')
  async listDevelopmentPlans(@Req() req: AuthenticatedRequest) {
    const plans = await this.performanceService.listDevelopmentPlans(
      toActor(req),
    );
    return { success: true, plans };
  }

  @Post('development-plans')
  async createDevelopmentPlan(
    @Body(new ZodValidationPipe(createDevelopmentPlanSchema))
    body: CreateDevelopmentPlanDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const plan = await this.performanceService.createDevelopmentPlan(
      body,
      toActor(req),
    );
    return { success: true, plan };
  }

  @Post('development-plans/:id/actions')
  async addDevelopmentAction(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(createDevelopmentActionSchema))
    body: CreateDevelopmentActionDto,
  ) {
    const action = await this.performanceService.addDevelopmentAction(id, body);
    return { success: true, action };
  }

  @Patch('development-actions/:id')
  async updateDevelopmentAction(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateDevelopmentActionSchema))
    body: UpdateDevelopmentActionDto,
  ) {
    const action = await this.performanceService.updateDevelopmentAction(
      id,
      body,
    );
    return { success: true, action };
  }

  @Get('pips')
  async listPips(@Req() req: AuthenticatedRequest) {
    const pips = await this.performanceService.listPips(toActor(req));
    return { success: true, pips };
  }

  @Post('pips')
  async createPip(
    @Body(new ZodValidationPipe(createPipSchema)) body: CreatePipDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const pip = await this.performanceService.createPip(body, toActor(req));
    return { success: true, pip };
  }

  @Post('pips/:id/check-ins')
  async addPipCheckIn(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(createPipCheckInSchema))
    body: CreatePipCheckInDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const checkIn = await this.performanceService.addPipCheckIn(
      id,
      body,
      toActor(req),
    );
    return { success: true, checkIn };
  }

  @Patch('pips/:id')
  async updatePipStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updatePipStatusSchema))
    body: UpdatePipStatusDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const pip = await this.performanceService.updatePipStatus(
      id,
      body,
      toActor(req),
    );
    return { success: true, pip };
  }

  @Patch('reviews/:id/calibrate')
  async calibrateReview(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(calibrateReviewSchema))
    body: CalibrateReviewDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const review = await this.performanceService.calibrateReview(
      id,
      body,
      toActor(req),
    );
    return { success: true, review };
  }

  @Get('analytics')
  async getAnalytics(@Req() req: AuthenticatedRequest) {
    const analytics = await this.performanceService.getAnalytics(toActor(req));
    return { success: true, analytics };
  }
}
