import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { BenefitCategory, UserRole } from '@prisma/client';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { BenefitsService } from './benefits.service';

@Controller('benefits')
@UseGuards(AuthGuard, RolesGuard)
export class BenefitsController {
  constructor(private readonly service: BenefitsService) {}

  @Get('overview')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.HR_EXECUTIVE)
  async overview() {
    return { success: true, data: await this.service.getOverview() };
  }

  @Get('plans')
  async plans() {
    return { success: true, data: await this.service.listPlans() };
  }

  @Post('plans')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER)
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
    const isHr = (
      [UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.HR_EXECUTIVE] as string[]
    ).includes(req.user!.role);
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
