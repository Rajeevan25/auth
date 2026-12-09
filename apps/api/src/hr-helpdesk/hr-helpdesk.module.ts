import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { HrHelpdeskController } from './hr-helpdesk.controller';
import { HrHelpdeskService } from './hr-helpdesk.service';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [HrHelpdeskController],
  providers: [HrHelpdeskService],
  exports: [HrHelpdeskService],
})
export class HrHelpdeskModule {}
