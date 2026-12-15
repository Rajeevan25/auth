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
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { RequireAnyPermission, RequirePermissions } from '../auth/permissions.guard';
import { RolesGuard } from '../auth/roles.guard';
import { SkillsCareerService } from './skills-career.service';

@Controller('skills-career')
@UseGuards(AuthGuard, RolesGuard)
export class SkillsCareerController {
  constructor(private readonly service: SkillsCareerService) {}

  @Get('skills')
  async listSkills(@Query('category') category?: string) {
    return { success: true, data: await this.service.listSkills(category) };
  }

  @Post('skills')
  @RequirePermissions('skills.read')
  async createSkill(
    @Body()
    body: {
      code: string;
      name: string;
      category: string;
      description?: string;
      skillType?: string;
    },
  ) {
    return { success: true, data: await this.service.createSkill(body) };
  }

  @Get('me/skills')
  async mySkills(@Req() req: AuthenticatedRequest) {
    return {
      success: true,
      data: await this.service.getEmployeeSkills(req.user!.userId),
    };
  }

  @Post('me/skills')
  async upsertMySkill(
    @Req() req: AuthenticatedRequest,
    @Body() body: { skillId: string; selfLevel: number },
  ) {
    return {
      success: true,
      data: await this.service.upsertSelfSkill(
        req.user!.userId,
        body.skillId,
        Number(body.selfLevel),
      ),
    };
  }

  @Post('employees/:employeeId/skills')
  @RequireAnyPermission('skills.manage', 'leave.approve')
  async assessEmployeeSkill(
    @Param('employeeId') employeeId: string,
    @Body() body: { skillId: string; managerLevel: number },
  ) {
    return {
      success: true,
      data: await this.service.managerAssessSkill(
        employeeId,
        body.skillId,
        Number(body.managerLevel),
      ),
    };
  }

  @Get('job-profiles')
  async listJobProfiles() {
    return { success: true, data: await this.service.listJobProfiles() };
  }

  @Post('job-profiles')
  @RequirePermissions('skills.manage')
  async createJobProfile(
    @Body()
    body: {
      code: string;
      title: string;
      jobFamily: string;
      gradeLevel?: string;
      description?: string;
      responsibilities?: string;
      skills?: Array<{ skillId: string; requiredLevel: number; isMandatory?: boolean }>;
    },
  ) {
    return { success: true, data: await this.service.createJobProfile(body) };
  }

  @Get('gap-analysis/:jobProfileId')
  async gapAnalysis(
    @Req() req: AuthenticatedRequest,
    @Param('jobProfileId') jobProfileId: string,
    @Query('employeeId') employeeId?: string,
  ) {
    return {
      success: true,
      data: await this.service.analyzeSkillGaps(
        employeeId ?? req.user!.userId,
        jobProfileId,
      ),
    };
  }

  @Get('career-paths')
  async listCareerPaths() {
    return { success: true, data: await this.service.listCareerPaths() };
  }

  @Post('career-paths')
  @RequirePermissions('skills.manage')
  async createCareerPath(
    @Body()
    body: {
      name: string;
      jobFamily: string;
      description?: string;
      steps?: Array<{ jobProfileId: string; stepOrder: number; track?: string }>;
    },
  ) {
    return { success: true, data: await this.service.createCareerPath(body) };
  }

  @Get('opportunities')
  async listOpportunities(@Query('type') type?: string) {
    return { success: true, data: await this.service.listOpportunities(type) };
  }

  @Post('opportunities')
  @RequirePermissions('skills.read')
  async createOpportunity(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      title: string;
      type?: string;
      departmentName?: string;
      description: string;
      requiredSkillIds?: string[];
      commitmentHours?: number;
      durationWeeks?: number;
    },
  ) {
    return {
      success: true,
      data: await this.service.createOpportunity(req.user!.userId, body),
    };
  }

  @Post('opportunities/:id/apply')
  async apply(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: { coverNote?: string },
  ) {
    return {
      success: true,
      data: await this.service.applyToOpportunity(
        id,
        req.user!.userId,
        body?.coverNote,
      ),
    };
  }

  @Get('me/applications')
  async myApplications(@Req() req: AuthenticatedRequest) {
    return {
      success: true,
      data: await this.service.listMyApplications(req.user!.userId),
    };
  }

  @Get('me/mentorships')
  async myMentorships(@Req() req: AuthenticatedRequest) {
    return {
      success: true,
      data: await this.service.listMentorships(req.user!.userId),
    };
  }

  @Post('me/mentorships')
  async requestMentorship(
    @Req() req: AuthenticatedRequest,
    @Body() body: { mentorId: string; focusArea: string },
  ) {
    return {
      success: true,
      data: await this.service.requestMentorship(req.user!.userId, body),
    };
  }
}
