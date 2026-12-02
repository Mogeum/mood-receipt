import { Test } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from './auth.service.js';
import { UserService, type GoogleProfile } from '../user/user.service.js';

const profile: GoogleProfile = {
  googleId: 'g-123',
  email: 'me@test.com',
  name: '모겸',
  avatarUrl: 'https://img/a.png',
};

describe('AuthService', () => {
  let service: AuthService;
  const upsertByGoogle = vi.fn();
  const signAsync = vi.fn();

  beforeEach(async () => {
    vi.clearAllMocks();
    const mod = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UserService, useValue: { upsertByGoogle } },
        { provide: JwtService, useValue: { signAsync } },
        {
          provide: ConfigService,
          useValue: { getOrThrow: () => 'http://localhost:3000' },
        },
      ],
    }).compile();
    service = mod.get(AuthService);
  });

  it('구글 프로필로 유저를 upsert 하고 토큰을 발급한다', async () => {
    upsertByGoogle.mockResolvedValue({ id: 7, email: profile.email });
    signAsync.mockResolvedValue('jwt-token');

    const result = await service.loginWithGoogle(profile);

    expect(upsertByGoogle).toHaveBeenCalledWith(profile);
    // payload 의 sub 는 User.id 여야 한다
    expect(signAsync).toHaveBeenCalledWith({ sub: 7, email: profile.email });
    expect(result.token).toBe('jwt-token');
  });

  it('리다이렉트 URL 에 토큰을 인코딩해 붙인다', () => {
    // 토큰에 들어갈 수 있는 +, / 가 쿼리에서 깨지지 않아야 한다
    const url = service.buildRedirectUrl('a+b/c=');
    expect(url).toBe('http://localhost:3000/auth/callback?token=a%2Bb%2Fc%3D');
  });

  describe('loginAsTestUser — E2E 용 로그인', () => {
    it('고정된 테스트 계정으로 upsert 한다', async () => {
      upsertByGoogle.mockResolvedValue({ id: 99, email: 'test@mood-receipt.local' });
      signAsync.mockResolvedValue('tkn');

      await service.loginAsTestUser();

      expect(upsertByGoogle).toHaveBeenCalledWith({
        googleId: 'test-user',
        email: 'test@mood-receipt.local',
        name: '테스트 사용자',
        avatarUrl: null,
      });
    });

    it('구글 로그인과 같은 경로로 토큰을 발급한다', async () => {
      upsertByGoogle.mockResolvedValue({ id: 99, email: 'test@mood-receipt.local' });
      signAsync.mockResolvedValue('tkn');

      const result = await service.loginAsTestUser();

      // payload 모양이 실제 로그인과 같아야 한다. 다르면 테스트가 허상이 된다
      expect(signAsync).toHaveBeenCalledWith({
        sub: 99,
        email: 'test@mood-receipt.local',
      });
      expect(result.token).toBe('tkn');
    });
  });
});
