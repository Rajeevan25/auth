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
import { z } from 'zod';
import { AuthGuard, AuthenticatedRequest } from '../../auth/auth.guard';
import { RequirePermissions } from '../../auth/permissions.guard';
import { RolesGuard } from '../../auth/roles.guard';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { AccessScopeService } from '../access/access-scope.service';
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
  constructor(
    private readonly templatesService: TemplatesService,
    private readonly accessScope: AccessScopeService,
  ) {}

  @Get()
  @RequirePermissions('templates.read')
  async list(
    @Query('category') category?: string,
    @Query('legalEntityId') legalEntityId?: string,
  ) {
    const data = await this.templatesService.listTemplates(category, legalEntityId);
    return { success: true, data };
  }

  @Post()
  @RequirePermissions('templates.manage')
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
  @RequirePermissions('templates.manage')
  async createVersion(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateBodySchema)) body: z.infer<typeof updateBodySchema>,
  ) {
    const data = await this.templatesService.createDraftVersion(id, body.bodyHtml);
    return { success: true, data };
  }

  @Patch('versions/:versionId')
  @RequirePermissions('templates.manage')
  async updateDraft(
    @Param('versionId') versionId: string,
    @Body(new ZodValidationPipe(updateBodySchema)) body: z.infer<typeof updateBodySchema>,
  ) {
    const data = await this.templatesService.updateDraftVersion(versionId, body.bodyHtml);
    return { success: true, data };
  }

  @Post('versions/:versionId/publish')
  @RequirePermissions('templates.manage')
  async publish(
    @Req() req: AuthenticatedRequest,
    @Param('versionId') versionId: string,
  ) {
    const data = await this.templatesService.publishVersion(versionId, req.user!.userId);
    return { success: true, data };
  }

  @Post('versions/:versionId/preview')
  @RequirePermissions('templates.read')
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
    const perms = await this.accessScope.getUserPermissions(
      req.user!.userId,
      req.user!.role,
    );
    const isHrOrAdmin = Boolean(perms['templates.read'] || perms['templates.manage']);

    const effectiveEmployeeId = isHrOrAdmin ? employeeId : req.user!.userId;
    const data = await this.templatesService.listGeneratedDocuments({
      employeeId: effectiveEmployeeId,
      subjectType,
      subjectId,
    });
    return { success: true, data };
  }

  @Post('generated/:id/void')
  @RequirePermissions('templates.manage')
  async voidDoc(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(voidSchema)) body: z.infer<typeof voidSchema>,
  ) {
    const data = await this.templatesService.voidDocument(id, body.reason);
    return { success: true, data };
  }
}
