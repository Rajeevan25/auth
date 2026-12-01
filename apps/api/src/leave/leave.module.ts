import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { LeaveAdminController } from './leave-admin.controller';
import { LeaveAdminService } from './leave-admin.service';
import { LeaveApprovalController } from './leave-approval.controller';
import { LeaveApprovalService } from './leave-approval.service';
import { LeaveBalanceService } from './leave-balance.service';
import { LeaveCalculatorService } from './leave-calculator.service';
import { LeaveController } from './leave.controller';
import { LeaveWorkflowService } from './leave-workflow.service';
import { LeaveService } from './leave.service';

@Module({
  imports: [AuthModule],
  controllers: [LeaveController, LeaveApprovalController, LeaveAdminController],
  providers: [
    LeaveCalculatorService,
    LeaveBalanceService,
    LeaveWorkflowService,
    LeaveService,
    LeaveApprovalService,
    LeaveAdminService,
  ],
  exports: [LeaveService, LeaveBalanceService, LeaveCalculatorService],
})
export class LeaveModule {}
