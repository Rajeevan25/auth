import { Body, Controller, Get, Post, Req, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { z } from 'zod';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { LeaveExtensionsService } from './leave-extensions.service';

const encashRequestSchema = z.object({
  leaveTypeId: z.string().uuid(),
  year: z.number().int().min(2020).max(2100),
  daysRequested: z.number().positive(),
});

const compOffSchema = z.object({
  employeeId: z.string().uuid(),
  workDate: z.string().min(8),
  hoursWorked: z.number().positive(),
  daysCredited: z.number().positive(),
  expiryDays: z.number().int().positive().optional(),
  reason: z.string().min(3).max(500),
});

@Controller('leave-extensions')
@UseGuards(AuthGuard, RolesGuard)
export class LeaveExtensionsController {
  constructor(private readonly service: LeaveExtensionsService) {}

  @Get('encashment-policies')
  async encashmentPolicies() {
    const data = await this.service.listEncashmentPolicies();
    return { success: true, data };
  }

  @Post('encashment-policies')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER)
  async upsertPolicy(@Body() body: {
    legalEntityId?: string;
    leaveTypeId: string;
    minDays?: number;
    maxDaysPerYear?: number;
    allowEmployeeApply?: boolean;
    encashOnExit?: boolean;
    dailyRateDivisor?: number;
  }) {
    const data = await this.service.upsertEncashmentPolicy(body);
    return { success: true, data };
  }

  @Post('encashment-requests')
  async requestEncashment(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(encashRequestSchema)) body: z.infer<typeof encashRequestSchema>,
  ) {
    const data = await this.service.requestEncashment(req.user!.userId, body, req.ip);
    return { success: true, data };
  }

  @Get('comp-off/me')
  async myCompOffs(@Req() req: AuthenticatedRequest) {
    const data = await this.service.listCompOffs(req.user!.userId);
    return { success: true, data };
  }

  @Post('comp-off')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.HR_EXECUTIVE, UserRole.MANAGER)
  async grantCompOff(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(compOffSchema)) body: z.infer<typeof compOffSchema>,
  ) {
    const data = await this.service.grantCompOff(req.user!.userId, body);
    return { success: true, data };
  }

  @Get('sandwich-rules')
  async sandwichRules() {
    const data = await this.service.listSandwichRules();
    return { success: true, data };
  }

  @Post('sandwich-rules')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER)
  async upsertSandwich(@Body() body: {
    legalEntityId?: string;
    leaveTypeId: string;
    countWeekends: boolean;
    countHolidays: boolean;
    requireBothSidesOff?: boolean;
  }) {
    const data = await this.service.upsertSandwichRule(body);
    return { success: true, data };
  }
}
