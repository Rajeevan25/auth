import { Body, Controller, Get, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { AuthGuard } from '../auth/auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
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

const PAYROLL_HR_ROLES = [
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.HR_MANAGER,
  UserRole.HR_EXECUTIVE,
  UserRole.FINANCE_MANAGER,
];

const PAYROLL_ADMIN_ROLES = [UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER];

@Controller('payroll/config')
@UseGuards(AuthGuard, RolesGuard)
export class PayrollConfigController {
  constructor(private readonly configService: PayrollConfigService) {}

  @Get()
  @Roles(...PAYROLL_HR_ROLES)
  async getConfig() {
    const config = await this.configService.getConfig();
    return { success: true, config };
  }

  @Patch()
  @Roles(...PAYROLL_ADMIN_ROLES)
  async updateConfig(
    @Body(new ZodValidationPipe(updatePayrollConfigSchema)) body: UpdatePayrollConfigDto,
  ) {
    const config = await this.configService.updateConfig(body);
    return { success: true, message: 'Payroll settings updated', config };
  }

  @Get('grades')
  @Roles(...PAYROLL_HR_ROLES)
  async listGrades() {
    const grades = await this.configService.listGrades();
    return { success: true, grades };
  }

  @Post('grades')
  @Roles(...PAYROLL_ADMIN_ROLES)
  async upsertGrade(
    @Body(new ZodValidationPipe(upsertSalaryGradeSchema)) body: UpsertSalaryGradeDto,
  ) {
    const grade = await this.configService.upsertGrade(body);
    return { success: true, message: 'Salary grade saved', grade };
  }

  @Post('bands')
  @Roles(...PAYROLL_ADMIN_ROLES)
  async upsertBand(
    @Body(new ZodValidationPipe(upsertSalaryBandSchema)) body: UpsertSalaryBandDto,
  ) {
    const band = await this.configService.upsertBand(body);
    return { success: true, message: 'Salary band saved', band };
  }

  @Get('components')
  @Roles(...PAYROLL_HR_ROLES)
  async listComponents(@Query('includeInactive') includeInactive?: string) {
    const components = await this.configService.listComponents(includeInactive === 'true');
    return { success: true, components };
  }

  @Post('components')
  @Roles(...PAYROLL_ADMIN_ROLES)
  async upsertComponent(
    @Body(new ZodValidationPipe(upsertSalaryComponentSchema)) body: UpsertSalaryComponentDto,
  ) {
    const component = await this.configService.upsertComponent(body);
    return { success: true, message: 'Salary component saved', component };
  }

  @Get('tax-slabs')
  @Roles(...PAYROLL_HR_ROLES)
  async listTaxSlabSets() {
    const taxSlabSets = await this.configService.listTaxSlabSets();
    return { success: true, taxSlabSets };
  }

  @Post('tax-slabs')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER, UserRole.FINANCE_MANAGER)
  async upsertTaxSlabSet(
    @Body(new ZodValidationPipe(upsertTaxSlabSetSchema)) body: UpsertTaxSlabSetDto,
  ) {
    const taxSlabSet = await this.configService.upsertTaxSlabSet(body);
    return { success: true, message: 'Tax slab set saved', taxSlabSet };
  }
}
