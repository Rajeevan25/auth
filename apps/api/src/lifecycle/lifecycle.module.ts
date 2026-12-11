import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { LegalEntitiesController } from './legal-entities.controller';
import { LegalEntitiesService } from './legal-entities.service';
import { LifecycleApplierService } from './lifecycle-applier.service';
import { LifecycleController } from './lifecycle.controller';
import { LifecycleService } from './lifecycle.service';
import { ProbationController } from './probation.controller';
import { ProbationService } from './probation.service';
import { PromotionsTransfersController } from './promotions-transfers.controller';
import { PromotionsTransfersService } from './promotions-transfers.service';
import { LifecycleReportsController } from './lifecycle-reports.controller';
import { LifecycleAutomationService } from './lifecycle-automation.service';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [
    LegalEntitiesController,
    LifecycleController,
    ProbationController,
    PromotionsTransfersController,
    LifecycleReportsController,
  ],
  providers: [
    LegalEntitiesService,
    LifecycleApplierService,
    LifecycleService,
    ProbationService,
    PromotionsTransfersService,
    LifecycleAutomationService,
  ],
  exports: [
    LegalEntitiesService,
    LifecycleApplierService,
    LifecycleService,
    ProbationService,
    PromotionsTransfersService,
    LifecycleAutomationService,
  ],
})
export class LifecycleModule {}
