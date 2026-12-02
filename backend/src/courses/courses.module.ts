import { Module } from '@nestjs/common';
import { RescheduleModule } from '../reschedule/reschedule.module';
import { CoursesController } from './courses.controller';
import { CoursesService } from './courses.service';

@Module({
  imports: [RescheduleModule],
  controllers: [CoursesController],
  providers: [CoursesService],
})
export class CoursesModule {}
