import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { ApprovalActionDto, approvalActionSchema } from './dto/leave.dto';
import { LeaveApprovalService } from './leave-approval.service';

@Controller('leave/approvals')
@UseGuards(AuthGuard, RolesGuard)
@Roles(
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.HR_MANAGER,
  UserRole.HR_EXECUTIVE,
  UserRole.MANAGER,
  UserRole.TEAM_LEAD,
)
export class LeaveApprovalController {
  constructor(private readonly approvalService: LeaveApprovalService) {}

  @Get('pending/count')
  async countPending(@Req() req: AuthenticatedRequest) {
    const count = await this.approvalService.countPendingApprovals(
      req.user!.userId,
      req.user!.role,
    );
    return { success: true, count };
  }

  @Get('pending')
  async listPending(@Req() req: AuthenticatedRequest) {
    const items = await this.approvalService.listPendingApprovals(
      req.user!.userId,
      req.user!.role,
    );
    return { success: true, items };
  }

  @Post(':requestId/action')
  async act(
    @Req() req: AuthenticatedRequest,
    @Param('requestId', ParseUUIDPipe) requestId: string,
    @Body(new ZodValidationPipe(approvalActionSchema)) body: ApprovalActionDto,
  ) {
    const request = await this.approvalService.actOnRequest(
      req.user!.userId,
      req.user!.role,
      requestId,
      body,
    );
    return {
      success: true,
      message: `Leave request ${body.action.toLowerCase().replace(/_/g, ' ')}`,
      request,
    };
  }
}
