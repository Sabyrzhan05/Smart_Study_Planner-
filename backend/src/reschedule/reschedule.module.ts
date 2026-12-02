import { Module } from '@nestjs/common';
import { ScheduleModule } from '../schedule/schedule.module';
import { RescheduleController } from './reschedule.controller';
import { RescheduleService } from './reschedule.service';

@Module({
  imports: [ScheduleModule],
  controllers: [RescheduleController],
  providers: [RescheduleService],
  exports: [RescheduleService],
})
export class RescheduleModule {}
