import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PrismaModule } from '../prisma/prisma.module';
import { SkillsCareerController } from './skills-career.controller';
import { SkillsCareerService } from './skills-career.service';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [SkillsCareerController],
  providers: [SkillsCareerService],
  exports: [SkillsCareerService],
})
export class SkillsCareerModule {}
