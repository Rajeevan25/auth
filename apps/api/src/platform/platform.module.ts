import { Global, Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { MailModule } from '../mail/mail.module';
import { PrismaModule } from '../prisma/prisma.module';
import { AccessController, AccessScopeService } from './access/access-scope.service';
import { ApprovalsController } from './approvals/approvals.controller';
import { ApprovalsService } from './approvals/approvals.service';
import { ESignController } from './esign/esign.controller';
import { ESignService } from './esign/esign.service';
import { NotificationsController } from './notifications/notifications.controller';
import { NotificationsService } from './notifications/notifications.service';
import { NumberingService } from './numbering/numbering.service';
import { JobRunnerService } from './scheduler/job-runner.service';
import { ScheduledActionService } from './scheduler/scheduled-action.service';
import { SchedulerService } from './scheduler/scheduler.service';
import { DocumentStorageService } from './storage/document-storage.service';
import { StorageController } from './storage/storage.controller';
import { TemplatesController } from './templates/templates.controller';
import { TemplatesService } from './templates/templates.service';

@Global()
@Module({
  imports: [PrismaModule, MailModule, AuthModule],
  controllers: [
    ApprovalsController,
    NotificationsController,
    StorageController,
    TemplatesController,
    ESignController,
    AccessController,
  ],
  providers: [
    NumberingService,
    JobRunnerService,
    SchedulerService,
    ScheduledActionService,
    NotificationsService,
    ApprovalsService,
    DocumentStorageService,
    TemplatesService,
    ESignService,
    AccessScopeService,
  ],
  exports: [
    NumberingService,
    JobRunnerService,
    SchedulerService,
    ScheduledActionService,
    NotificationsService,
    ApprovalsService,
    DocumentStorageService,
    TemplatesService,
    ESignService,
    AccessScopeService,
  ],
})
export class PlatformModule {}
