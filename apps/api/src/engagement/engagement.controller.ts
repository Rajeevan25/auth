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
import { UserRole } from '@prisma/client';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { EngagementService } from './engagement.service';

@Controller('engagement')
@UseGuards(AuthGuard, RolesGuard)
export class EngagementController {
  constructor(private readonly service: EngagementService) {}

  @Get('surveys')
  async listSurveys(
    @Req() req: AuthenticatedRequest,
    @Query('activeOnly') activeOnly?: string,
  ) {
    return {
      success: true,
      data: await this.service.listSurveys(
        activeOnly === 'true',
        req.user!.userId,
      ),
    };
  }

  @Post('surveys')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.HR_EXECUTIVE)
  async createSurvey(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      title: string;
      description?: string;
      surveyType?: string;
      isAnonymous?: boolean;
      minGroupSize?: number;
      publishNow?: boolean;
      questions?: Array<{
        questionText: string;
        questionType?: string;
        options?: string[];
        isRequired?: boolean;
      }>;
    },
  ) {
    return {
      success: true,
      data: await this.service.createSurvey(req.user!.userId, body),
    };
  }

  @Post('surveys/:id/respond')
  async respond(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body()
    body: {
      npsScore?: number;
      answers: Record<string, unknown>;
      departmentName?: string;
    },
  ) {
    return {
      success: true,
      data: await this.service.submitResponse(id, req.user!.userId, body),
    };
  }

  @Get('surveys/:id/analytics')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.HR_EXECUTIVE)
  async analytics(@Param('id') id: string) {
    return { success: true, data: await this.service.getAnalytics(id) };
  }

  @Post('surveys/:id/action-plans')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.HR_EXECUTIVE)
  async createActionPlan(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body()
    body: {
      issue: string;
      action: string;
      dueDate?: string;
      successMeasure?: string;
    },
  ) {
    return {
      success: true,
      data: await this.service.createActionPlan(id, req.user!.userId, body),
    };
  }
}
