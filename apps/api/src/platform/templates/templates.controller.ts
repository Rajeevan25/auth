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
import { z } from 'zod';
import { AuthGuard, AuthenticatedRequest } from '../../auth/auth.guard';
import { Roles, RolesGuard } from '../../auth/roles.guard';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { TemplatesService } from './templates.service';

const createTemplateSchema = z.object({
  key: z.string().min(2).max(100),
  name: z.string().min(2).max(200),
  category: z.string().min(2).max(100),
  legalEntityId: z.string().uuid().nullable().optional(),
  requiresExternalProvider: z.boolean().optional(),
  bodyHtml: z.string().min(1),
  variablesSchemaJson: z.record(z.unknown()).optional(),
});

const updateBodySchema = z.object({
  bodyHtml: z.string().min(1),
});

const previewSchema = z.object({
  sampleData: z.record(z.unknown()).default({}),
});

const voidSchema = z.object({
  reason: z.string().min(3).max(1000),
});

@Controller('templates')
@UseGuards(AuthGuard, RolesGuard)
export class TemplatesController {
  constructor(private readonly templatesService: TemplatesService) {}

  @Get()
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.HR_EXECUTIVE)
  async list(
    @Query('category') category?: string,
    @Query('legalEntityId') legalEntityId?: string,
  ) {
    const data = await this.templatesService.listTemplates(category, legalEntityId);
    return { success: true, data };
  }

  @Post()
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER)
  async create(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(createTemplateSchema)) body: z.infer<typeof createTemplateSchema>,
  ) {
    const data = await this.templatesService.createTemplate({
      ...body,
      createdById: req.user!.userId,
    });
    return { success: true, data };
  }

  @Post(':id/versions')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER)
  async createVersion(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateBodySchema)) body: z.infer<typeof updateBodySchema>,
  ) {
    const data = await this.templatesService.createDraftVersion(id, body.bodyHtml);
    return { success: true, data };
  }

  @Patch('versions/:versionId')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER)
  async updateDraft(
    @Param('versionId') versionId: string,
    @Body(new ZodValidationPipe(updateBodySchema)) body: z.infer<typeof updateBodySchema>,
  ) {
    const data = await this.templatesService.updateDraftVersion(versionId, body.bodyHtml);
    return { success: true, data };
  }

  @Post('versions/:versionId/publish')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER)
  async publish(
    @Req() req: AuthenticatedRequest,
    @Param('versionId') versionId: string,
  ) {
    const data = await this.templatesService.publishVersion(versionId, req.user!.userId);
    return { success: true, data };
  }

  @Post('versions/:versionId/preview')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.HR_EXECUTIVE)
  async preview(
    @Param('versionId') versionId: string,
    @Body(new ZodValidationPipe(previewSchema)) body: z.infer<typeof previewSchema>,
  ) {
    const data = await this.templatesService.previewVersion(versionId, body.sampleData);
    return { success: true, data };
  }

  @Get('generated')
  async listGenerated(
    @Req() req: AuthenticatedRequest,
    @Query('employeeId') employeeId?: string,
    @Query('subjectType') subjectType?: string,
    @Query('subjectId') subjectId?: string,
  ) {
    const isHrOrAdmin = (
      [
        UserRole.SUPER_ADMIN,
        UserRole.ADMIN,
        UserRole.HR_MANAGER,
        UserRole.HR_EXECUTIVE,
      ] as string[]
    ).includes(req.user!.role);

    const effectiveEmployeeId = isHrOrAdmin ? employeeId : req.user!.userId;
    const data = await this.templatesService.listGeneratedDocuments({
      employeeId: effectiveEmployeeId,
      subjectType,
      subjectId,
    });
    return { success: true, data };
  }

  @Post('generated/:id/void')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER)
  async voidDoc(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(voidSchema)) body: z.infer<typeof voidSchema>,
  ) {
    const data = await this.templatesService.voidDocument(id, body.reason);
    return { success: true, data };
  }
}
