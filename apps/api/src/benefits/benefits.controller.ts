import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { BenefitCategory } from '@prisma/client';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { RequirePermissions } from '../auth/permissions.guard';
import { RolesGuard } from '../auth/roles.guard';
import { AccessScopeService } from '../platform/access/access-scope.service';
import { BenefitsService } from './benefits.service';

@Controller('benefits')
@UseGuards(AuthGuard, RolesGuard)
export class BenefitsController {
  constructor(
    private readonly service: BenefitsService,
    private readonly accessScope: AccessScopeService,
  ) {}

  @Get('overview')
  @RequirePermissions('benefits.manage')
  async overview() {
    return { success: true, data: await this.service.getOverview() };
  }

  @Get('plans')
  async plans() {
    return { success: true, data: await this.service.listPlans() };
  }

  @Post('plans')
  @RequirePermissions('benefits.manage')
  async createPlan(
    @Body()
    body: {
      code: string;
      name: string;
      category: BenefitCategory;
      employerContribution?: number;
      employeeContribution?: number;
      coverageLimit?: number;
    },
  ) {
    return { success: true, data: await this.service.createPlan(body) };
  }

  @Get('enrolments')
  async enrolments(@Req() req: AuthenticatedRequest) {
    const perms = await this.accessScope.getUserPermissions(
      req.user!.userId,
      req.user!.role,
    );
    const isHr = Boolean(perms['benefits.manage']);
    return {
      success: true,
      data: await this.service.listEnrolments(isHr ? undefined : req.user!.userId),
    };
  }

  @Post('enrol')
  async enrol(
    @Req() req: AuthenticatedRequest,
    @Body() body: { employeeId?: string; planId: string; effectiveFrom?: string },
  ) {
    return {
      success: true,
      data: await this.service.enrolEmployee(
        body.employeeId ?? req.user!.userId,
        body.planId,
        body.effectiveFrom ?? new Date().toISOString().slice(0, 10),
      ),
    };
  }

  @Post('enrolments/:id/dependants')
  async addDependant(
    @Param('id') id: string,
    @Body() body: { fullName: string; relationship: string; dateOfBirth?: string },
  ) {
    return { success: true, data: await this.service.addDependant(id, body) };
  }

  @Get('claims')
  async claims(@Req() req: AuthenticatedRequest) {
    return {
      success: true,
      data: await this.service.listClaims({
        userId: req.user!.userId,
        role: req.user!.role,
      }),
    };
  }

  @Post('claims')
  async submitClaim(
    @Req() req: AuthenticatedRequest,
    @Body() body: { enrolmentId: string; claimDate: string; amount: number; medicalDetails?: string },
  ) {
    return {
      success: true,
      data: await this.service.submitClaim(req.user!.userId, body),
    };
  }
}
