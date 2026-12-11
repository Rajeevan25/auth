import { Body, Controller, Get, Param, Post, Req, UseGuards } from '@nestjs/common';
import { z } from 'zod';
import { AuthGuard, AuthenticatedRequest } from '../../auth/auth.guard';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { ESignService } from './esign.service';

const signSchema = z.object({
  consentAccepted: z.boolean(),
  password: z.string().optional(),
  otp: z.string().optional(),
});

@Controller('esign')
@UseGuards(AuthGuard)
export class ESignController {
  constructor(private readonly esignService: ESignService) {}

  @Get('my-pending')
  async myPending(@Req() req: AuthenticatedRequest) {
    const data = await this.esignService.listMyPending(req.user!.userId);
    return { success: true, data };
  }

  @Get('requests/:id')
  async getRequest(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    const data = await this.esignService.getRequestById(id, {
      userId: req.user!.userId,
      role: req.user!.role,
    });
    return { success: true, data };
  }

  @Post('requests/:id/otp')
  async sendOtp(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    const data = await this.esignService.sendStepUpOtp(
      id,
      req.user!.userId,
      req.ip,
      req.headers['user-agent'],
    );
    return { success: true, data };
  }

  @Post('requests/:id/sign')
  async sign(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(signSchema)) body: z.infer<typeof signSchema>,
  ) {
    const data = await this.esignService.sign({
      requestId: id,
      userId: req.user!.userId,
      consentAccepted: body.consentAccepted,
      password: body.password,
      otp: body.otp,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
    return { success: true, data };
  }

  @Get('requests/:id/verify')
  async verify(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    const data = await this.esignService.verifyEvidenceChain(id, {
      userId: req.user!.userId,
      role: req.user!.role,
    });
    return { success: true, data };
  }
}
