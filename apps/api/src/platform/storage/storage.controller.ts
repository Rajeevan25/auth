import {
  Controller,
  Get,
  Param,
  Post,
  Query,
  Req,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { FastifyReply } from 'fastify';
import { AuthGuard, AuthenticatedRequest } from '../../auth/auth.guard';
import { BadRequestError } from '../../utils/errors';
import { DocumentStorageService } from './document-storage.service';

@Controller('files')
export class StorageController {
  constructor(private readonly storageService: DocumentStorageService) {}

  @Post(':id/link')
  @UseGuards(AuthGuard)
  async issueLink(
    @Req() req: AuthenticatedRequest,
    @Param('id') id: string,
    @Query('purpose') purpose?: string,
  ) {
    const data = await this.storageService.issueDownloadLink({
      objectId: id,
      userId: req.user!.userId,
      userRole: req.user!.role,
      purpose,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });
    return { success: true, data };
  }

  @Get('download')
  @UseGuards(AuthGuard)
  async download(
    @Req() req: AuthenticatedRequest,
    @Res() reply: FastifyReply,
    @Query('token') token?: string,
  ) {
    if (!token) {
      throw new BadRequestError('Download token is required');
    }
    const file = await this.storageService.downloadByToken({
      token,
      actorUserId: req.user!.userId,
      ipAddress: req.ip,
      userAgent: req.headers['user-agent'],
    });

    reply
      .header('Content-Type', file.detectedMime)
      .header('Content-Disposition', `attachment; filename="${file.originalName}"`)
      .header('X-Content-Type-Options', 'nosniff')
      .header('Cache-Control', 'no-store')
      .send(file.buffer);
  }
}
