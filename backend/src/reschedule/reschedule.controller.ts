import { Body, Controller, Get, Param, ParseIntPipe, Post, UseGuards } from '@nestjs/common';
import { AuthUser, CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AcceptProposalDto } from './dto/accept-proposal.dto';
import { RescheduleService } from './reschedule.service';

@UseGuards(JwtAuthGuard)
@Controller('reschedule')
export class RescheduleController {
  constructor(private readonly reschedule: RescheduleService) {}

  @Get('pending')
  pending(@CurrentUser() user: AuthUser) {
    return this.reschedule.detect(user.userId);
  }

  @Get('history')
  history(@CurrentUser() user: AuthUser) {
    return this.reschedule.history(user.userId);
  }

  @Post('check')
  async check(@CurrentUser() user: AuthUser) {
    await this.reschedule.check(user.userId, 'manual', 'You asked for a recalculation. Here is an updated plan.');
    return this.reschedule.getPending(user.userId);
  }

  @Post(':id/accept')
  accept(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number, @Body() dto: AcceptProposalDto) {
    return this.reschedule.accept(user.userId, id, dto);
  }

  @Post(':id/reject')
  reject(@CurrentUser() user: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.reschedule.reject(user.userId, id);
  }
}
