import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { CandidatePortalService } from './candidate-portal.service';
import {
  ListPublicVacanciesQueryDto,
  listPublicVacanciesQuerySchema,
  PublicApplyDto,
  publicApplySchema,
  RequestMagicLinkDto,
  requestMagicLinkSchema,
  UpdateCandidatePortalProfileDto,
  updateCandidatePortalProfileSchema,
  WithdrawPortalApplicationDto,
  withdrawPortalApplicationSchema,
} from './dto/recruitment-phase2.dto';

function extractCandidateToken(
  headerToken?: string,
  authHeader?: string,
  queryToken?: string,
): string {
  if (headerToken?.trim()) return headerToken.trim();
  if (authHeader?.startsWith('Bearer ')) return authHeader.slice(7).trim();
  if (queryToken?.trim()) return queryToken.trim();
  return '';
}

@Controller()
export class PublicCareersController {
  constructor(private readonly portalService: CandidatePortalService) {}

  // ─── Public Career Portal ───────────────────────────────────────────────────

  @Get('public/careers/vacancies')
  async listPublicVacancies(
    @Query(new ZodValidationPipe(listPublicVacanciesQuerySchema))
    query: ListPublicVacanciesQueryDto,
  ) {
    const vacancies = await this.portalService.listPublicVacancies(query);
    return { success: true, vacancies };
  }

  @Get('public/careers/vacancies/:slug')
  async getPublicVacancy(@Param('slug') slug: string) {
    const vacancy = await this.portalService.getPublicVacancyBySlug(slug);
    return { success: true, vacancy };
  }

  @Post('public/careers/vacancies/:slug/apply')
  @Throttle({ default: { limit: 10, ttl: 60_000 } })
  async applyToVacancy(
    @Param('slug') slug: string,
    @Body(new ZodValidationPipe(publicApplySchema)) body: PublicApplyDto,
  ) {
    const result = await this.portalService.applyToPublicVacancy(slug, body);
    return { success: true, ...result };
  }

  // ─── Passwordless Candidate Portal ──────────────────────────────────────────

  @Post('candidate/auth/request-link')
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  async requestMagicLink(
    @Body(new ZodValidationPipe(requestMagicLinkSchema))
    body: RequestMagicLinkDto,
  ) {
    const result = await this.portalService.requestMagicLink(body);
    return { success: true, ...result };
  }

  @Get('candidate/portal')
  async getPortalState(
    @Headers('x-candidate-token') headerToken?: string,
    @Headers('authorization') authHeader?: string,
    @Query('token') queryToken?: string,
  ) {
    const token = extractCandidateToken(headerToken, authHeader, queryToken);
    const data = await this.portalService.getPortalState(token);
    return { success: true, ...data };
  }

  @Patch('candidate/portal/profile')
  async updatePortalProfile(
    @Headers('x-candidate-token') headerToken: string | undefined,
    @Headers('authorization') authHeader: string | undefined,
    @Body(new ZodValidationPipe(updateCandidatePortalProfileSchema))
    body: UpdateCandidatePortalProfileDto,
  ) {
    const token = extractCandidateToken(headerToken, authHeader);
    const candidate = await this.portalService.updatePortalProfile(token, body);
    return { success: true, candidate };
  }

  @Post('candidate/portal/applications/:id/withdraw')
  async withdrawApplication(
    @Headers('x-candidate-token') headerToken: string | undefined,
    @Headers('authorization') authHeader: string | undefined,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(withdrawPortalApplicationSchema))
    body: WithdrawPortalApplicationDto,
  ) {
    const token = extractCandidateToken(headerToken, authHeader);
    const application = await this.portalService.withdrawApplication(
      token,
      id,
      body,
    );
    return { success: true, application };
  }
}
