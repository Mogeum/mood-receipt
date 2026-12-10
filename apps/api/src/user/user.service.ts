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

/**
 * 계정이 없을 때 시간을 맞추기 위해 비교할 더미 해시.
 *
 * 계정이 없으면 비교할 해시가 없어 bcrypt 를 건너뛰게 되는데,
 * 그러면 응답이 56ms 빨라져 **메시지로 숨긴 것이 시간으로 드러난다** —
 * 이메일을 하나씩 넣어보며 가입자 명단을 뽑을 수 있다.
 * 없는 계정도 이 해시와 한 번 비교해 비용을 똑같이 치른다.
 *
 * 같은 SALT_ROUNDS 로 만들어야 의미가 있다. 비용이 다르면 시간도 달라진다.
 */
const DUMMY_HASH = bcrypt.hashSync('timing-attack-dummy', SALT_ROUNDS);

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

    // 계정이 없거나 구글로만 가입해 비밀번호가 없는 경우.
    // 그냥 돌려보내면 bcrypt 를 건너뛰어 응답이 빨라진다 — 더미와 비교해
    // 비용을 치르고 결과는 버린다
    if (!user?.passwordHash) {
      await bcrypt.compare(password, DUMMY_HASH);
      return null;
    }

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
