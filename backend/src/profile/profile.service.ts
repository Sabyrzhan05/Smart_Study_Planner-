import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import * as bcrypt from 'bcryptjs';
import { addDays, DAY, hoursBetween, round2, startOfDay, startOfWeek } from '../common/date.utils';
import { MediaKind, mediaUrl } from '../common/media.utils';
import { PrismaService } from '../prisma/prisma.service';
import { ChangePasswordDto, UpdateProfileDto } from './dto/profile.dto';

const LIMITS: Record<MediaKind, number> = { avatar: 2 * 1024 * 1024, cover: 5 * 1024 * 1024 };
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp'];
const HEATMAP_WEEKS = 18;

const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

@Injectable()
export class ProfileService {
  constructor(private readonly prisma: PrismaService) {}

  async getProfile(userId: number) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: { media: { select: { kind: true, updatedAt: true } } },
    });
    if (!user) throw new NotFoundException('User not found');
    const stats = await this.stats(userId, user.weeklyGoalHours);
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      bio: user.bio,
      university: user.university,
      major: user.major,
      studyYear: user.studyYear,
      weeklyGoalHours: user.weeklyGoalHours,
      createdAt: user.createdAt,
      avatarUrl: mediaUrl(user.id, 'avatar', user.media),
      coverUrl: mediaUrl(user.id, 'cover', user.media),
      stats,
    };
  }

  async update(userId: number, dto: UpdateProfileDto) {
    const clean = (v?: string) => (v === undefined ? undefined : v.trim() || null);
    await this.prisma.user.update({
      where: { id: userId },
      data: {
        name: dto.name?.trim(),
        bio: clean(dto.bio),
        university: clean(dto.university),
        major: clean(dto.major),
        studyYear: clean(dto.studyYear),
        weeklyGoalHours: dto.weeklyGoalHours,
      },
    });
    return this.getProfile(userId);
  }

  async changePassword(userId: number, dto: ChangePasswordDto) {
    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: userId } });
    if (!(await bcrypt.compare(dto.currentPassword, user.passwordHash))) {
      throw new BadRequestException('Current password is incorrect');
    }
    await this.prisma.user.update({
      where: { id: userId },
      data: { passwordHash: await bcrypt.hash(dto.newPassword, 10) },
    });
    return { success: true };
  }

  async saveMedia(userId: number, kind: MediaKind, file?: Express.Multer.File) {
    if (!file) throw new BadRequestException('Choose an image to upload');
    if (!ALLOWED.includes(file.mimetype)) throw new BadRequestException('Use a JPG, PNG or WebP image');
    if (file.size > LIMITS[kind]) {
      throw new BadRequestException(`The image is too large. The limit is ${LIMITS[kind] / 1024 / 1024} MB`);
    }
    const data = new Uint8Array(file.buffer);
    await this.prisma.userMedia.upsert({
      where: { userId_kind: { userId, kind } },
      create: { userId, kind, data, mimeType: file.mimetype },
      update: { data, mimeType: file.mimetype },
    });
    return this.getProfile(userId);
  }

  async removeMedia(userId: number, kind: MediaKind) {
    await this.prisma.userMedia.deleteMany({ where: { userId, kind } });
    return this.getProfile(userId);
  }

  async getMedia(userId: number, kind: MediaKind) {
    const media = await this.prisma.userMedia.findUnique({ where: { userId_kind: { userId, kind } } });
    if (!media) throw new NotFoundException('Image not found');
    return media;
  }

  private async stats(userId: number, weeklyGoalHours: number) {
    const now = new Date();
    const today = startOfDay(now);
    const heatmapStart = addDays(startOfWeek(now), -7 * (HEATMAP_WEEKS - 1));
    const weekStart = startOfWeek(now);

    const [completed, missedCount, tasksDone, acceptedReroutes] = await Promise.all([
      this.prisma.studyBlock.findMany({
        where: { userId, status: 'COMPLETED' },
        select: { start: true, end: true },
        orderBy: { start: 'asc' },
      }),
      this.prisma.studyBlock.count({ where: { userId, status: 'MISSED' } }),
      this.prisma.task.findMany({
        where: { userId, status: 'COMPLETED' },
        select: { dueDate: true, completedAt: true },
      }),
      this.prisma.rescheduleProposal.count({ where: { userId, status: 'ACCEPTED' } }),
    ]);

    const minutesByDay = new Map<string, number>();
    const hoursByWeek = new Map<number, number>();
    let totalHours = 0;
    for (const b of completed) {
      const h = hoursBetween(b.start, b.end);
      totalHours += h;
      const key = dayKey(b.start);
      minutesByDay.set(key, (minutesByDay.get(key) ?? 0) + h * 60);
      const wk = startOfWeek(b.start).getTime();
      hoursByWeek.set(wk, (hoursByWeek.get(wk) ?? 0) + h);
    }

    const heatmap: { date: string; minutes: number }[] = [];
    for (let d = heatmapStart; d <= addDays(weekStart, 6); d = addDays(d, 1)) {
      heatmap.push({ date: dayKey(d), minutes: d > today ? -1 : Math.round(minutesByDay.get(dayKey(d)) ?? 0) });
    }

    let currentStreak = 0;
    let cursor = minutesByDay.has(dayKey(today)) ? today : addDays(today, -1);
    while (minutesByDay.has(dayKey(cursor))) {
      currentStreak++;
      cursor = addDays(cursor, -1);
    }

    const days = [...minutesByDay.keys()].sort();
    let longestStreak = 0;
    let run = 0;
    let prev: Date | null = null;
    for (const k of days) {
      const [y, m, d] = k.split('-').map(Number);
      const date = new Date(y, m - 1, d);
      run = prev && Math.round((date.getTime() - prev.getTime()) / DAY) === 1 ? run + 1 : 1;
      longestStreak = Math.max(longestStreak, run);
      prev = date;
    }

    const thisWeekHours = hoursByWeek.get(weekStart.getTime()) ?? 0;
    const bestWeekHours = Math.max(0, ...hoursByWeek.values());
    const earlyFinishes = tasksDone.filter((t) => t.completedAt && t.dueDate.getTime() - t.completedAt.getTime() >= DAY).length;
    const finishedBlocks = completed.length + missedCount;

    const badges = [
      { id: 'first-session', title: 'First session', description: 'Complete your first study block', earned: completed.length >= 1 },
      { id: 'ten-hours', title: '10 hours in', description: 'Study for 10 hours in total', earned: totalHours >= 10, progress: Math.min(1, totalHours / 10) },
      { id: 'on-a-roll', title: 'On a roll', description: 'Study three days in a row', earned: longestStreak >= 3, progress: Math.min(1, longestStreak / 3) },
      { id: 'full-week', title: 'Full week', description: 'Study seven days in a row', earned: longestStreak >= 7, progress: Math.min(1, longestStreak / 7) },
      { id: 'early-finisher', title: 'Early finisher', description: 'Finish a task at least a day before its deadline', earned: earlyFinishes >= 1 },
      { id: 'back-on-track', title: 'Back on track', description: 'Accept a recalculated plan after falling behind', earned: acceptedReroutes >= 1 },
      { id: 'goal-reached', title: 'Goal reached', description: 'Hit your weekly study goal', earned: bestWeekHours >= weeklyGoalHours, progress: Math.min(1, bestWeekHours / weeklyGoalHours) },
    ];

    return {
      totalHours: round2(totalHours),
      sessions: completed.length,
      completionRate: finishedBlocks ? Math.round((completed.length / finishedBlocks) * 100) : null,
      currentStreak,
      longestStreak,
      tasksCompleted: tasksDone.length,
      earlyFinishes,
      thisWeekHours: round2(thisWeekHours),
      weeklyGoalHours,
      heatmap,
      badges,
    };
  }
}
