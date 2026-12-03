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
  Res,
  UseGuards,
} from '@nestjs/common';
import { FastifyReply } from 'fastify';
import { UserRole } from '@prisma/client';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import {
  CreateApplicationDto,
  createApplicationSchema,
  CreateCandidateDto,
  createCandidateSchema,
  CreateCommunicationTemplateDto,
  createCommunicationTemplateSchema,
  CreatePipelineTemplateDto,
  createPipelineTemplateSchema,
  ListApplicationsQueryDto,
  listApplicationsQuerySchema,
  ListCandidatesQueryDto,
  listCandidatesQuerySchema,
  MoveApplicationStageDto,
  moveApplicationStageSchema,
  SendCommunicationDto,
  sendCommunicationSchema,
  UpdateApplicationScreeningDto,
  updateApplicationScreeningSchema,
  UpdateCandidateDto,
  updateCandidateSchema,
} from './dto/recruitment-phase2.dto';
import { RecruitmentPhase2Service } from './recruitment-phase2.service';
import { RecruitmentActor } from './recruitment.service';

function toActor(req: AuthenticatedRequest): RecruitmentActor {
  return {
    userId: req.user!.userId,
    role: req.user!.role as UserRole,
  };
}

@Controller('recruitment')
@UseGuards(AuthGuard, RolesGuard)
export class RecruitmentPhase2Controller {
  constructor(private readonly phase2Service: RecruitmentPhase2Service) {}

  // ─── Pipeline Templates ─────────────────────────────────────────────────────

  @Get('pipelines')
  async listPipelineTemplates() {
    const pipelines = await this.phase2Service.listPipelineTemplates();
    return { success: true, pipelines };
  }

  @Post('pipelines')
  async createPipelineTemplate(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(createPipelineTemplateSchema))
    body: CreatePipelineTemplateDto,
  ) {
    const pipeline = await this.phase2Service.createPipelineTemplate(
      toActor(req),
      body,
    );
    return { success: true, pipeline };
  }

  // ─── Candidates ─────────────────────────────────────────────────────────────

  @Get('candidates')
  async listCandidates(
    @Req() req: AuthenticatedRequest,
    @Query(new ZodValidationPipe(listCandidatesQuerySchema))
    query: ListCandidatesQueryDto,
  ) {
    const candidates = await this.phase2Service.listCandidates(
      toActor(req),
      query,
    );
    return { success: true, candidates };
  }

  @Get('candidates/:id')
  async getCandidate(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const candidate = await this.phase2Service.getCandidate(toActor(req), id);
    return { success: true, candidate };
  }

  @Post('candidates')
  async createCandidate(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(createCandidateSchema))
    body: CreateCandidateDto,
  ) {
    const candidate = await this.phase2Service.createCandidate(
      toActor(req),
      body,
    );
    return { success: true, candidate };
  }

  @Patch('candidates/:id')
  async updateCandidate(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateCandidateSchema))
    body: UpdateCandidateDto,
  ) {
    const candidate = await this.phase2Service.updateCandidate(
      toActor(req),
      id,
      body,
    );
    return { success: true, candidate };
  }

  @Get('documents/:id/download')
  async downloadDocument(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Res() reply: FastifyReply,
  ) {
    const { doc, buffer } = await this.phase2Service.downloadDocument(
      toActor(req),
      id,
    );
    reply
      .header('Content-Type', doc.mimeType)
      .header(
        'Content-Disposition',
        `attachment; filename="${encodeURIComponent(doc.fileName)}"`,
      )
      .send(buffer);
  }

  // ─── Applications ───────────────────────────────────────────────────────────

  @Get('applications')
  async listApplications(
    @Req() req: AuthenticatedRequest,
    @Query(new ZodValidationPipe(listApplicationsQuerySchema))
    query: ListApplicationsQueryDto,
  ) {
    const applications = await this.phase2Service.listApplications(
      toActor(req),
      query,
    );
    return { success: true, applications };
  }

  @Post('applications')
  async createApplication(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(createApplicationSchema))
    body: CreateApplicationDto,
  ) {
    const application = await this.phase2Service.createApplication(
      toActor(req),
      body,
    );
    return { success: true, application };
  }

  @Post('applications/:id/move-stage')
  async moveApplicationStage(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(moveApplicationStageSchema))
    body: MoveApplicationStageDto,
  ) {
    const application = await this.phase2Service.moveApplicationStage(
      toActor(req),
      id,
      body,
    );
    return { success: true, application };
  }

  @Patch('applications/:id/screening')
  async updateApplicationScreening(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateApplicationScreeningSchema))
    body: UpdateApplicationScreeningDto,
  ) {
    const application = await this.phase2Service.updateApplicationScreening(
      toActor(req),
      id,
      body,
    );
    return { success: true, application };
  }

  // ─── Communications ─────────────────────────────────────────────────────────

  @Get('communications/templates')
  async listCommunicationTemplates() {
    const templates = await this.phase2Service.listCommunicationTemplates();
    return { success: true, templates };
  }

  @Post('communications/templates')
  async createCommunicationTemplate(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(createCommunicationTemplateSchema))
    body: CreateCommunicationTemplateDto,
  ) {
    const template = await this.phase2Service.createCommunicationTemplate(
      toActor(req),
      body,
    );
    return { success: true, template };
  }

  @Get('communications/logs')
  async listCommunicationLogs(
    @Query('candidateId') candidateId?: string,
    @Query('applicationId') applicationId?: string,
  ) {
    const logs = await this.phase2Service.listCommunicationLogs(
      candidateId,
      applicationId,
    );
    return { success: true, logs };
  }

  @Post('communications/send')
  async sendCommunication(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(sendCommunicationSchema))
    body: SendCommunicationDto,
  ) {
    const log = await this.phase2Service.sendCommunication(toActor(req), body);
    return { success: true, log };
  }
}
