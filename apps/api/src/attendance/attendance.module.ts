import { Module } from '@nestjs/common';
import { AuditModule } from '../audit/audit.module';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { TimesheetCalculatorService } from '../timesheet/timesheet-calculator.service';
import { AttendanceAutoCloseService } from './attendance-auto-close.service';
import { AttendanceController } from './attendance.controller';
import { AttendanceService } from './attendance.service';
import { HrAttendanceController } from './hr-attendance.controller';
import { HrAttendanceService } from './hr-attendance.service';

@Module({
  imports: [PrismaModule, AuthModule, AuditModule],
  controllers: [AttendanceController, HrAttendanceController],
  providers: [
    AttendanceService,
    AttendanceAutoCloseService,
    HrAttendanceService,
    TimesheetCalculatorService,
  ],
  exports: [AttendanceService, AttendanceAutoCloseService, HrAttendanceService],
})
export class AttendanceModule {}
