import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { RequirePermissions } from '../auth/permissions.guard';
import { RolesGuard } from '../auth/roles.guard';
import { RosteringService } from './rostering.service';

@Controller('rostering')
@UseGuards(AuthGuard, RolesGuard)
export class RosteringController {
  constructor(private readonly service: RosteringService) {}

  @Get('shift-templates')
  async shiftTemplates() {
    return { success: true, data: await this.service.listShiftTemplates() };
  }

  @Get('rosters')
  @RequirePermissions('rostering.manage')
  async listRosters() {
    return { success: true, data: await this.service.listRosters() };
  }

  @Post('rosters')
  @RequirePermissions('rostering.manage')
  async createRoster(
    @Body() body: { name: string; departmentId?: string; periodStart: string; periodEnd: string },
  ) {
    return { success: true, data: await this.service.createRoster(body) };
  }

  @Post('rosters/:id/assignments')
  @RequirePermissions('rostering.manage')
  async assign(
    @Param('id') id: string,
    @Body() body: { employeeId: string; shiftConfigId: string; workDate: string; isOnCall?: boolean },
  ) {
    return { success: true, data: await this.service.assignShift(id, body) };
  }

  @Post('rosters/:id/publish')
  @RequirePermissions('rostering.manage')
  async publish(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return { success: true, data: await this.service.publishRoster(id, req.user!.userId) };
  }

  @Post('swaps')
  async swap(
    @Req() req: AuthenticatedRequest,
    @Body() body: { targetEmployeeId: string; fromAssignmentId: string; reason: string },
  ) {
    return {
      success: true,
      data: await this.service.requestSwap(req.user!.userId, body, req.ip),
    };
  }

  @Get('me')
  async myRoster(@Req() req: AuthenticatedRequest) {
    return { success: true, data: await this.service.myRoster(req.user!.userId) };
  }
}
