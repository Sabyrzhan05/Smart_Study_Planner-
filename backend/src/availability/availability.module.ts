import { Module } from '@nestjs/common';
import { RescheduleModule } from '../reschedule/reschedule.module';
import { AvailabilityController } from './availability.controller';
import { AvailabilityService } from './availability.service';

@Module({
  imports: [RescheduleModule],
  controllers: [AvailabilityController],
  providers: [AvailabilityService],
})
export class AvailabilityModule {}
