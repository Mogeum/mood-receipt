import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

/**
 * Guard 를 통과한 요청에서 request.user 를 꺼낸다.
 *
 * 담기는 값은 Guard 마다 다르다.
 *   JwtAuthGuard    → AuthUser     (JwtStrategy.validate 의 반환값)
 *   GoogleAuthGuard → GoogleProfile (GoogleStrategy.validate 의 반환값)
 *
 * 그래서 사용처에서 타입 인자로 무엇이 오는지 명시한다.
 *   me(@CurrentUser() user: AuthUser)
 */
export const CurrentUser = createParamDecorator(
  (_data: unknown, ctx: ExecutionContext): unknown => {
    return ctx.switchToHttp().getRequest<{ user: unknown }>().user;
  },
);
