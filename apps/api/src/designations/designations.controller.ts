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
import { RolesGuard } from '../auth/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { DesignationsService } from './designations.service';
import {
  CreateDesignationDto,
  createDesignationSchema,
  ListDesignationsQueryDto,
  listDesignationsQuerySchema,
  UpdateDesignationDto,
  updateDesignationSchema,
} from './dto/designation.dto';

@Controller('designations')
@UseGuards(AuthGuard, RolesGuard)
export class DesignationsController {
  constructor(private readonly designationsService: DesignationsService) {}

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
  async create(@Body(new ZodValidationPipe(createDesignationSchema)) body: CreateDesignationDto) {
    const designation = await this.designationsService.create(body);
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
  ) {
    const designation = await this.designationsService.update(id, body);
    return {
      success: true,
      message: 'Designation updated successfully',
      designation,
    };
  }

  @Delete(':id')
  @RequirePermissions('org.designations.manage')
  async deactivate(@Param('id', ParseUUIDPipe) id: string) {
    const designation = await this.designationsService.deactivate(id);
    return {
      success: true,
      message: 'Designation deactivated successfully',
      designation,
    };
  }
}
