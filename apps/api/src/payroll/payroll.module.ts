import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PayrollCalculatorService } from './payroll-calculator.service';
import { PayrollConfigController } from './payroll-config.controller';
import { PayrollConfigService } from './payroll-config.service';
import { PayrollIntegrationController } from './payroll-integration.controller';
import { PayrollIntegrationService } from './payroll-integration.service';
import { PayrollPaymentController } from './payroll-payment.controller';
import { PayrollPaymentService } from './payroll-payment.service';
import { PayrollReportsController } from './payroll-reports.controller';
import { PayrollReportsService } from './payroll-reports.service';
import { PayrollRunController } from './payroll-run.controller';
import { PayrollRunService } from './payroll-run.service';
import { PayslipController } from './payslip.controller';
import { PayslipService } from './payslip.service';
import { SalaryStructureController } from './salary-structure.controller';
import { SalaryStructureService } from './salary-structure.service';

@Module({
  imports: [AuthModule],
  controllers: [
    PayrollConfigController,
    SalaryStructureController,
    PayrollIntegrationController,
    PayrollRunController,
    PayslipController,
    PayrollPaymentController,
    PayrollReportsController,
  ],
  providers: [
    PayrollCalculatorService,
    PayrollConfigService,
    SalaryStructureService,
    PayrollIntegrationService,
    PayrollRunService,
    PayslipService,
    PayrollPaymentService,
    PayrollReportsService,
  ],
  exports: [
    PayrollCalculatorService,
    PayrollConfigService,
    SalaryStructureService,
    PayrollIntegrationService,
    PayrollRunService,
    PayslipService,
    PayrollPaymentService,
    PayrollReportsService,
  ],
})
export class PayrollModule {}
