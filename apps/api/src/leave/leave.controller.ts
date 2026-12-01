import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import {
  CalculateDaysDto,
  calculateDaysSchema,
  CreateLeaveRequestDto,
  createLeaveRequestSchema,
  ListLeaveRequestsQueryDto,
  listLeaveRequestsQuerySchema,
  UpdateLeaveRequestDto,
  updateLeaveRequestSchema,
} from './dto/leave.dto';
import { LeaveService } from './leave.service';

@Controller('leave')
@UseGuards(AuthGuard, RolesGuard)
export class LeaveController {
  constructor(private readonly leaveService: LeaveService) {}

  @Get('dashboard')
  async getDashboard(
    @Req() req: AuthenticatedRequest,
    @Query('year') year?: string,
  ) {
    const parsedYear = year ? Number(year) : undefined;
    const data = await this.leaveService.getDashboard(req.user!.userId, parsedYear);
    return { success: true, ...data };
  }

  @Get('balances')
  async getBalances(
    @Req() req: AuthenticatedRequest,
    @Query('year') year?: string,
  ) {
    const parsedYear = year ? Number(year) : undefined;
    const data = await this.leaveService.getBalances(req.user!.userId, parsedYear);
    return { success: true, ...data };
  }

  @Get('policies')
  async getPolicies() {
    const data = await this.leaveService.getPolicies();
    return { success: true, ...data };
  }

  @Get('calendar')
  async getCalendar(
    @Req() req: AuthenticatedRequest,
    @Query('from') from?: string,
    @Query('to') to?: string,
  ) {
    const data = await this.leaveService.getCalendar(req.user!.userId, from, to);
    return { success: true, ...data };
  }

  @Get('handover-candidates')
  async listHandoverCandidates(@Req() req: AuthenticatedRequest) {
    const candidates = await this.leaveService.listHandoverCandidates(req.user!.userId);
    return { success: true, candidates };
  }

  @Post('calculate-days')
  async calculateDays(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(calculateDaysSchema)) body: CalculateDaysDto,
  ) {
    const result = await this.leaveService.calculateDaysPreview(req.user!.userId, body);
    return { success: true, ...result };
  }

  @Post('requests')
  async submitRequest(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(createLeaveRequestSchema)) body: CreateLeaveRequestDto,
  ) {
    const request = await this.leaveService.submitRequest(req.user!.userId, body);
    return {
      success: true,
      message: 'Leave request submitted successfully',
      request,
    };
  }

  @Get('requests')
  async listMyRequests(
    @Req() req: AuthenticatedRequest,
    @Query(new ZodValidationPipe(listLeaveRequestsQuerySchema))
    query: ListLeaveRequestsQueryDto,
  ) {
    const data = await this.leaveService.listMyRequests(req.user!.userId, query);
    return { success: true, ...data };
  }

  @Get('requests/:id')
  async getRequestDetail(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const data = await this.leaveService.getRequestDetail(
      req.user!.userId,
      req.user!.role,
      id,
    );
    return { success: true, ...data };
  }

  @Patch('requests/:id')
  async updateAndResubmit(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateLeaveRequestSchema)) body: UpdateLeaveRequestDto,
  ) {
    const request = await this.leaveService.updateAndResubmit(
      req.user!.userId,
      id,
      body,
    );
    return {
      success: true,
      message: 'Leave request updated and resubmitted',
      request,
    };
  }

  @Post('requests/:id/withdraw')
  async withdrawRequest(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const request = await this.leaveService.withdrawRequest(req.user!.userId, id);
    return {
      success: true,
      message: 'Leave request withdrawn successfully',
      request,
    };
  }

  @Get('analytics')
  async getAnalytics(
    @Req() req: AuthenticatedRequest,
    @Query('year', new ParseIntPipe({ optional: true })) year?: number,
  ) {
    const data = await this.leaveService.getAnalytics(
      req.user!.userId,
      req.user!.role,
      year,
    );
    return { success: true, ...data };
  }

  @Patch('notifications/:id/read')
  async markNotificationRead(
    @Req() req: AuthenticatedRequest,
    @Param('id', ParseUUIDPipe) id: string,
  ) {
    const notification = await this.leaveService.markNotificationRead(
      req.user!.userId,
      id,
    );
    return { success: true, notification };
  }
}
