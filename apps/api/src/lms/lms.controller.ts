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
import { LmsService } from './lms.service';

@Controller('lms')
@UseGuards(AuthGuard, RolesGuard)
export class LmsController {
  constructor(private readonly service: LmsService) {}

  @Get('overview')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.HR_EXECUTIVE)
  async overview() {
    return { success: true, data: await this.service.getOverview() };
  }

  @Get('courses')
  async courses(
    @Query('category') category?: string,
    @Query('level') level?: string,
    @Query('includeDrafts') includeDrafts?: string,
  ) {
    return {
      success: true,
      data: await this.service.listCourses({
        category,
        level,
        includeDrafts: includeDrafts === 'true',
      }),
    };
  }

  @Post('courses')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.HR_EXECUTIVE)
  async createCourse(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      code: string;
      title: string;
      description?: string;
      category: string;
      level?: string;
      durationMinutes?: number;
      format?: string;
      provider?: string;
      isMandatory?: boolean;
      validityDays?: number;
      skillIds?: string[];
      modules?: Array<{
        title: string;
        contentType?: string;
        contentUrl?: string;
        durationMinutes?: number;
      }>;
    },
  ) {
    return {
      success: true,
      data: await this.service.createCourse(req.user!.userId, body),
    };
  }

  @Get('paths')
  async paths() {
    return { success: true, data: await this.service.listPaths() };
  }

  @Post('paths')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER)
  async createPath(
    @Body()
    body: {
      code: string;
      title: string;
      description?: string;
      targetRole?: string;
      isSequential?: boolean;
      courseIds?: string[];
    },
  ) {
    return { success: true, data: await this.service.createPath(body) };
  }

  @Post('courses/:id/enroll')
  async enroll(
    @Req() req: AuthenticatedRequest,
    @Param('id') courseId: string,
    @Body() body: { developmentActionId?: string },
  ) {
    return {
      success: true,
      data: await this.service.enroll(courseId, req.user!.userId, {
        assignmentType: body?.developmentActionId ? 'IDP' : 'VOLUNTARY',
        developmentActionId: body?.developmentActionId,
      }),
    };
  }

  @Post('courses/:id/assign')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.HR_EXECUTIVE)
  async assignMandatory(
    @Req() req: AuthenticatedRequest,
    @Param('id') courseId: string,
    @Body() body: { employeeIds?: string[]; dueDate?: string },
  ) {
    return {
      success: true,
      data: await this.service.assignMandatory(courseId, req.user!.userId, body ?? {}),
    };
  }

  @Get('me/enrollments')
  async myEnrollments(@Req() req: AuthenticatedRequest) {
    return {
      success: true,
      data: await this.service.myEnrollments(req.user!.userId),
    };
  }

  @Get('me/certificates')
  async myCertificates(@Req() req: AuthenticatedRequest) {
    return {
      success: true,
      data: await this.service.myCertificates(req.user!.userId),
    };
  }

  @Patch('enrollments/:id/progress')
  async updateProgress(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: { progressPercent: number; score?: number },
  ) {
    return {
      success: true,
      data: await this.service.updateProgress(id, req.user!.userId, body),
    };
  }

  @Get('sessions')
  async sessions() {
    return { success: true, data: await this.service.listSessions() };
  }

  @Post('sessions')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.HR_EXECUTIVE)
  async createSession(
    @Body()
    body: {
      courseId: string;
      title: string;
      trainerName: string;
      isExternalTrainer?: boolean;
      locationOrUrl?: string;
      startsAt: string;
      endsAt: string;
      maxParticipants?: number;
    },
  ) {
    return { success: true, data: await this.service.createSession(body) };
  }

  @Post('sessions/:id/register')
  async registerSession(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return {
      success: true,
      data: await this.service.registerForSession(id, req.user!.userId),
    };
  }
}
