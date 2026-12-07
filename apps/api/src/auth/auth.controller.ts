import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import type { Response } from 'express';
import type { User as PublicUser } from '@mood-receipt/types';
import { AuthService } from './auth.service.js';
import { LoginDto } from './dto/login.dto.js';
import { SignupDto } from './dto/signup.dto.js';
import { CurrentUser } from './current-user.decorator.js';
import { GoogleAuthGuard } from './google-auth.guard.js';
import { JwtAuthGuard } from './jwt-auth.guard.js';
import type { AuthUser } from './jwt.strategy.js';
import { UserService, type GoogleProfile } from '../user/user.service.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly auth: AuthService,
    private readonly users: UserService,
  ) {}

  /** 구글 로그인 시작. Guard 가 구글로 리다이렉트한다 */
  @Get('google')
  @UseGuards(GoogleAuthGuard)
  googleLogin(): void {
    // Guard 가 리다이렉트를 처리하므로 본문이 비어 있다
  }

  /**
   * 구글 콜백. JWT 를 발급해 프론트로 리다이렉트한다.
   *
   * 쿠키를 여기서 심지 않는 이유: api 와 web 의 도메인이 달라
   * 백엔드가 심은 쿠키는 브라우저가 web 으로 전달하지 않는다.
   * 토큰을 쿼리로 넘기고 프론트 서버가 httpOnly 쿠키로 바꿔 심는다.
   */
  @Get('google/callback')
  @UseGuards(GoogleAuthGuard)
  async googleCallback(
    @CurrentUser() profile: GoogleProfile,
    @Res() res: Response,
  ): Promise<void> {
    const { token } = await this.auth.loginWithGoogle(profile);
    res.redirect(this.auth.buildRedirectUrl(token));
  }

  /**
   * 이메일 회원가입. 가입과 동시에 로그인된다.
   *
   * 토큰만 돌려준다 — 프론트 서버가 httpOnly 쿠키로 바꿔 심는다.
   * 비밀번호 해시는 어떤 경로로도 응답에 넣지 않는다.
   */
  @Post('signup')
  async signup(@Body() dto: SignupDto): Promise<{ token: string }> {
    const { token } = await this.auth.signup(dto);
    return { token };
  }

  /** 이메일 로그인. 실패하면 401 */
  @Post('login')
  @HttpCode(HttpStatus.OK)
  async login(@Body() dto: LoginDto): Promise<{ token: string }> {
    const { token } = await this.auth.loginWithPassword(
      dto.email,
      dto.password,
    );
    return { token };
  }

  /**
   * E2E 테스트용 로그인. 구글 동의 화면은 자동화할 수 없어서 둔다.
   *
   * 운영에서는 존재하지 않는 경로가 된다 — 열려 있으면 누구나 로그인된다.
   * Render 는 NODE_ENV=production 이므로 배포본에서는 404 다.
   */
  @Post('dev-login')
  async devLogin(): Promise<{ token: string }> {
    if (process.env.NODE_ENV === 'production') {
      throw new NotFoundException();
    }
    const { token } = await this.auth.loginAsTestUser();
    return { token };
  }

  /**
   * E2E 가 만든 테스트 계정을 치운다. 자기 자신만 지울 수 있다.
   *
   * dev-login 과 같은 이유로 운영에서는 404 다 — 열려 있으면
   * 토큰만 있으면 계정을 지울 수 있게 된다.
   * 구글 계정은 서비스가 따로 막는다.
   */
  @Delete('dev-user')
  @HttpCode(HttpStatus.NO_CONTENT)
  @UseGuards(JwtAuthGuard)
  async deleteDevUser(@CurrentUser() user: AuthUser): Promise<void> {
    if (process.env.NODE_ENV === 'production') {
      throw new NotFoundException();
    }
    await this.users.deleteLocalAccount(user.id);
  }

  /** 내 정보. 토큰이 없거나 유효하지 않으면 401 */
  @Get('me')
  @UseGuards(JwtAuthGuard)
  async me(@CurrentUser() user: AuthUser): Promise<PublicUser> {
    const found = await this.users.findById(user.id);
    return {
      id: found.id,
      email: found.email,
      name: found.name,
      avatarUrl: found.avatarUrl,
    };
  }
}
