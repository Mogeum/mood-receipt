import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Strategy, type Profile } from 'passport-google-oauth20';
import type { GoogleProfile } from '../user/user.service.js';

@Injectable()
export class GoogleStrategy extends PassportStrategy(Strategy, 'google') {
  constructor(config: ConfigService) {
    super({
      clientID: config.getOrThrow<string>('GOOGLE_CLIENT_ID'),
      clientSecret: config.getOrThrow<string>('GOOGLE_CLIENT_SECRET'),
      callbackURL: config.getOrThrow<string>('GOOGLE_CALLBACK_URL'),
      scope: ['email', 'profile'],
    });
  }

  /**
   * 구글이 콜백으로 돌려준 프로필을 우리 형태로 바꾼다.
   * 반환값이 request.user 에 담긴다.
   */
  validate(
    _accessToken: string,
    _refreshToken: string,
    profile: Profile,
  ): GoogleProfile {
    const email = profile.emails?.[0]?.value;
    if (!email) {
      // 구글 계정에 이메일이 없는 경우는 사실상 없지만, 없으면 가입시킬 수 없다
      throw new UnauthorizedException('구글 계정에서 이메일을 가져올 수 없습니다');
    }

    return {
      googleId: profile.id,
      email,
      name: profile.displayName || email.split('@')[0]!,
      avatarUrl: profile.photos?.[0]?.value ?? null,
    };
  }
}
