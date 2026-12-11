import { Global, Module } from '@nestjs/common';
import { FileStorageService } from './file-storage.service';
import { WorkAccessService } from './work-access.service';
import { WorkScopeService } from './work-scope.service';
import { WorkflowEngineService } from './workflow-engine.service';

@Global()
@Module({
  providers: [
    WorkAccessService,
    WorkScopeService,
    WorkflowEngineService,
    FileStorageService,
  ],
  exports: [
    WorkAccessService,
    WorkScopeService,
    WorkflowEngineService,
    FileStorageService,
  ],
})
export class WorkAccessModule {}
