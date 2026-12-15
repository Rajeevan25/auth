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
import { RequirePermissions } from '../auth/permissions.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AccessScopeService } from '../platform/access/access-scope.service';
import { PoliciesService } from './policies.service';

@Controller('policies')
@UseGuards(AuthGuard, RolesGuard)
export class PoliciesController {
  constructor(
    private readonly service: PoliciesService,
    private readonly accessScope: AccessScopeService,
  ) {}

  @Get('compliance/overview')
  @RequirePermissions('policies.read')
  async complianceOverview() {
    return { success: true, data: await this.service.getComplianceOverview() };
  }

  @Get('me')
  async myPolicies(@Req() req: AuthenticatedRequest) {
    return { success: true, data: await this.service.getMyPolicies(req.user!.userId) };
  }

  @Get('exceptions')
  async listExceptions(@Req() req: AuthenticatedRequest) {
    const perms = await this.accessScope.getUserPermissions(
      req.user!.userId,
      req.user!.role,
    );
    const isHr = Boolean(perms['policies.read'] || perms['policies.manage']);
    return {
      success: true,
      data: await this.service.listExceptions(isHr ? undefined : req.user!.userId),
    };
  }

  @Post('exceptions')
  async requestException(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      policyId: string;
      departmentId?: string;
      reason: string;
      validUntil?: string;
    },
  ) {
    return {
      success: true,
      data: await this.service.requestException(req.user!.userId, body),
    };
  }

  @Patch('exceptions/:id/review')
  @RequirePermissions('policies.manage')
  async reviewException(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: { status: 'APPROVED' | 'REJECTED'; reviewNote?: string },
  ) {
    return {
      success: true,
      data: await this.service.reviewException(id, req.user!.userId, body),
    };
  }

  @Get()
  async listPolicies(
    @Req() req: AuthenticatedRequest,
    @Query('category') category?: string,
    @Query('status') status?: string,
  ) {
    const perms = await this.accessScope.getUserPermissions(
      req.user!.userId,
      req.user!.role,
    );
    const isHr = Boolean(perms['policies.read'] || perms['policies.manage']);
    return {
      success: true,
      data: await this.service.listPolicies({
        category,
        status,
        publishedOnly: !isHr,
      }),
    };
  }

  @Post()
  @RequirePermissions('policies.read')
  async createPolicy(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      code: string;
      title: string;
      category: string;
      description?: string;
      requiresAck?: boolean;
      reviewCycleDays?: number;
      versionNumber?: string;
      content: string;
      changeSummary?: string;
      effectiveDate?: string;
      publishNow?: boolean;
    },
  ) {
    return {
      success: true,
      data: await this.service.createPolicy(req.user!.userId, body),
    };
  }

  @Get(':id')
  async detail(@Param('id') id: string) {
    return { success: true, data: await this.service.getPolicyDetail(id) };
  }

  @Post(':id/versions')
  @RequirePermissions('policies.read')
  async createVersion(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body()
    body: {
      versionNumber: string;
      content: string;
      changeSummary?: string;
      effectiveDate?: string;
    },
  ) {
    return {
      success: true,
      data: await this.service.createVersion(id, req.user!.userId, body),
    };
  }

  @Post('versions/:versionId/publish')
  @RequirePermissions('policies.manage')
  async publishVersion(
    @Req() req: AuthenticatedRequest,
    @Param('versionId') versionId: string,
    @Body()
    body: { launchCampaign?: boolean; dueDate?: string; targetScope?: string },
  ) {
    return {
      success: true,
      data: await this.service.publishVersion(versionId, req.user!.userId, body),
    };
  }

  @Post('versions/:versionId/acknowledge')
  async acknowledge(
    @Req() req: AuthenticatedRequest,
    @Param('versionId') versionId: string,
    @Body() body: { campaignId?: string; ackStatement?: string },
  ) {
    return {
      success: true,
      data: await this.service.acknowledgeVersion(
        versionId,
        req.user!.userId,
        body ?? {},
        {
          ipAddress: req.ip,
          userAgent: req.headers['user-agent'] as string | undefined,
        },
      ),
    };
  }
}
