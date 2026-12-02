import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import type { Response } from 'express';
import { AuthUser, CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { MediaKind } from '../common/media.utils';
import { ChangePasswordDto, UpdateProfileDto } from './dto/profile.dto';
import { ProfileService } from './profile.service';

const parseKind = (kind: string): MediaKind => {
  if (kind !== 'avatar' && kind !== 'cover') throw new BadRequestException('Unknown image type');
  return kind;
};

@Controller('profile')
export class ProfileController {
  constructor(private readonly profile: ProfileService) {}

  @UseGuards(JwtAuthGuard)
  @Get()
  get(@CurrentUser() user: AuthUser) {
    return this.profile.getProfile(user.userId);
  }

  @UseGuards(JwtAuthGuard)
  @Patch()
  update(@CurrentUser() user: AuthUser, @Body() dto: UpdateProfileDto) {
    return this.profile.update(user.userId, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Patch('password')
  changePassword(@CurrentUser() user: AuthUser, @Body() dto: ChangePasswordDto) {
    return this.profile.changePassword(user.userId, dto);
  }

  @UseGuards(JwtAuthGuard)
  @Post(':kind')
  @UseInterceptors(FileInterceptor('file', { limits: { fileSize: 6 * 1024 * 1024 } }))
  upload(@CurrentUser() user: AuthUser, @Param('kind') kind: string, @UploadedFile() file: Express.Multer.File) {
    return this.profile.saveMedia(user.userId, parseKind(kind), file);
  }

  @UseGuards(JwtAuthGuard)
  @Delete(':kind')
  remove(@CurrentUser() user: AuthUser, @Param('kind') kind: string) {
    return this.profile.removeMedia(user.userId, parseKind(kind));
  }

  @Get('media/:userId/:kind')
  async media(@Param('userId', ParseIntPipe) userId: number, @Param('kind') kind: string, @Res() res: Response) {
    const media = await this.profile.getMedia(userId, parseKind(kind));
    res.setHeader('Content-Type', media.mimeType);
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    res.send(Buffer.from(media.data));
  }
}
