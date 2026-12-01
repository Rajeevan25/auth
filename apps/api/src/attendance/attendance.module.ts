import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { TimesheetCalculatorService } from '../timesheet/timesheet-calculator.service';
import { AttendanceController } from './attendance.controller';
import { AttendanceService } from './attendance.service';
import { HrAttendanceController } from './hr-attendance.controller';
import { HrAttendanceService } from './hr-attendance.service';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [AttendanceController, HrAttendanceController],
  providers: [AttendanceService, HrAttendanceService, TimesheetCalculatorService],
  exports: [AttendanceService, HrAttendanceService],
})
export class AttendanceModule {}
