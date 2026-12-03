import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module';
import { HrOverviewController } from './hr-overview.controller';
import { HrOverviewService } from './hr-overview.service';

@Module({
  imports: [PrismaModule],
  controllers: [HrOverviewController],
  providers: [HrOverviewService],
})
export class HrOverviewModule {}
