import { Body, Controller, Get, Patch, Post, Query, Req } from '@nestjs/common';
import { Gender } from '@prisma/client';
import type { FastifyRequest } from 'fastify';
import { z } from 'zod';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import { OnboardingService } from './onboarding.service';

const profileSchema = z.object({
  phone: z.string().max(40).optional(),
  address: z.string().max(300).optional(),
  city: z.string().max(100).optional(),
  state: z.string().max(100).optional(),
  country: z.string().max(100).optional(),
  postalCode: z.string().max(20).optional(),
  dateOfBirth: z.string().optional(),
  gender: z.nativeEnum(Gender).optional(),
  maritalStatus: z.string().max(30).optional(),
  emergencyContactName: z.string().max(120).optional(),
  emergencyContactPhone: z.string().max(40).optional(),
  emergencyContactRelation: z.string().max(60).optional(),
  bankName: z.string().max(120).optional(),
  bankBranch: z.string().max(120).optional(),
  accountHolderName: z.string().max(120).optional(),
  accountNumber: z.string().max(60).optional(),
});

const ackPolicySchema = z.object({
  policyTitle: z.string().trim().min(1).max(200),
});

@Controller('preboarding')
export class PreboardingController {
  constructor(private readonly service: OnboardingService) {}

  @Get('portal')
  async getPortal(@Query('token') token: string) {
    const data = await this.service.getPreboardingPortal(token);
    return { success: true, data };
  }

  @Patch('profile')
  async saveProfile(
    @Query('token') token: string,
    @Body(new ZodValidationPipe(profileSchema)) body: z.infer<typeof profileSchema>,
  ) {
    const data = await this.service.savePreboardingProfile(token, body);
    return { success: true, data };
  }

  @Post('acknowledge-policy')
  async ackPolicy(
    @Req() req: FastifyRequest,
    @Query('token') token: string,
    @Body(new ZodValidationPipe(ackPolicySchema)) body: z.infer<typeof ackPolicySchema>,
  ) {
    const data = await this.service.acknowledgePolicy(token, body.policyTitle, req.ip);
    return { success: true, data };
  }
}
