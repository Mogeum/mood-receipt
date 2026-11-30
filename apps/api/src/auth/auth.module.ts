import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtModule, type JwtModuleOptions } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { UserModule } from '../user/user.module.js';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { GoogleStrategy } from './google.strategy.js';
import { JwtStrategy } from './jwt.strategy.js';

@Module({
  imports: [
    UserModule,
    PassportModule,
    JwtModule.registerAsync({
      inject: [ConfigService],
      // expiresIn 은 "7d" 같은 리터럴 타입(StringValue)을 요구하므로
      // 환경변수(string)를 그대로 넘기지 못한다. JwtModuleOptions 로 받아
      // 타입을 맞춘다 (as 캐스팅 없이).
      useFactory: (config: ConfigService): JwtModuleOptions => {
        const expiresIn = config.get('JWT_EXPIRES_IN');
        return {
          secret: config.getOrThrow<string>('JWT_SECRET'),
          signOptions: { expiresIn: expiresIn ?? '7d' },
        };
      },
    }),
  ],
  controllers: [AuthController],
  providers: [AuthService, GoogleStrategy, JwtStrategy],
})
export class AuthModule {}
