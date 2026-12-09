import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { SuccessionController } from './succession.controller';
import { SuccessionService } from './succession.service';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [SuccessionController],
  providers: [SuccessionService],
  exports: [SuccessionService],
})
export class SuccessionModule {}
