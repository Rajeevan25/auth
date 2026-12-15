import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Req,
  UseGuards,
} from '@nestjs/common';
import { StatutoryRoundingMode, UserRole } from '@prisma/client';
import { z } from 'zod';
import { AuthenticatedRequest, AuthGuard } from '../auth/auth.guard';
import { RequirePermissions } from '../auth/permissions.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { FinanceSettingsService } from './finance-settings.service';

const updateStatutoryRuleSchema = z.object({
  ratePercent: z.number().min(0).max(100).nullable().optional(),
  calculationBase: z.string().min(2).max(100).optional(),
  effectiveFrom: z.string().optional(),
  effectiveTo: z.string().nullable().optional(),
  roundingMode: z.nativeEnum(StatutoryRoundingMode).optional(),
  debitAccountId: z.string().uuid().nullable().optional(),
  creditAccountId: z.string().uuid().nullable().optional(),
  reason: z.string().max(300).optional(),
});

const FINANCE_ADMIN_ROLES = [
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.FINANCE_MANAGER,
];

@Controller('finance/settings')
@UseGuards(AuthGuard, RolesGuard)
export class FinanceSettingsController {
  constructor(private readonly financeSettingsService: FinanceSettingsService) {}

  @Get('statutory')
  @RequirePermissions('finance.settings.read')
  async getStatutoryConfig() {
    const config = await this.financeSettingsService.getStatutoryConfiguration();
    return { success: true, ...config };
  }

  @Patch('statutory/:id')
  @RequirePermissions('finance.settings.manage')
  async updateStatutoryRule(
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(updateStatutoryRuleSchema)) body: z.infer<typeof updateStatutoryRuleSchema>,
    @Req() req: AuthenticatedRequest,
  ) {
    const rule = await this.financeSettingsService.updateStatutoryRule(id, body, req.user!.userId);
    return { success: true, rule };
  }

  @Post('statutory/:id/reset')
  @RequirePermissions('finance.settings.manage')
  async resetStatutoryRule(
    @Param('id', ParseUUIDPipe) id: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const rule = await this.financeSettingsService.resetStatutoryRuleToDefault(id, req.user!.userId);
    return { success: true, rule };
  }
}
