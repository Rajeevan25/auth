import { Global, Module } from '@nestjs/common';
import { FileStorageService } from './file-storage.service';
import { WorkAccessService } from './work-access.service';
import { WorkflowEngineService } from './workflow-engine.service';

@Global()
@Module({
  providers: [WorkAccessService, WorkflowEngineService, FileStorageService],
  exports: [WorkAccessService, WorkflowEngineService, FileStorageService],
})
export class WorkAccessModule {}
