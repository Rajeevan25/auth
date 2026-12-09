import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { AuthGuard, AuthenticatedRequest } from '../auth/auth.guard';
import { RolesGuard } from '../auth/roles.guard';
import { IntranetService } from './intranet.service';

@Controller('intranet')
@UseGuards(AuthGuard, RolesGuard)
export class IntranetController {
  constructor(private readonly service: IntranetService) {}

  @Get('feed')
  async feed(@Req() req: AuthenticatedRequest, @Query('type') type?: string) {
    return {
      success: true,
      data: await this.service.listFeed(req.user!.userId, type),
    };
  }

  @Post('posts')
  async createPost(
    @Req() req: AuthenticatedRequest,
    @Body()
    body: {
      postType?: string;
      title: string;
      body: string;
      isPinned?: boolean;
      requiresAck?: boolean;
      eventDate?: string;
      eventLoc?: string;
      pollOptions?: string[];
    },
  ) {
    return {
      success: true,
      data: await this.service.createPost(req.user!.userId, body),
    };
  }

  @Post('posts/:id/react')
  async react(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: { emoji?: string },
  ) {
    return {
      success: true,
      data: await this.service.toggleReaction(id, req.user!.userId, body?.emoji),
    };
  }

  @Post('posts/:id/comments')
  async comment(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: { body: string },
  ) {
    return {
      success: true,
      data: await this.service.addComment(id, req.user!.userId, body.body),
    };
  }

  @Post('posts/:id/acknowledge')
  async acknowledge(@Req() req: AuthenticatedRequest, @Param('id') id: string) {
    return {
      success: true,
      data: await this.service.acknowledgeAnnouncement(id, req.user!.userId),
    };
  }

  @Post('posts/:id/vote')
  async vote(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Body() body: { optionId: string },
  ) {
    return {
      success: true,
      data: await this.service.votePoll(id, body.optionId, req.user!.userId),
    };
  }
}
