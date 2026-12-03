import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { MailModule } from '../mail/mail.module';
import { CandidatePortalService } from './candidate-portal.service';
import { PublicCareersController } from './public-careers.controller';
import { RecruitmentPhase2Controller } from './recruitment-phase2.controller';
import { RecruitmentPhase2Service } from './recruitment-phase2.service';
import { RecruitmentController } from './recruitment.controller';
import { RecruitmentService } from './recruitment.service';
import { RecruitmentStorageService } from './storage.service';

@Module({
  imports: [AuthModule, MailModule],
  controllers: [
    RecruitmentController,
    RecruitmentPhase2Controller,
    PublicCareersController,
  ],
  providers: [
    RecruitmentService,
    RecruitmentPhase2Service,
    CandidatePortalService,
    RecruitmentStorageService,
  ],
  exports: [
    RecruitmentService,
    RecruitmentPhase2Service,
    CandidatePortalService,
    RecruitmentStorageService,
  ],
})
export class RecruitmentModule {}
