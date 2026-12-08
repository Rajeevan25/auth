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
import { DocumentSensitivity, UserRole } from '@prisma/client';
import { z } from 'zod';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { DocumentsService } from './documents.service';

const createCategorySchema = z.object({
  code: z.string().min(2).max(50),
  name: z.string().min(2).max(120),
  sensitivity: z.nativeEnum(DocumentSensitivity).optional(),
  requiresVerification: z.boolean().optional(),
  trackExpiry: z.boolean().optional(),
  retentionDays: z.number().int().positive().optional(),
});

const uploadSchema = z.object({
  employeeId: z.string().uuid().optional(),
  categoryId: z.string().uuid(),
  title: z.string().min(2).max(200),
  fileName: z.string().min(1).max(200),
  base64Content: z.string().min(4),
  expiryDate: z.string().optional(),
  requestId: z.string().uuid().optional(),
});

const verifySchema = z.object({
  status: z.enum(['VERIFIED', 'REJECTED']),
  reason: z.string().max(500).optional(),
});

const requestSchema = z.object({
  employeeId: z.string().uuid(),
  categoryId: z.string().uuid(),
  title: z.string().min(2).max(200),
  dueDate: z.string().optional(),
  notes: z.string().max(1000).optional(),
});

@Controller('documents')
@UseGuards(AuthGuard, RolesGuard)
export class DocumentsController {
  constructor(private readonly service: DocumentsService) {}

  @Get('overview')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.HR_EXECUTIVE)
  async overview() {
    const data = await this.service.getOverview();
    return { success: true, data };
  }

  @Get('categories')
  async categories() {
    const data = await this.service.listCategories();
    return { success: true, data };
  }

  @Post('categories')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER)
  async createCategory(
    @Body(new ZodValidationPipe(createCategorySchema))
    body: z.infer<typeof createCategorySchema>,
  ) {
    const data = await this.service.createCategory(body);
    return { success: true, data };
  }

  @Get()
  async list(
    @Req() req: AuthenticatedRequest,
    @Query('employeeId') employeeId?: string,
    @Query('categoryId') categoryId?: string,
    @Query('pendingOnly') pendingOnly?: string,
  ) {
    const data = await this.service.listDocuments(
      { userId: req.user!.userId, role: req.user!.role },
      { employeeId, categoryId, pendingOnly: pendingOnly === 'true' },
    );
    return { success: true, data };
  }

  @Post('upload')
  async upload(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(uploadSchema)) body: z.infer<typeof uploadSchema>,
  ) {
    const data = await this.service.uploadDocument(req.user!.userId, {
      ...body,
      employeeId: body.employeeId ?? req.user!.userId,
    });
    return { success: true, data };
  }

  @Post('versions/:versionId/verify')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.HR_EXECUTIVE)
  async verify(
    @Req() req: AuthenticatedRequest,
    @Param('versionId') versionId: string,
    @Body(new ZodValidationPipe(verifySchema)) body: z.infer<typeof verifySchema>,
  ) {
    const data = await this.service.verifyVersion(
      versionId,
      req.user!.userId,
      body.status,
      body.reason,
    );
    return { success: true, data };
  }

  @Post(':id/download-link')
  async downloadLink(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    const data = await this.service.issueDownloadLink(
      id,
      { userId: req.user!.userId, role: req.user!.role },
      req.ip,
    );
    return { success: true, data };
  }

  @Get('requests')
  async listRequests(@Req() req: AuthenticatedRequest, @Query('employeeId') employeeId?: string) {
    const isHr = (
      [UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.HR_EXECUTIVE] as string[]
    ).includes(req.user!.role);
    const data = await this.service.listRequests(isHr ? employeeId : req.user!.userId);
    return { success: true, data };
  }

  @Post('requests')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.HR_EXECUTIVE)
  async createRequest(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(requestSchema)) body: z.infer<typeof requestSchema>,
  ) {
    const data = await this.service.createRequest(req.user!.userId, body);
    return { success: true, data };
  }

  @Get('access-logs')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER)
  async accessLogs(@Query('documentId') documentId?: string) {
    const data = await this.service.listAccessLogs(documentId);
    return { success: true, data };
  }
}
