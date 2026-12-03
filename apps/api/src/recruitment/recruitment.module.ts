import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { MailModule } from '../mail/mail.module';
import { CandidatePortalService } from './candidate-portal.service';
import { PublicCareersController } from './public-careers.controller';
import { RecruitmentPhase2Controller } from './recruitment-phase2.controller';
import { RecruitmentPhase2Service } from './recruitment-phase2.service';
import { RecruitmentPhase3Controller } from './recruitment-phase3.controller';
import { RecruitmentPhase3Service } from './recruitment-phase3.service';
import { RecruitmentPhase4Controller } from './recruitment-phase4.controller';
import { RecruitmentPhase4Service } from './recruitment-phase4.service';
import { RecruitmentPhase5Controller } from './recruitment-phase5.controller';
import { RecruitmentPhase5Service } from './recruitment-phase5.service';
import { RecruitmentController } from './recruitment.controller';
import { RecruitmentService } from './recruitment.service';
import { RecruitmentStorageService } from './storage.service';

@Module({
  imports: [AuthModule, MailModule],
  controllers: [
    RecruitmentController,
    RecruitmentPhase2Controller,
    RecruitmentPhase3Controller,
    RecruitmentPhase4Controller,
    RecruitmentPhase5Controller,
    PublicCareersController,
  ],
  providers: [
    RecruitmentService,
    RecruitmentPhase2Service,
    RecruitmentPhase3Service,
    RecruitmentPhase4Service,
    RecruitmentPhase5Service,
    CandidatePortalService,
    RecruitmentStorageService,
  ],
  exports: [
    RecruitmentService,
    RecruitmentPhase2Service,
    RecruitmentPhase3Service,
    RecruitmentPhase4Service,
    RecruitmentPhase5Service,
    CandidatePortalService,
    RecruitmentStorageService,
  ],
})
export class RecruitmentModule {}
