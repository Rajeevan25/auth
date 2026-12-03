import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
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
  CancelInterviewDto,
  cancelInterviewSchema,
  CreateEvaluationTemplateDto,
  createEvaluationTemplateSchema,
  CreateInterviewerDto,
  createInterviewerSchema,
  CreateQuestionDto,
  createQuestionSchema,
  ListInterviewsQueryDto,
  listInterviewsQuerySchema,
  ListQuestionsQueryDto,
  listQuestionsQuerySchema,
  RescheduleInterviewDto,
  rescheduleInterviewSchema,
  ScheduleInterviewDto,
  scheduleInterviewSchema,
  SubmitEvaluationDto,
  submitEvaluationSchema,
  UpsertPlatformConfigDto,
  upsertPlatformConfigSchema,
} from './dto/recruitment-phase3.dto';
import { RecruitmentPhase3Service } from './recruitment-phase3.service';
import { RecruitmentActor } from './recruitment.service';

function toActor(req: AuthenticatedRequest): RecruitmentActor {
  return {
    userId: req.user!.userId,
    role: req.user!.role as UserRole,
  };
}

@Controller()
export class RecruitmentPhase3Controller {
  constructor(private readonly phase3Service: RecruitmentPhase3Service) {}

  // ─── Interviewers ───────────────────────────────────────────────────────────

  @Get('recruitment/interviewers')
  @UseGuards(AuthGuard, RolesGuard)
  async listInterviewers() {
    const interviewers = await this.phase3Service.listInterviewers();
    return { success: true, interviewers };
  }

  @Post('recruitment/interviewers')
  @UseGuards(AuthGuard, RolesGuard)
  async createInterviewer(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(createInterviewerSchema))
    body: CreateInterviewerDto,
  ) {
    const interviewer = await this.phase3Service.createInterviewer(
      toActor(req),
      body,
    );
    return { success: true, interviewer };
  }

  // ─── Platforms ──────────────────────────────────────────────────────────────

  @Get('recruitment/platforms')
  @UseGuards(AuthGuard, RolesGuard)
  async listPlatforms() {
    const platforms = await this.phase3Service.listPlatforms();
    return { success: true, platforms };
  }

  @Put('recruitment/platforms')
  @UseGuards(AuthGuard, RolesGuard)
  async upsertPlatform(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(upsertPlatformConfigSchema))
    body: UpsertPlatformConfigDto,
  ) {
    const platform = await this.phase3Service.upsertPlatform(
      toActor(req),
      body,
    );
    return { success: true, platform };
  }

  // ─── Evaluation Templates ───────────────────────────────────────────────────

  @Get('recruitment/evaluation-templates')
  @UseGuards(AuthGuard, RolesGuard)
  async listEvaluationTemplates() {
    const templates = await this.phase3Service.listEvaluationTemplates();
    return { success: true, templates };
  }

  @Post('recruitment/evaluation-templates')
  @UseGuards(AuthGuard, RolesGuard)
  async createEvaluationTemplate(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(createEvaluationTemplateSchema))
    body: CreateEvaluationTemplateDto,
  ) {
    const template = await this.phase3Service.createEvaluationTemplate(
      toActor(req),
      body,
    );
    return { success: true, template };
  }

  // ─── Interviews & Evaluations ───────────────────────────────────────────────

  @Get('recruitment/interviews')
  @UseGuards(AuthGuard, RolesGuard)
  async listInterviews(
    @Req() req: AuthenticatedRequest,
    @Query(new ZodValidationPipe(listInterviewsQuerySchema))
    query: ListInterviewsQueryDto,
  ) {
    const interviews = await this.phase3Service.listInterviews(
      toActor(req),
      query,
    );
    return { success: true, interviews };
  }

  @Post('recruitment/interviews')
  @UseGuards(AuthGuard, RolesGuard)
  async scheduleInterview(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(scheduleInterviewSchema))
    body: ScheduleInterviewDto,
  ) {
    const interview = await this.phase3Service.scheduleInterview(
      toActor(req),
      body,
    );
    return { success: true, interview };
  }

  @Post('recruitment/interviews/:id/reschedule')
  @UseGuards(AuthGuard, RolesGuard)
  async rescheduleInterview(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(rescheduleInterviewSchema))
    body: RescheduleInterviewDto,
  ) {
    const interview = await this.phase3Service.rescheduleInterview(
      toActor(req),
      id,
      body,
    );
    return { success: true, interview };
  }

  @Post('recruitment/interviews/:id/cancel')
  @UseGuards(AuthGuard, RolesGuard)
  async cancelInterview(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(cancelInterviewSchema))
    body: CancelInterviewDto,
  ) {
    const interview = await this.phase3Service.cancelInterview(
      toActor(req),
      id,
      body,
    );
    return { success: true, interview };
  }

  @Post('recruitment/interviews/:id/evaluations')
  @UseGuards(AuthGuard, RolesGuard)
  async submitEvaluation(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(submitEvaluationSchema))
    body: SubmitEvaluationDto,
  ) {
    const evaluation = await this.phase3Service.submitEvaluation(
      toActor(req),
      id,
      body,
    );
    return { success: true, evaluation };
  }

  // ─── External Interviewer Token Endpoints ───────────────────────────────────

  @Get('external-interviewer/interview')
  async getExternalInterview(
    @Headers('x-external-token') headerToken?: string,
    @Query('token') queryToken?: string,
  ) {
    const assignment = await this.phase3Service.getExternalInterviewByToken(
      headerToken || queryToken || '',
    );
    return { success: true, assignment };
  }

  @Post('external-interviewer/evaluation')
  async submitExternalEvaluation(
    @Headers('x-external-token') headerToken: string | undefined,
    @Query('token') queryToken: string | undefined,
    @Body(new ZodValidationPipe(submitEvaluationSchema))
    body: SubmitEvaluationDto,
  ) {
    const evaluation = await this.phase3Service.submitExternalEvaluation(
      headerToken || queryToken || '',
      body,
    );
    return { success: true, evaluation };
  }

  // ─── Question Bank ──────────────────────────────────────────────────────────

  @Get('recruitment/questions')
  @UseGuards(AuthGuard, RolesGuard)
  async listQuestions(
    @Req() req: AuthenticatedRequest,
    @Query(new ZodValidationPipe(listQuestionsQuerySchema))
    query: ListQuestionsQueryDto,
  ) {
    const questions = await this.phase3Service.listQuestions(
      toActor(req),
      query,
    );
    return { success: true, questions };
  }

  @Post('recruitment/questions')
  @UseGuards(AuthGuard, RolesGuard)
  async createQuestion(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(createQuestionSchema))
    body: CreateQuestionDto,
  ) {
    const question = await this.phase3Service.createQuestion(
      toActor(req),
      body,
    );
    return { success: true, question };
  }
}
