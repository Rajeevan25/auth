import {
  Body,
  Controller,
  Get,
  Param,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { RequirePermissions } from '../auth/permissions.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SuccessionService } from './succession.service';

@Controller('succession')
@UseGuards(AuthGuard, RolesGuard)
@RequirePermissions('succession.read')
export class SuccessionController {
  constructor(private readonly service: SuccessionService) {}

  @Get('overview')
  async overview() {
    return { success: true, data: await this.service.getOverview() };
  }

  @Get('cycles')
  async cycles() {
    return { success: true, data: await this.service.listCycles() };
  }

  @Post('cycles')
  @RequirePermissions('succession.manage')
  async createCycle(@Body() body: { code: string; title: string; year: number }) {
    return { success: true, data: await this.service.createCycle(body) };
  }

  @Get('cycles/:cycleId/placements')
  async placements(@Param('cycleId') cycleId: string) {
    return { success: true, data: await this.service.listPlacements(cycleId) };
  }

  @Post('cycles/:cycleId/placements')
  async upsertPlacement(
    @Req() req: AuthenticatedRequest,
    @Param('cycleId') cycleId: string,
    @Body()
    body: {
      employeeId: string;
      performance: 'LOW' | 'MODERATE' | 'HIGH';
      potential: 'LOW' | 'MODERATE' | 'HIGH';
      flightRiskLevel?: 'LOW' | 'MEDIUM' | 'HIGH';
      flightRiskBasis?: string;
    },
  ) {
    return {
      success: true,
      data: await this.service.upsertPlacement(cycleId, req.user!.userId, body),
    };
  }

  @Patch('placements/:id/calibrate')
  @RequirePermissions('succession.manage')
  async calibrate(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body()
    body: {
      calibratedPerf: 'LOW' | 'MODERATE' | 'HIGH';
      calibratedPotential: 'LOW' | 'MODERATE' | 'HIGH';
      calibrationNote: string;
    },
  ) {
    return {
      success: true,
      data: await this.service.calibratePlacement(id, req.user!.userId, body),
    };
  }

  @Get('critical-positions')
  async criticalPositions() {
    return { success: true, data: await this.service.listCriticalPositions() };
  }

  @Post('critical-positions')
  @RequirePermissions('succession.manage')
  async createCriticalPosition(
    @Body()
    body: {
      title: string;
      departmentName: string;
      currentHolderId?: string;
      criticalityLevel?: string;
      vacancyImpact?: string;
      vacancyRisk?: string;
      replacementTimeline?: string;
    },
  ) {
    return {
      success: true,
      data: await this.service.createCriticalPosition(body),
    };
  }

  @Post('critical-positions/:id/successors')
  async addSuccessor(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body()
    body: {
      candidateEmployeeId: string;
      readinessLevel: string;
      competencyGaps?: string;
      developmentNotes?: string;
    },
  ) {
    return {
      success: true,
      data: await this.service.addSuccessor(id, req.user!.userId, body),
    };
  }
}
