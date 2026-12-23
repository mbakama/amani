import { Controller, Get, Param, Res, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Like, Repository } from 'typeorm';
import type { Response } from 'express';
import { join } from 'path';
import { Work, ModerationStatus, WorkSourceType } from './entities/work.entity';
import { ConfigService } from '@nestjs/config';
import { localUploadName } from './local-upload';

@Controller('uploads')
export class UploadsController {
  constructor(@InjectRepository(Work) private worksRepo: Repository<Work>, private config: ConfigService) {}

  @Get(':filename')
  async read(@Param('filename') filename: string, @Res() res: Response) {
    if (!/^[a-f0-9-]{36}\.(mp3|wav|mp4|m4a|ogg|webm)$/.test(filename)) {
      throw new NotFoundException('Media introuvable');
    }
    const works = await this.worksRepo.find({
      where: {
        fileUrl: Like(`%/uploads/${filename}`),
        sourceType: WorkSourceType.FILE,
        moderationStatus: ModerationStatus.PUBLISHED,
      },
      select: ['id', 'fileUrl'],
    });
    if (!works.some(work => localUploadName(work.fileUrl, this.config) === filename)) {
      throw new NotFoundException('Media introuvable');
    }
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
    // sendFile conserve le support Range necessaire aux lecteurs audio/video.
    res.sendFile(filename, { root: join(process.cwd(), 'uploads'), dotfiles: 'deny' }, error => {
      if (error && !res.headersSent) res.status(404).end();
    });
  }
}
