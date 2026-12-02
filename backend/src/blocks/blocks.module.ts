import { Module } from '@nestjs/common';
import { RescheduleModule } from '../reschedule/reschedule.module';
import { ScheduleModule } from '../schedule/schedule.module';
import { TasksModule } from '../tasks/tasks.module';
import { BlocksController } from './blocks.controller';
import { BlocksService } from './blocks.service';

@Module({
  imports: [ScheduleModule, RescheduleModule, TasksModule],
  controllers: [BlocksController],
  providers: [BlocksService],
  exports: [BlocksService],
})
export class BlocksModule {}
