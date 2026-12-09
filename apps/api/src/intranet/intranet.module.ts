import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { IntranetController } from './intranet.controller';
import { IntranetService } from './intranet.service';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [IntranetController],
  providers: [IntranetService],
  exports: [IntranetService],
})
export class IntranetModule {}
