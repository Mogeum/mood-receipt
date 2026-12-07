import {
  ConflictException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import bcrypt from 'bcrypt';
import type { User } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service.js';

/** bcrypt 비용. 높을수록 느리고 안전하다 */
const SALT_ROUNDS = 10;

export interface GoogleProfile {
  googleId: string;
  email: string;
  name: string;
  avatarUrl: string | null;
}

@Injectable()
export class UserService {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * 구글 로그인 시 호출된다.
   * googleId 로 찾아 없으면 생성, 있으면 프로필을 최신화한다.
   * (구글에서 이름·사진을 바꿨을 수 있다)
   */
  async upsertByGoogle(profile: GoogleProfile): Promise<User> {
    return this.prisma.user.upsert({
      where: { googleId: profile.googleId },
      update: {
        name: profile.name,
        avatarUrl: profile.avatarUrl,
      },
      create: {
        googleId: profile.googleId,
        email: profile.email,
        name: profile.name,
        avatarUrl: profile.avatarUrl,
      },
    });
  }

  /**
   * 이메일로 가입. 비밀번호는 bcrypt 로 해싱해 저장한다.
   *
   * 같은 이메일이 이미 있으면 막는다 — 구글로 가입했든 이메일로 가입했든.
   * 계정을 합치지 않는 건 의도된 선택이다 (연동 로직을 두지 않는다).
   */
  async createWithPassword(input: {
    email: string;
    password: string;
    name: string;
  }): Promise<User> {
    const email = input.email.trim().toLowerCase();

    const existing = await this.prisma.user.findUnique({ where: { email } });
    if (existing) {
      // 구글 가입자인지 알려준다 — "비밀번호가 틀렸나" 하고 헤매지 않게
      throw new ConflictException(
        existing.googleId
          ? '이미 구글로 가입된 이메일입니다'
          : '이미 가입된 이메일입니다',
      );
    }

    return this.prisma.user.create({
      data: {
        email,
        name: input.name.trim(),
        passwordHash: await bcrypt.hash(input.password, SALT_ROUNDS),
        googleId: null,
        avatarUrl: null,
      },
    });
  }

  /**
   * 이메일 + 비밀번호 확인. 맞으면 사용자, 아니면 null.
   *
   * 이메일이 없는 경우와 비밀번호가 틀린 경우를 구분해 돌려주지 않는다 —
   * 구분하면 어떤 이메일이 가입돼 있는지 알아낼 수 있다.
   */
  async verifyPassword(email: string, password: string): Promise<User | null> {
    const user = await this.prisma.user.findUnique({
      where: { email: email.trim().toLowerCase() },
    });

    // 구글로만 가입한 사용자는 비밀번호가 없다
    if (!user?.passwordHash) return null;

    const ok = await bcrypt.compare(password, user.passwordHash);
    return ok ? user : null;
  }

  async findById(id: number): Promise<User> {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException('사용자를 찾을 수 없습니다');
    }
    return user;
  }

  /**
   * 계정을 지운다. E2E 가 만든 테스트 계정을 치우는 용도다.
   *
   * 구글 계정은 지우지 않는다 — 테스트가 만들 수 있는 건 이메일 계정뿐이고,
   * 실수로 운영 계정을 지우는 길을 막는다.
   * 영수증은 Prisma 의 onDelete: Cascade 로 함께 지워진다.
   */
  async deleteLocalAccount(id: number): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) {
      throw new NotFoundException('사용자를 찾을 수 없습니다');
    }
    if (user.googleId !== null) {
      throw new ForbiddenException('구글 계정은 이 경로로 지울 수 없습니다');
    }

    await this.prisma.user.delete({ where: { id } });
  }
}
