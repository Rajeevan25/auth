import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { GrievanceController } from './grievance.controller';
import { GrievanceService } from './grievance.service';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [GrievanceController],
  providers: [GrievanceService],
  exports: [GrievanceService],
})
export class GrievanceModule {}
