import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { RosteringController } from './rostering.controller';
import { RosteringService } from './rostering.service';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [RosteringController],
  providers: [RosteringService],
  exports: [RosteringService],
})
export class RosteringModule {}
