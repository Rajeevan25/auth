import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { SalaryStructureStatus, UserRole } from '@prisma/client';
import { AuthenticatedRequest, AuthGuard } from '../auth/auth.guard';
import { Roles, RolesGuard } from '../auth/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import {
  CreateSalaryStructureDto,
  createSalaryStructureSchema,
  UpsertEmployeePayrollProfileDto,
  upsertEmployeePayrollProfileSchema,
} from './dto/payroll.dto';
import { SalaryStructureService } from './salary-structure.service';

const HR_PAYROLL_ROLES = [
  UserRole.SUPER_ADMIN,
  UserRole.ADMIN,
  UserRole.HR_MANAGER,
  UserRole.HR_EXECUTIVE,
];

@Controller('payroll/salaries')
@UseGuards(AuthGuard, RolesGuard)
export class SalaryStructureController {
  constructor(private readonly salaryService: SalaryStructureService) {}

  @Get('my')
  async getMySalary(@Req() req: AuthenticatedRequest) {
    const userId = req.user!.userId;
    const [structure, profile] = await Promise.all([
      this.salaryService.getMyActiveSalary(userId),
      this.salaryService.getPayrollProfile(userId),
    ]);
    return { success: true, structure, profile };
  }

  @Get()
  @Roles(...HR_PAYROLL_ROLES, UserRole.FINANCE_MANAGER)
  async listSalaries(
    @Query('departmentId') departmentId?: string,
    @Query('status') status?: SalaryStructureStatus,
  ) {
    const structures = await this.salaryService.listEmployeeSalaries({ departmentId, status });
    return { success: true, structures };
  }

  @Get(':userId/history')
  @Roles(...HR_PAYROLL_ROLES)
  async getEmployeeHistory(@Param('userId', ParseUUIDPipe) userId: string) {
    const [history, profile] = await Promise.all([
      this.salaryService.getEmployeeSalaryHistory(userId),
      this.salaryService.getPayrollProfile(userId),
    ]);
    return { success: true, history, profile };
  }

  @Put(':userId/profile')
  @Roles(...HR_PAYROLL_ROLES)
  async upsertProfile(
    @Param('userId', ParseUUIDPipe) userId: string,
    @Body(new ZodValidationPipe(upsertEmployeePayrollProfileSchema))
    body: UpsertEmployeePayrollProfileDto,
  ) {
    const profile = await this.salaryService.upsertPayrollProfile(userId, body);
    return { success: true, message: 'Employee payroll profile saved', profile };
  }

  @Post()
  @Roles(...HR_PAYROLL_ROLES)
  async createStructure(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(createSalaryStructureSchema)) body: CreateSalaryStructureDto,
  ) {
    const structure = await this.salaryService.createSalaryStructure(req.user!.userId, body);
    return { success: true, message: 'Salary structure created', structure };
  }

  @Patch(':structureId/activate')
  @Roles(UserRole.SUPER_ADMIN, UserRole.ADMIN, UserRole.HR_MANAGER)
  async activateStructure(
    @Param('structureId', ParseUUIDPipe) structureId: string,
    @Req() req: AuthenticatedRequest,
  ) {
    const structure = await this.salaryService.activateScheduledStructure(
      structureId,
      req.user!.userId,
    );
    return { success: true, message: 'Salary structure activated', structure };
  }
}
