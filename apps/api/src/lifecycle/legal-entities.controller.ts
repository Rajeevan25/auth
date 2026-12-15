import { Body, Controller, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { z } from 'zod';
import { AuthGuard } from '../auth/auth.guard';
import { RequirePermissions } from '../auth/permissions.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { LegalEntitiesService } from './legal-entities.service';

const createEntitySchema = z.object({
  code: z.string().min(2).max(40),
  legalName: z.string().min(2).max(200),
  tradingName: z.string().max(200).optional(),
  registrationNo: z.string().max(100).optional(),
  taxId: z.string().max(100).optional(),
  epfEmployerNo: z.string().max(100).optional(),
  etfEmployerNo: z.string().max(100).optional(),
  country: z.string().max(100).optional(),
  baseCurrency: z.string().max(10).optional(),
  timezone: z.string().max(100).optional(),
  address: z.string().max(500).optional(),
  fiscalYearStartMonth: z.number().int().min(1).max(12).optional(),
  isDefault: z.boolean().optional(),
});

const updateEntitySchema = createEntitySchema.partial().extend({
  isActive: z.boolean().optional(),
});

const createCategorySchema = z.object({
  code: z.string().min(2).max(40),
  name: z.string().min(2).max(120),
  legalEntityId: z.string().uuid().optional(),
  description: z.string().max(300).optional(),
});

@Controller('legal-entities')
@UseGuards(AuthGuard, RolesGuard)
export class LegalEntitiesController {
  constructor(private readonly service: LegalEntitiesService) {}

  @Get()
  async list(@Query('includeInactive') includeInactive?: string) {
    const data = await this.service.listEntities(includeInactive === 'true');
    return { success: true, data };
  }

  @Post()
  @RequirePermissions('org.entities.manage')
  async create(@Body(new ZodValidationPipe(createEntitySchema)) body: z.infer<typeof createEntitySchema>) {
    const data = await this.service.createEntity(body);
    return { success: true, data };
  }

  @Patch(':id')
  @RequirePermissions('org.entities.manage')
  async update(
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateEntitySchema)) body: z.infer<typeof updateEntitySchema>,
  ) {
    const data = await this.service.updateEntity(id, body);
    return { success: true, data };
  }

  @Get('categories/list')
  async listCategories(@Query('legalEntityId') legalEntityId?: string) {
    const data = await this.service.listCategories(legalEntityId);
    return { success: true, data };
  }

  @Post('categories')
  @RequirePermissions('org.entities.manage')
  async createCategory(
    @Body(new ZodValidationPipe(createCategorySchema)) body: z.infer<typeof createCategorySchema>,
  ) {
    const data = await this.service.createCategory(body);
    return { success: true, data };
  }
}
