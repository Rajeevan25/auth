import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { AuthGuard } from '../auth/auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { HrOverviewService } from './hr-overview.service';

@Controller('hr/overview')
@UseGuards(AuthGuard, RolesGuard)
export class HrOverviewController {
  constructor(private readonly hrOverviewService: HrOverviewService) {}

  @Get()
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.HR_EXECUTIVE)
  async getOverview(
    @Query('departmentId') departmentId?: string,
    @Query('branch') branch?: string,
    @Query('months') months?: string,
  ) {
    const parsedMonths = months ? Number.parseInt(months, 10) : undefined;
    const data = await this.hrOverviewService.getOverview({
      departmentId: departmentId || undefined,
      branch: branch || undefined,
      months: Number.isFinite(parsedMonths) ? parsedMonths : undefined,
    });

    return {
      success: true,
      data,
    };
  }
}
