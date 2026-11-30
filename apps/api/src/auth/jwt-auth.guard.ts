import { Injectable } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';

/** 토큰이 없거나 유효하지 않으면 401 */
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {}
