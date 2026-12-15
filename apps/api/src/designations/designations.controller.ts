import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { RequirePermissions } from '../auth/permissions.guard';
import { RolesGuard, StrictRoles } from '../auth/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { DesignationsService } from './designations.service';
import {
  CreateDesignationDto,
  createDesignationSchema,
  ListDesignationsQueryDto,
  listDesignationsQuerySchema,
  UpdateDesignationDto,
  UpdateDesignationPackStatusDto,
  updateDesignationPackStatusSchema,
  updateDesignationSchema,
} from './dto/designation.dto';

@Controller('designations')
@UseGuards(AuthGuard, RolesGuard)
export class DesignationsController {
  constructor(private readonly designationsService: DesignationsService) {}

  private actor(req: AuthenticatedRequest) {
    return {
      userId: req.user?.userId,
      email: req.user?.email,
      role: req.user?.role,
    };
  }

  @Get()
  async findAll(
    @Query(new ZodValidationPipe(listDesignationsQuerySchema)) query: ListDesignationsQueryDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const designations = await this.designationsService.findAll(query, {
      userId: req.user?.userId,
      role: req.user?.role,
    });
    return { success: true, designations };
  }

  @Get('packs')
  @RequirePermissions('org.designations.manage')
  async getIndustryPacks() {
    const packs = await this.designationsService.getIndustryPacks();
    return { success: true, packs };
  }

  @Post('packs/status')
  @StrictRoles(UserRole.SUPER_ADMIN)
  async updatePackStatus(
    @Body(new ZodValidationPipe(updateDesignationPackStatusSchema))
    body: UpdateDesignationPackStatusDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const result = await this.designationsService.updatePackStatus(body, this.actor(req));
    return { success: true, ...result };
  }

  @Get('unassigned-users')
  @RequirePermissions('org.designations.manage')
  async getUnassignedUsers() {
    const result = await this.designationsService.getUnassignedUsers();
    return { success: true, ...result };
  }

  @Get(':id')
  async findById(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const designation = await this.designationsService.findById(id, {
      userId: req.user?.userId,
      role: req.user?.role,
    });
    return { success: true, designation };
  }

  @Post()
  @RequirePermissions('org.designations.manage')
  async create(
    @Body(new ZodValidationPipe(createDesignationSchema)) body: CreateDesignationDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const designation = await this.designationsService.create(body, this.actor(req));
    return {
      success: true,
      message: 'Designation created successfully',
      designation,
    };
  }

  @Patch(':id')
  @RequirePermissions('org.designations.manage')
  async update(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateDesignationSchema)) body: UpdateDesignationDto,
    @Req() req: AuthenticatedRequest,
  ) {
    const designation = await this.designationsService.update(id, body, this.actor(req));
    return {
      success: true,
      message: 'Designation updated successfully',
      designation,
    };
  }

  @Patch(':id/reactivate')
  @RequirePermissions('org.designations.manage')
  async reactivate(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const designation = await this.designationsService.reactivate(id, this.actor(req));
    return {
      success: true,
      message: 'Designation reactivated successfully',
      designation,
    };
  }

  @Delete(':id')
  @RequirePermissions('org.designations.manage')
  async deactivate(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const designation = await this.designationsService.deactivate(id, this.actor(req));
    return {
      success: true,
      message: 'Designation deactivated successfully',
      designation,
    };
  }
}
