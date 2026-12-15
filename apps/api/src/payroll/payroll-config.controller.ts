import { Body, Controller, Get, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { AuthGuard } from '../auth/auth.guard';
import { RequirePermissions } from '../auth/permissions.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import {
  UpdatePayrollConfigDto,
  updatePayrollConfigSchema,
  UpsertSalaryBandDto,
  upsertSalaryBandSchema,
  UpsertSalaryComponentDto,
  upsertSalaryComponentSchema,
  UpsertSalaryGradeDto,
  upsertSalaryGradeSchema,
  UpsertTaxSlabSetDto,
  upsertTaxSlabSetSchema,
} from './dto/payroll.dto';
import { PayrollConfigService } from './payroll-config.service';

@Controller('payroll/config')
@UseGuards(AuthGuard, RolesGuard)
export class PayrollConfigController {
  constructor(private readonly configService: PayrollConfigService) {}

  @Get()
  @RequirePermissions('payroll.read')
  async getConfig() {
    const config = await this.configService.getConfig();
    return { success: true, config };
  }

  @Patch()
  @RequirePermissions('payroll.config.manage')
  async updateConfig(
    @Body(new ZodValidationPipe(updatePayrollConfigSchema)) body: UpdatePayrollConfigDto,
  ) {
    const config = await this.configService.updateConfig(body);
    return { success: true, message: 'Payroll settings updated', config };
  }

  @Get('grades')
  @RequirePermissions('payroll.read')
  async listGrades() {
    const grades = await this.configService.listGrades();
    return { success: true, grades };
  }

  @Post('grades')
  @RequirePermissions('payroll.config.manage')
  async upsertGrade(
    @Body(new ZodValidationPipe(upsertSalaryGradeSchema)) body: UpsertSalaryGradeDto,
  ) {
    const grade = await this.configService.upsertGrade(body);
    return { success: true, message: 'Salary grade saved', grade };
  }

  @Post('bands')
  @RequirePermissions('payroll.config.manage')
  async upsertBand(
    @Body(new ZodValidationPipe(upsertSalaryBandSchema)) body: UpsertSalaryBandDto,
  ) {
    const band = await this.configService.upsertBand(body);
    return { success: true, message: 'Salary band saved', band };
  }

  @Get('components')
  @RequirePermissions('payroll.read')
  async listComponents(@Query('includeInactive') includeInactive?: string) {
    const components = await this.configService.listComponents(includeInactive === 'true');
    return { success: true, components };
  }

  @Post('components')
  @RequirePermissions('payroll.config.manage')
  async upsertComponent(
    @Body(new ZodValidationPipe(upsertSalaryComponentSchema)) body: UpsertSalaryComponentDto,
  ) {
    const component = await this.configService.upsertComponent(body);
    return { success: true, message: 'Salary component saved', component };
  }

  @Get('tax-slabs')
  @RequirePermissions('payroll.read')
  async listTaxSlabSets() {
    const taxSlabSets = await this.configService.listTaxSlabSets();
    return { success: true, taxSlabSets };
  }

  @Post('tax-slabs')
  @RequirePermissions('payroll.config.manage')
  async upsertTaxSlabSet(
    @Body(new ZodValidationPipe(upsertTaxSlabSetSchema)) body: UpsertTaxSlabSetDto,
  ) {
    const taxSlabSet = await this.configService.upsertTaxSlabSet(body);
    return { success: true, message: 'Tax slab set saved', taxSlabSet };
  }
}
