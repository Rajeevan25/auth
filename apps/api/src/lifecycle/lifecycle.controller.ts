import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import {
  EntitySettlementMode,
  LifecycleEventStatus,
  LifecycleEventType,
  ServiceContinuityMode,
  UserRole,
} from '@prisma/client';
import { z } from 'zod';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { LifecycleApplierService } from './lifecycle-applier.service';
import { LifecycleService } from './lifecycle.service';

const createEventSchema = z.object({
  employeeId: z.string().uuid(),
  eventType: z.nativeEnum(LifecycleEventType),
  effectiveDate: z.string().min(8),
  endDate: z.string().min(8).optional(),
  proposed: z.record(z.unknown()),
  reason: z.string().max(1000).optional(),
  justification: z.string().max(2000).optional(),
  attachmentIds: z.array(z.string().uuid()).optional(),
  salaryStructureId: z.string().uuid().optional(),
  serviceContinuity: z.nativeEnum(ServiceContinuityMode).optional(),
  settlementMode: z.nativeEnum(EntitySettlementMode).optional(),
});

@Controller('lifecycle')
@UseGuards(AuthGuard, RolesGuard)
export class LifecycleController {
  constructor(
    private readonly lifecycleService: LifecycleService,
    private readonly applier: LifecycleApplierService,
  ) {}

  @Get('employees/:id/records')
  async getRecords(@Param('id') id: string, @Query('asOf') asOf?: string) {
    const data = await this.lifecycleService.getEmployeeRecords(
      id,
      asOf ? new Date(asOf) : undefined,
    );
    return { success: true, data };
  }

  @Get('employees/:id/timeline')
  async getTimeline(@Param('id') id: string) {
    const data = await this.lifecycleService.getEmployeeTimeline(id);
    return { success: true, data };
  }

  @Get('events')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.HR_EXECUTIVE)
  async listEvents(
    @Query('employeeId') employeeId?: string,
    @Query('legalEntityId') legalEntityId?: string,
    @Query('eventType') eventType?: LifecycleEventType,
    @Query('status') status?: LifecycleEventStatus,
    @Query('futureOnly') futureOnly?: string,
  ) {
    const data = await this.lifecycleService.listEvents({
      employeeId,
      legalEntityId,
      eventType,
      status,
      futureOnly: futureOnly === 'true',
    });
    return { success: true, data };
  }

  @Post('events')
  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.ADMIN,
    UserRole.HR_MANAGER,
    UserRole.HR_EXECUTIVE,
    UserRole.MANAGER,
  )
  async createEvent(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(createEventSchema)) body: z.infer<typeof createEventSchema>,
  ) {
    const data = await this.lifecycleService.createEvent(req.user!.userId, {
      ...body,
      proposed: body.proposed as Record<string, never>,
    });
    return { success: true, data };
  }

  @Post('events/:id/submit')
  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.ADMIN,
    UserRole.HR_MANAGER,
    UserRole.HR_EXECUTIVE,
    UserRole.MANAGER,
  )
  async submitEvent(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    const data = await this.lifecycleService.submitEvent(id, req.user!.userId, req.ip);
    return { success: true, data };
  }

  @Post('events/:id/cancel')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.HR_EXECUTIVE)
  async cancelEvent(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    const data = await this.lifecycleService.cancelEvent(id, req.user!.userId);
    return { success: true, data };
  }

  @Post('events/:id/apply')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER)
  async retryApply(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    const data = await this.applier.applyEvent(id, req.user!.userId);
    return { success: true, data };
  }
}
