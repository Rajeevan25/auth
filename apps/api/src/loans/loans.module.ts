import { Global, Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { LifecycleModule } from '../lifecycle/lifecycle.module';
import { OffboardingModule } from '../offboarding/offboarding.module';
import { PrismaModule } from '../prisma/prisma.module';
import { LoanCalculatorService } from './loan-calculator.service';
import { LoansController } from './loans.controller';
import { LoansService } from './loans.service';

@Global()
@Module({
  imports: [PrismaModule, AuthModule, LifecycleModule, OffboardingModule],
  controllers: [LoansController],
  providers: [LoanCalculatorService, LoansService],
  exports: [LoanCalculatorService, LoansService],
})
export class LoansModule {}
