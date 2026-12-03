import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { FinanceController } from './finance.controller';
import { FinanceService } from './finance.service';
import { FinanceOperationsController } from './finance-operations.controller';
import { FinanceOperationsService } from './finance-operations.service';
import { FinanceOverviewService } from './finance-overview.service';

@Module({
  imports: [PrismaModule],
  controllers: [FinanceController, FinanceOperationsController],
  providers: [FinanceService, FinanceOperationsService, FinanceOverviewService],
  exports: [FinanceService, FinanceOperationsService, FinanceOverviewService],
})
export class FinanceModule {}
