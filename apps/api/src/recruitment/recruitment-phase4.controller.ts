import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { FastifyRequest } from 'fastify';
import { UserRole } from '@prisma/client';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import {
  AdvanceOfferStatusDto,
  advanceOfferStatusSchema,
  CandidateRespondOfferDto,
  candidateRespondOfferSchema,
  ConfirmJoinedDto,
  confirmJoinedSchema,
  CreateOfferDto,
  createOfferSchema,
  RecordSelectionDecisionDto,
  recordSelectionDecisionSchema,
  ReviseOfferDto,
  reviseOfferSchema,
  UpdateCheckStatusDto,
  updateCheckStatusSchema,
} from './dto/recruitment-phase4.dto';
import { RecruitmentPhase4Service } from './recruitment-phase4.service';
import { RecruitmentActor } from './recruitment.service';

function toActor(req: AuthenticatedRequest): RecruitmentActor {
  return {
    userId: req.user!.userId,
    role: req.user!.role as UserRole,
  };
}

function extractCandidateToken(
  headerToken?: string,
  authHeader?: string,
): string {
  if (headerToken?.trim()) return headerToken.trim();
  if (authHeader?.startsWith('Bearer ')) return authHeader.slice(7).trim();
  return '';
}

@Controller()
export class RecruitmentPhase4Controller {
  constructor(private readonly phase4Service: RecruitmentPhase4Service) {}

  // ─── Selection & Decisions ──────────────────────────────────────────────────

  @Get('recruitment/selection')
  @UseGuards(AuthGuard, RolesGuard)
  async listSelectionDecisions() {
    const decisions = await this.phase4Service.listSelectionDecisions();
    return { success: true, decisions };
  }

  @Post('recruitment/selection')
  @UseGuards(AuthGuard, RolesGuard)
  async recordSelectionDecision(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(recordSelectionDecisionSchema))
    body: RecordSelectionDecisionDto,
  ) {
    const decision = await this.phase4Service.recordSelectionDecision(
      toActor(req),
      body,
    );
    return { success: true, decision };
  }

  // ─── Offers ─────────────────────────────────────────────────────────────────

  @Get('recruitment/offers')
  @UseGuards(AuthGuard, RolesGuard)
  async listOffers() {
    const offers = await this.phase4Service.listOffers();
    return { success: true, offers };
  }

  @Post('recruitment/offers')
  @UseGuards(AuthGuard, RolesGuard)
  async createOffer(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(createOfferSchema)) body: CreateOfferDto,
  ) {
    const offer = await this.phase4Service.createOffer(toActor(req), body);
    return { success: true, offer };
  }

  @Post('recruitment/offers/:id/advance')
  @UseGuards(AuthGuard, RolesGuard)
  async advanceOfferStatus(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(advanceOfferStatusSchema))
    body: AdvanceOfferStatusDto,
  ) {
    const offer = await this.phase4Service.advanceOfferStatus(
      toActor(req),
      id,
      body,
    );
    return { success: true, offer };
  }

  @Post('recruitment/offers/:id/revise')
  @UseGuards(AuthGuard, RolesGuard)
  async reviseOffer(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(reviseOfferSchema)) body: ReviseOfferDto,
  ) {
    const offer = await this.phase4Service.reviseOffer(toActor(req), id, body);
    return { success: true, offer };
  }

  @Post('recruitment/offers/:id/send')
  @UseGuards(AuthGuard, RolesGuard)
  async sendOffer(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const offer = await this.phase4Service.sendOffer(toActor(req), id);
    return { success: true, offer };
  }

  // ─── Candidate Portal Offer Endpoints ───────────────────────────────────────

  @Get('candidate/portal/offers')
  async getCandidateOffers(
    @Headers('x-candidate-token') headerToken?: string,
    @Headers('authorization') authHeader?: string,
  ) {
    const offers = await this.phase4Service.getCandidateOffers(
      extractCandidateToken(headerToken, authHeader),
    );
    return { success: true, offers };
  }

  @Post('candidate/portal/offers/:id/respond')
  async respondToOfferFromPortal(
    @Req() req: FastifyRequest,
    @Headers('x-candidate-token') headerToken: string | undefined,
    @Headers('authorization') authHeader: string | undefined,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(candidateRespondOfferSchema))
    body: CandidateRespondOfferDto,
  ) {
    const offer = await this.phase4Service.respondToOfferFromPortal(
      extractCandidateToken(headerToken, authHeader),
      id,
      body,
      req.ip,
      req.headers['user-agent'],
    );
    return { success: true, offer };
  }

  // ─── Pre-boarding & Day-1 Onboarding Handover ───────────────────────────────

  @Get('recruitment/handovers')
  @UseGuards(AuthGuard, RolesGuard)
  async listHandovers() {
    const handovers = await this.phase4Service.listHandovers();
    return { success: true, handovers };
  }

  @Post('recruitment/handovers/applications/:applicationId/checks')
  @UseGuards(AuthGuard, RolesGuard)
  async updateCheck(
    @Req() req: AuthenticatedRequest,
    @Param('applicationId', ParseUUIDPipe) applicationId: string,
    @Body(new ZodValidationPipe(updateCheckStatusSchema))
    body: UpdateCheckStatusDto,
  ) {
    const check = await this.phase4Service.updatePreEmploymentCheck(
      toActor(req),
      applicationId,
      body,
    );
    return { success: true, check };
  }

  @Post('recruitment/handovers/:id/confirm-joined')
  @UseGuards(AuthGuard, RolesGuard)
  async confirmJoined(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(confirmJoinedSchema)) body: ConfirmJoinedDto,
  ) {
    const handover = await this.phase4Service.confirmJoinedHandover(
      toActor(req),
      id,
      body,
    );
    return { success: true, handover };
  }
}
