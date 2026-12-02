import { Controller, Get, Post, UseGuards } from '@nestjs/common';
import { AuthUser, CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ScheduleService } from './schedule.service';

@UseGuards(JwtAuthGuard)
@Controller('schedule')
export class ScheduleController {
  constructor(private readonly schedule: ScheduleService) {}

  @Post('generate')
  generate(@CurrentUser() user: AuthUser) {
    return this.schedule.generate(user.userId);
  }

  @Get('preview')
  preview(@CurrentUser() user: AuthUser) {
    return this.schedule.preview(user.userId);
  }
}
