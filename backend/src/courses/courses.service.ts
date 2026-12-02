import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RescheduleService } from '../reschedule/reschedule.service';
import { CreateCourseDto, UpdateCourseDto } from './dto/course.dto';

@Injectable()
export class CoursesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reschedule: RescheduleService,
  ) {}

  async findAll(userId: number) {
    const courses = await this.prisma.course.findMany({
      where: { userId },
      orderBy: { createdAt: 'asc' },
      include: { tasks: { select: { status: true } } },
    });
    return courses.map(({ tasks, ...course }) => ({
      ...course,
      taskCount: tasks.length,
      completedCount: tasks.filter((t) => t.status === 'COMPLETED').length,
    }));
  }

  create(userId: number, dto: CreateCourseDto) {
    return this.prisma.course.create({
      data: { userId, name: dto.name.trim(), code: dto.code?.trim() || null, color: dto.color ?? '#6366f1' },
    });
  }

  async update(userId: number, id: number, dto: UpdateCourseDto) {
    await this.ensureOwner(userId, id);
    return this.prisma.course.update({ where: { id }, data: dto });
  }

  async remove(userId: number, id: number) {
    await this.ensureOwner(userId, id);
    const taskCount = await this.prisma.task.count({ where: { courseId: id } });
    await this.prisma.course.delete({ where: { id } });
    if (taskCount > 0) {
      await this.reschedule.check(userId, 'course_deleted', 'A course and its tasks were removed. Their study time can be reassigned.');
    }
    return { success: true };
  }

  private async ensureOwner(userId: number, id: number) {
    const course = await this.prisma.course.findFirst({ where: { id, userId } });
    if (!course) {
      throw new NotFoundException('Course not found');
    }
    return course;
  }
}
