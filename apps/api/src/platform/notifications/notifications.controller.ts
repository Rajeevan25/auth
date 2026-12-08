import { Controller, Get, Param, Patch, Post, Query, Req, UseGuards } from '@nestjs/common';
import { AuthGuard, AuthenticatedRequest } from '../../auth/auth.guard';
import { NotificationsService } from './notifications.service';

@Controller('notifications')
@UseGuards(AuthGuard)
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  async list(
    @Req() req: AuthenticatedRequest,
    @Query('unreadOnly') unreadOnly?: string,
    @Query('limit') limit?: string,
  ) {
    const parsedLimit = limit ? Math.min(Math.max(Number(limit) || 30, 1), 100) : 30;
    const data = await this.notificationsService.listForUser(
      req.user!.userId,
      unreadOnly === 'true',
      parsedLimit,
    );
    return { success: true, data };
  }

  @Patch(':id/read')
  async markRead(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    const data = await this.notificationsService.markRead(req.user!.userId, id);
    return { success: true, data };
  }

  @Post('read-all')
  async markAllRead(@Req() req: AuthenticatedRequest) {
    const data = await this.notificationsService.markAllRead(req.user!.userId);
    return { success: true, data };
  }
}
