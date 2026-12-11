import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { AuthGuard, AuthenticatedRequest } from '../../auth/auth.guard';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { ApprovalsService } from './approvals.service';

const actSchema = z.object({
  action: z.enum(['APPROVED', 'REJECTED', 'RETURNED']),
  comment: z.string().max(2000).optional(),
});

const withdrawSchema = z.object({
  comment: z.string().max(2000).optional(),
});

@Controller('approvals')
@UseGuards(AuthGuard)
export class ApprovalsController {
  constructor(private readonly approvalsService: ApprovalsService) {}

  @Get('inbox')
  async getInbox(@Req() req: AuthenticatedRequest) {
    const data = await this.approvalsService.getInbox(req.user!.userId);
    return { success: true, data };
  }

  @Get('instances/:id')
  async getInstance(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    const data = await this.approvalsService.getInstanceById(id, {
      userId: req.user!.userId,
      role: req.user!.role,
    });
    return { success: true, data };
  }

  @Post('tasks/:id/act')
  async act(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(actSchema)) body: z.infer<typeof actSchema>,
  ) {
    const data = await this.approvalsService.act({
      taskId: id,
      actorId: req.user!.userId,
      action: body.action,
      comment: body.comment,
      ipAddress: req.ip,
    });
    return { success: true, data };
  }

  @Post('instances/:id/withdraw')
  async withdraw(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(withdrawSchema)) body: z.infer<typeof withdrawSchema>,
  ) {
    const data = await this.approvalsService.withdraw({
      instanceId: id,
      actorId: req.user!.userId,
      comment: body.comment,
      ipAddress: req.ip,
    });
    return { success: true, data };
  }
}
