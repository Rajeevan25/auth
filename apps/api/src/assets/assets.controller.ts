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
import { AssetCondition, AssetStatus } from '@prisma/client';
import { z } from 'zod';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { RequirePermissions } from '../auth/permissions.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { AccessScopeService } from '../platform/access/access-scope.service';
import { AssetsService } from './assets.service';

const registerAssetSchema = z.object({
  categoryId: z.string().uuid(),
  legalEntityId: z.string().uuid().optional(),
  manufacturer: z.string().max(120).optional(),
  model: z.string().min(1).max(160),
  serialNumber: z.string().max(120).optional(),
  purchaseDate: z.string().optional(),
  purchaseCost: z.number().nonnegative().optional(),
  currency: z.string().max(10).optional(),
  warrantyExpiry: z.string().optional(),
  condition: z.nativeEnum(AssetCondition).optional(),
});

const requestSchema = z.object({
  categoryId: z.string().uuid().optional(),
  title: z.string().min(2).max(200),
  justification: z.string().max(1000).optional(),
});

const assignSchema = z.object({
  employeeId: z.string().uuid(),
  accessories: z.string().max(300).optional(),
  expectedReturnDate: z.string().optional(),
  requestId: z.string().uuid().optional(),
});

const returnSchema = z.object({
  conditionAtReturn: z.nativeEnum(AssetCondition),
  returnNotes: z.string().max(1000).optional(),
});

@Controller('assets')
@UseGuards(AuthGuard, RolesGuard)
export class AssetsController {
  constructor(
    private readonly service: AssetsService,
    private readonly accessScope: AccessScopeService,
  ) {}

  @Get('overview')
  @RequirePermissions('assets.read')
  async overview() {
    const data = await this.service.getOverview();
    return { success: true, data };
  }

  @Get('assignment-policy')
  @RequirePermissions('assets.read')
  async assignmentPolicy(@Req() req: AuthenticatedRequest) {
    const data = await this.service.getAssignmentPolicy(req.user!.userId, req.user!.role);
    return { success: true, data };
  }

  @Get('categories')
  async categories() {
    const data = await this.service.listCategories();
    return { success: true, data };
  }

  @Get()
  @RequirePermissions('assets.read')
  async list(@Query('status') status?: AssetStatus) {
    const data = await this.service.listAssets(status);
    return { success: true, data };
  }

  @Post()
  @RequirePermissions('assets.manage')
  async register(
    @Body(new ZodValidationPipe(registerAssetSchema))
    body: z.infer<typeof registerAssetSchema>,
  ) {
    const data = await this.service.registerAsset(body);
    return { success: true, data };
  }

  @Get('me')
  async myAssets(@Req() req: AuthenticatedRequest) {
    const data = await this.service.listMyAssets(req.user!.userId);
    return { success: true, data };
  }

  @Get('assignments')
  @RequirePermissions('assets.read')
  async assignments() {
    const data = await this.service.listAssignments();
    return { success: true, data };
  }

  @Get('requests')
  async requests(@Req() req: AuthenticatedRequest) {
    const perms = await this.accessScope.getUserPermissions(
      req.user!.userId,
      req.user!.role,
    );
    const isHr = Boolean(perms['assets.read'] || perms['assets.manage']);
    const data = await this.service.listRequests(isHr ? undefined : req.user!.userId);
    return { success: true, data };
  }

  @Post('requests')
  async createRequest(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(requestSchema)) body: z.infer<typeof requestSchema>,
  ) {
    const data = await this.service.createRequest(req.user!.userId, body, req.ip);
    return { success: true, data };
  }

  @Post(':id/assign')
  @RequirePermissions('assets.manage')
  async assign(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(assignSchema)) body: z.infer<typeof assignSchema>,
  ) {
    const data = await this.service.assignAsset(
      id,
      body.employeeId,
      req.user!.userId,
      body,
      req.user!.role,
    );
    return { success: true, data };
  }

  @Post('assignments/:assignmentId/return')
  @RequirePermissions('assets.manage')
  async returnAsset(
    @Req() req: AuthenticatedRequest,
    @Param('assignmentId') assignmentId: string,
    @Body(new ZodValidationPipe(returnSchema)) body: z.infer<typeof returnSchema>,
  ) {
    const data = await this.service.returnAsset(assignmentId, req.user!.userId, body);
    return { success: true, data };
  }

  @Post(':id/maintenance')
  @RequirePermissions('assets.manage')
  async maintenance(
    @Param('id') id: string,
    @Body() body: { issue: string; vendorName?: string; cost?: number; notes?: string },
  ) {
    const data = await this.service.logMaintenance(id, body);
    return { success: true, data };
  }

  @Post(':id/dispose')
  @RequirePermissions('assets.manage')
  async dispose(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: { method: string; proceeds?: number; reason: string },
  ) {
    const data = await this.service.disposeAsset(id, req.user!.userId, body);
    return { success: true, data };
  }
}
