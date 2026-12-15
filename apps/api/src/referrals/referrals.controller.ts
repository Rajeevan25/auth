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
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { RequireAnyPermission, RequirePermissions } from '../auth/permissions.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AccessScopeService } from '../platform/access/access-scope.service';
import { ReferralsService } from './referrals.service';

@Controller('referrals')
@UseGuards(AuthGuard, RolesGuard)
export class ReferralsController {
  constructor(
    private readonly service: ReferralsService,
    private readonly accessScope: AccessScopeService,
  ) {}

  @Get('campaigns')
  async campaigns(@Query('all') all?: string) {
    return {
      success: true,
      data: await this.service.listCampaigns(all !== 'true'),
    };
  }

  @Post('campaigns')
  @RequirePermissions('referrals.manage')
  async createCampaign(
    @Body()
    body: {
      code: string;
      title: string;
      description?: string;
      bonusAmount: number;
      currency?: string;
      retentionDays?: number;
      startsAt?: string;
      endsAt?: string;
    },
  ) {
    return { success: true, data: await this.service.createCampaign(body) };
  }

  @Get('leaderboard')
  async leaderboard() {
    return { success: true, data: await this.service.getLeaderboard() };
  }

  @Get()
  async list(@Req() req: AuthenticatedRequest, @Query('scope') scope?: string) {
    const perms = await this.accessScope.getUserPermissions(
      req.user!.userId,
      req.user!.role,
    );
    const isHrOrRecruiter = Boolean(
      perms['referrals.manage'] || perms['recruitment.read'],
    );

    return {
      success: true,
      data: await this.service.listReferrals(
        scope === 'all' && isHrOrRecruiter ? undefined : req.user!.userId,
      ),
    };
  }

  @Post()
  async submit(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      campaignId?: string;
      vacancyId?: string;
      positionTitle: string;
      candidateName: string;
      candidateEmail: string;
      candidatePhone?: string;
      relationship?: string;
      consentConfirmed: boolean;
      notes?: string;
    },
  ) {
    return {
      success: true,
      data: await this.service.submitReferral(req.user!.userId, body),
    };
  }

  @Patch(':id/status')
  @RequireAnyPermission('referrals.manage', 'recruitment.manage')
  async updateStatus(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: { status: string; bonusAmount?: number },
  ) {
    return {
      success: true,
      data: await this.service.updateStatus(id, req.user!.userId, body),
    };
  }
}
