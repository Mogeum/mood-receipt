import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { User } from '@prisma/client';
import { UserService, type GoogleProfile } from '../user/user.service.js';
import type { JwtPayload } from './jwt.strategy.js';

@Injectable()
export class AuthService {
  constructor(
    private readonly users: UserService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  /** 구글 프로필로 가입/로그인 처리 후 JWT 를 발급한다 */
  async loginWithGoogle(profile: GoogleProfile): Promise<{
    token: string;
    user: User;
  }> {
    const user = await this.users.upsertByGoogle(profile);
    const payload: JwtPayload = { sub: user.id, email: user.email };

    return {
      token: await this.jwt.signAsync(payload),
      user,
    };
  }

  /**
   * 테스트용 로그인. 구글을 거치지 않고 고정 계정의 JWT 를 발급한다.
   * 운영에서는 컨트롤러가 이 경로를 막는다.
   */
  async loginAsTestUser(): Promise<{ token: string; user: User }> {
    return this.loginWithGoogle({
      googleId: 'test-user',
      email: 'test@mood-receipt.local',
      name: '테스트 사용자',
      avatarUrl: null,
    });
  }

  /** 로그인 성공 후 프론트로 돌려보낼 주소 */
  buildRedirectUrl(token: string): string {
    const webUrl = this.config.getOrThrow<string>('WEB_URL');
    // 토큰을 쿼리로 넘기고, 프론트 서버가 httpOnly 쿠키로 바꿔 심는다.
    // 쿠키는 백엔드가 직접 심을 수 없다 (도메인이 달라 전달되지 않음)
    return `${webUrl}/auth/callback?token=${encodeURIComponent(token)}`;
  }
}
