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
import { HrHelpdeskService } from './hr-helpdesk.service';

@Controller('hr-helpdesk')
@UseGuards(AuthGuard, RolesGuard)
export class HrHelpdeskController {
  constructor(private readonly service: HrHelpdeskService) {}

  @Get('overview')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.HR_EXECUTIVE)
  async overview(@Req() req: AuthenticatedRequest) {
    return {
      success: true,
      data: await this.service.getOverview({
        userId: req.user!.userId,
        role: req.user!.role,
      }),
    };
  }

  @Get('categories')
  async categories() {
    return { success: true, data: await this.service.listCategories() };
  }

  @Post('categories')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER)
  async createCategory(
    @Body()
    body: {
      code: string;
      name: string;
      description?: string;
      defaultPriority?: string;
      isConfidential?: boolean;
      subcategories?: string[];
    },
  ) {
    return { success: true, data: await this.service.createCategory(body) };
  }

  @Get('sla-policies')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.HR_EXECUTIVE)
  async slaPolicies() {
    return { success: true, data: await this.service.listSlaPolicies() };
  }

  @Post('sla-policies')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER)
  async upsertSlaPolicy(
    @Body()
    body: {
      priority: string;
      firstResponseMinutes: number;
      resolutionMinutes: number;
    },
  ) {
    return { success: true, data: await this.service.upsertSlaPolicy(body) };
  }

  @Get('cases')
  async listCases(
    @Req() req: AuthenticatedRequest,
    @Query('scope') scope?: 'mine' | 'all' | 'unassigned' | 'assigned_to_me',
    @Query('status') status?: string,
    @Query('priority') priority?: string,
  ) {
    return {
      success: true,
      data: await this.service.listCases(
        { userId: req.user!.userId, role: req.user!.role },
        { scope, status, priority },
      ),
    };
  }

  @Post('cases')
  async createCase(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      categoryId?: string;
      subcategoryName?: string;
      subject: string;
      description: string;
      priority?: string;
      isConfidential?: boolean;
    },
  ) {
    return {
      success: true,
      data: await this.service.createCase(
        { userId: req.user!.userId, role: req.user!.role },
        body,
      ),
    };
  }

  @Get('cases/:id')
  async getCase(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return {
      success: true,
      data: await this.service.getCaseDetail(id, {
        userId: req.user!.userId,
        role: req.user!.role,
      }),
    };
  }

  @Post('cases/:id/messages')
  async addMessage(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: { body: string; isInternalNote?: boolean },
  ) {
    return {
      success: true,
      data: await this.service.addMessage(
        id,
        { userId: req.user!.userId, role: req.user!.role },
        body,
      ),
    };
  }

  @Patch('cases/:id/assign')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.HR_EXECUTIVE)
  async assignCase(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: { assignedToId: string; assignedTeam?: string },
  ) {
    return {
      success: true,
      data: await this.service.assignCase(
        id,
        { userId: req.user!.userId, role: req.user!.role },
        body,
      ),
    };
  }

  @Patch('cases/:id/status')
  async updateStatus(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: { status: string; reason?: string },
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

  @Post('cases/:id/access')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.HR_EXECUTIVE)
  async grantAccess(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: { userId: string },
  ) {
    return {
      success: true,
      data: await this.service.grantConfidentialAccess(
        id,
        { userId: req.user!.userId, role: req.user!.role },
        body.userId,
      ),
    };
  }

  @Post('cases/:id/feedback')
  async feedback(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: { rating: number; comment?: string },
  ) {
    return {
      success: true,
      data: await this.service.submitFeedback(
        id,
        { userId: req.user!.userId, role: req.user!.role },
        body,
      ),
    };
  }

  @Get('kb/articles')
  async listArticles(
    @Query('search') search?: string,
    @Query('category') category?: string,
    @Query('includeDrafts') includeDrafts?: string,
  ) {
    return {
      success: true,
      data: await this.service.listArticles({
        search,
        category,
        includeDrafts: includeDrafts === 'true',
      }),
    };
  }

  @Post('kb/articles')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.HR_EXECUTIVE)
  async createArticle(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      title: string;
      category: string;
      summary?: string;
      content: string;
      tags?: string[];
      status?: string;
    },
  ) {
    return {
      success: true,
      data: await this.service.createArticle(
        { userId: req.user!.userId, role: req.user!.role },
        body,
      ),
    };
  }

  @Post('kb/articles/:id/vote')
  async voteArticle(
    @Param('id') id: string,
    @Body() body: { helpful: boolean },
  ) {
    return {
      success: true,
      data: await this.service.voteArticle(id, Boolean(body.helpful)),
    };
  }
}
