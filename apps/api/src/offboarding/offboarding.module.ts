import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { LifecycleModule } from '../lifecycle/lifecycle.module';
import { PrismaModule } from '../prisma/prisma.module';
import { OffboardingController } from './offboarding.controller';
import { OffboardingService } from './offboarding.service';
import { SettlementController } from './settlement.controller';
import { SettlementService } from './settlement.service';
import { SettlementProvidersService } from './settlement-providers.service';

@Module({
  imports: [PrismaModule, AuthModule, LifecycleModule],
  controllers: [OffboardingController, SettlementController],
  providers: [OffboardingService, SettlementService, SettlementProvidersService],
  exports: [OffboardingService, SettlementService],
})
export class OffboardingModule {}
