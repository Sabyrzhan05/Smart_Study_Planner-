import { Module } from '@nestjs/common';
import { RescheduleModule } from '../reschedule/reschedule.module';
import { ScheduleModule } from '../schedule/schedule.module';
import { DashboardController } from './dashboard.controller';
import { DashboardService } from './dashboard.service';

@Module({
  imports: [ScheduleModule, RescheduleModule],
  controllers: [DashboardController],
  providers: [DashboardService],
})
export class DashboardModule {}
