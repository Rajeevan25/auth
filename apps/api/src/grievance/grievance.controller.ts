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
import { GrievanceService } from './grievance.service';

@Controller('grievances')
@UseGuards(AuthGuard, RolesGuard)
export class GrievanceController {
  constructor(private readonly service: GrievanceService) {}

  @Post()
  async submit(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      isAnonymous?: boolean;
      subjectEmployeeId?: string;
      caseType?: string;
      severity?: string;
      title: string;
      description: string;
    },
  ) {
    return {
      success: true,
      data: await this.service.submitGrievance(
        { userId: req.user!.userId, role: req.user!.role },
        body,
      ),
    };
  }

  @Get()
  async list(
    @Req() req: AuthenticatedRequest,
    @Query('scope') scope?: 'mine' | 'restricted',
  ) {
    return {
      success: true,
      data: await this.service.listCases(
        { userId: req.user!.userId, role: req.user!.role },
        scope === 'restricted' ? 'restricted' : 'mine',
      ),
    };
  }

  @Get(':id')
  async detail(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return {
      success: true,
      data: await this.service.getCaseDetail(id, {
        userId: req.user!.userId,
        role: req.user!.role,
      }),
    };
  }

  @Post(':id/assign')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER)
  async assign(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: { investigatorId: string; roleInCase?: string },
  ) {
    return {
      success: true,
      data: await this.service.assignInvestigator(
        id,
        { userId: req.user!.userId, role: req.user!.role },
        body,
      ),
    };
  }

  @Post(':id/notes')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.HR_EXECUTIVE)
  async addNote(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: { noteType?: string; content: string },
  ) {
    return {
      success: true,
      data: await this.service.addInvestigationNote(
        id,
        { userId: req.user!.userId, role: req.user!.role },
        body,
      ),
    };
  }

  @Patch(':id/status')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.HR_EXECUTIVE)
  async updateStatus(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: { status: string; outcomeSummary?: string; legalHold?: boolean },
  ) {
    return {
      success: true,
      data: await this.service.updateStatus(
        id,
        { userId: req.user!.userId, role: req.user!.role },
        body,
      ),
    };
  }

  @Post(':id/disciplinary-actions')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER)
  async issueDisciplinary(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body()
    body: {
      employeeId: string;
      actionType: string;
      description: string;
      effectiveAt?: string;
      expiresAt?: string;
    },
  ) {
    return {
      success: true,
      data: await this.service.issueDisciplinaryAction(
        id,
        { userId: req.user!.userId, role: req.user!.role },
        body,
      ),
    };
  }

  @Post(':id/appeals')
  async appeal(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: { grounds: string },
  ) {
    return {
      success: true,
      data: await this.service.submitAppeal(
        id,
        { userId: req.user!.userId, role: req.user!.role },
        body,
      ),
    };
  }
}
