import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PerformanceController } from './performance.controller';
import { PerformanceService } from './performance.service';
import { KpiSyncService } from './kpi-sync.service';

@Module({
  imports: [AuthModule],
  controllers: [PerformanceController],
  providers: [PerformanceService, KpiSyncService],
  exports: [PerformanceService, KpiSyncService],
})
export class PerformanceModule {}
