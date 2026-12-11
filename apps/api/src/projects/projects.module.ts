import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { ProjectGovernanceService } from './project-governance.service';
import { ProjectsController } from './projects.controller';
import { ProjectsService } from './projects.service';

@Module({
  imports: [AuthModule],
  controllers: [ProjectsController],
  providers: [ProjectsService, ProjectGovernanceService],
  exports: [ProjectsService, ProjectGovernanceService],
})
export class ProjectsModule {}
