import {
  Body,
  Controller,
  Get,
  Post,
  Put,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { UserRole } from '@prisma/client';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { ZodValidationPipe } from '../common/pipes/zod-validation.pipe';
import {
  CreateExpenseDto,
  createExpenseSchema,
  ListExpensesQueryDto,
  listExpensesQuerySchema,
  UpdateRetentionConfigDto,
  updateRetentionConfigSchema,
} from './dto/recruitment-phase5.dto';
import { RecruitmentPhase5Service } from './recruitment-phase5.service';
import { RecruitmentActor } from './recruitment.service';

function toActor(req: AuthenticatedRequest): RecruitmentActor {
  return {
    userId: req.user!.userId,
    role: req.user!.role as UserRole,
  };
}

@Controller('recruitment')
@UseGuards(AuthGuard, RolesGuard)
export class RecruitmentPhase5Controller {
  constructor(private readonly phase5Service: RecruitmentPhase5Service) {}

  @Get('analytics')
  async getAnalytics(@Req() req: AuthenticatedRequest) {
    const analytics = await this.phase5Service.getAnalytics(toActor(req));
    return { success: true, analytics };
  }

  @Get('expenses')
  async listExpenses(
    @Req() req: AuthenticatedRequest,
    @Query(new ZodValidationPipe(listExpensesQuerySchema))
    query: ListExpensesQueryDto,
  ) {
    const expenses = await this.phase5Service.listExpenses(toActor(req), query);
    return { success: true, expenses };
  }

  @Post('expenses')
  async createExpense(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(createExpenseSchema)) body: CreateExpenseDto,
  ) {
    const expense = await this.phase5Service.createExpense(toActor(req), body);
    return { success: true, expense };
  }

  @Get('retention-config')
  async getRetentionConfig() {
    const config = await this.phase5Service.getRetentionConfig();
    return { success: true, config };
  }

  @Put('retention-config')
  async updateRetentionConfig(
    @Req() req: AuthenticatedRequest,
    @Body(new ZodValidationPipe(updateRetentionConfigSchema))
    body: UpdateRetentionConfigDto,
  ) {
    const config = await this.phase5Service.updateRetentionConfig(
      toActor(req),
      body,
    );
    return { success: true, config };
  }

  @Post('retention/run')
  async runRetention(@Req() req: AuthenticatedRequest) {
    const result = await this.phase5Service.runRetentionAnonymization(
      toActor(req),
    );
    return { success: true, ...result };
  }
}
