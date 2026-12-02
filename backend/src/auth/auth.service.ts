import { ConflictException, Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import * as bcrypt from 'bcryptjs';
import { mediaUrl } from '../common/media.utils';
import { PrismaService } from '../prisma/prisma.service';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
  ) {}

  async register(dto: RegisterDto) {
    const email = dto.email.toLowerCase().trim();
    const exists = await this.prisma.user.findUnique({ where: { email } });
    if (exists) {
      throw new ConflictException('An account with this email already exists');
    }
    const passwordHash = await bcrypt.hash(dto.password, 10);
    const user = await this.prisma.user.create({
      data: { name: dto.name.trim(), email, passwordHash },
    });
    await this.prisma.availability.createMany({
      data: [1, 2, 3, 4, 5].map((dayOfWeek) => ({
        userId: user.id,
        dayOfWeek,
        startTime: '18:00',
        endTime: '21:00',
      })),
    });
    return this.buildResponse(user);
  }

  async login(dto: LoginDto) {
    const email = dto.email.toLowerCase().trim();
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: { media: { select: { kind: true, updatedAt: true } } },
    });
    if (!user || !(await bcrypt.compare(dto.password, user.passwordHash))) {
      throw new UnauthorizedException('Invalid email or password');
    }
    return this.buildResponse(user);
  }

  async me(userId: number) {
    const user = await this.prisma.user.findUniqueOrThrow({
      where: { id: userId },
      include: { media: { select: { kind: true, updatedAt: true } } },
    });
    return this.publicUser(user);
  }

  private publicUser(user: { id: number; name: string; email: string; media?: { kind: string; updatedAt: Date }[] }) {
    return {
      id: user.id,
      name: user.name,
      email: user.email,
      avatarUrl: mediaUrl(user.id, 'avatar', user.media ?? []),
    };
  }

  private buildResponse(user: { id: number; name: string; email: string; media?: { kind: string; updatedAt: Date }[] }) {
    const accessToken = this.jwt.sign({ sub: user.id, email: user.email });
    return { accessToken, user: this.publicUser(user) };
  }
}
