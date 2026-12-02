import { Body, Controller, Get, Put, UseGuards } from '@nestjs/common';
import { AuthUser, CurrentUser } from '../auth/current-user.decorator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AvailabilityService } from './availability.service';
import { ReplaceAvailabilityDto } from './dto/availability.dto';

@UseGuards(JwtAuthGuard)
@Controller('availability')
export class AvailabilityController {
  constructor(private readonly availability: AvailabilityService) {}

  @Get()
  findAll(@CurrentUser() user: AuthUser) {
    return this.availability.findAll(user.userId);
  }

  @Put()
  replace(@CurrentUser() user: AuthUser, @Body() dto: ReplaceAvailabilityDto) {
    return this.availability.replace(user.userId, dto);
  }
}
