import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { TimesheetCalculatorService } from './timesheet-calculator.service';
import { TimesheetController } from './timesheet.controller';
import { TimesheetService } from './timesheet.service';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [TimesheetController],
  providers: [TimesheetService, TimesheetCalculatorService],
  exports: [TimesheetService, TimesheetCalculatorService],
})
export class TimesheetModule {}
