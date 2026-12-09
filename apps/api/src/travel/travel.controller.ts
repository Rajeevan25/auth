import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { TravelService } from './travel.service';

@Controller('travel')
@UseGuards(AuthGuard, RolesGuard)
export class TravelController {
  constructor(private readonly service: TravelService) {}

  @Get('requests')
  async list(@Req() req: AuthenticatedRequest, @Query('scope') scope?: string) {
    const canViewAll = (
      [
        UserRole.SUPER_ADMIN,
        UserRole.ADMIN,
        UserRole.HR_MANAGER,
        UserRole.FINANCE_MANAGER,
        UserRole.MANAGER,
      ] as string[]
    ).includes(req.user!.role);

    return {
      success: true,
      data: await this.service.listRequests(
        { userId: req.user!.userId, role: req.user!.role },
        scope === 'all' && canViewAll ? 'all' : 'mine',
      ),
    };
  }

  @Post('requests')
  async create(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      purpose: string;
      destination: string;
      departureDate: string;
      returnDate: string;
      estimatedCost: number;
      currency?: string;
      travelMode?: string;
      advanceNeeded?: boolean;
      advanceAmount?: number;
      notes?: string;
    },
  ) {
    return {
      success: true,
      data: await this.service.createRequest(req.user!.userId, body),
    };
  }

  @Patch('requests/:id/review')
  @Roles(
    UserRole.SUPER_ADMIN,
    UserRole.ADMIN,
    UserRole.HR_MANAGER,
    UserRole.FINANCE_MANAGER,
    UserRole.MANAGER,
  )
  async review(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: { status: 'APPROVED' | 'REJECTED' | 'COMPLETED'; notes?: string },
  ) {
    return {
      success: true,
      data: await this.service.reviewRequest(
        id,
        { userId: req.user!.userId, role: req.user!.role },
        body,
      ),
    };
  }
}
