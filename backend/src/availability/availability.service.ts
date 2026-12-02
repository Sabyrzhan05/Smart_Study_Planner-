import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { RescheduleService } from '../reschedule/reschedule.service';
import { ReplaceAvailabilityDto } from './dto/availability.dto';

const toMinutes = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return h * 60 + m;
};

@Injectable()
export class AvailabilityService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly reschedule: RescheduleService,
  ) {}

  async findAll(userId: number) {
    const slots = await this.prisma.availability.findMany({ where: { userId } });
    const order = (d: number) => (d + 6) % 7;
    const sorted = slots.sort((a, b) => order(a.dayOfWeek) - order(b.dayOfWeek) || toMinutes(a.startTime) - toMinutes(b.startTime));
    const weeklyHours = sorted.reduce((sum, s) => sum + (toMinutes(s.endTime) - toMinutes(s.startTime)) / 60, 0);
    return { slots: sorted, weeklyHours: Math.round(weeklyHours * 100) / 100 };
  }

  async replace(userId: number, dto: ReplaceAvailabilityDto) {
    const slots = [...dto.slots].sort((a, b) => a.dayOfWeek - b.dayOfWeek || toMinutes(a.startTime) - toMinutes(b.startTime));
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      if (toMinutes(s.endTime) <= toMinutes(s.startTime)) {
        throw new BadRequestException('Each time block must end after it starts');
      }
      const prev = slots[i - 1];
      if (prev && prev.dayOfWeek === s.dayOfWeek && toMinutes(s.startTime) < toMinutes(prev.endTime)) {
        throw new BadRequestException('Time blocks on the same day cannot overlap');
      }
    }
    await this.prisma.$transaction([
      this.prisma.availability.deleteMany({ where: { userId } }),
      this.prisma.availability.createMany({ data: slots.map((s) => ({ ...s, userId })) }),
    ]);
    await this.reschedule.check(userId, 'availability_changed', 'Your available study time changed. Here is a plan that fits the new hours.');
    return this.findAll(userId);
  }
}
