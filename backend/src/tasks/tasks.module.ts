import { Module } from '@nestjs/common';
import { RescheduleModule } from '../reschedule/reschedule.module';
import { ScheduleModule } from '../schedule/schedule.module';
import { TasksController } from './tasks.controller';
import { TasksService } from './tasks.service';

@Module({
  imports: [ScheduleModule, RescheduleModule],
  controllers: [TasksController],
  providers: [TasksService],
  exports: [TasksService],
})
export class TasksModule {}
