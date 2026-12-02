import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { DepartmentGovernanceService } from './department-governance.service';
import { DepartmentsController } from './departments.controller';
import { DepartmentsRepository } from './departments.repository';
import { DepartmentsService } from './departments.service';

@Module({
  imports: [AuthModule],
  controllers: [DepartmentsController],
  providers: [DepartmentsService, DepartmentsRepository, DepartmentGovernanceService],
  exports: [DepartmentsService, DepartmentsRepository, DepartmentGovernanceService],
})
export class DepartmentsModule {}
