import { ValidationPipe } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import type { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { AppModule } from '../src/app.module.js';

/**
 * 인증 엔드포인트 E2E.
 * 필수 엣지케이스: 권한 없음 / 에러 응답
 */
describe('Auth (e2e)', () => {
  let app: INestApplication;

  beforeAll(async () => {
    const mod = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = mod.createNestApplication();
    app.useGlobalPipes(new ValidationPipe({ whitelist: true }));
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  describe('GET /auth/me — 권한 없음', () => {
    it('토큰이 없으면 401', async () => {
      await request(app.getHttpServer()).get('/auth/me').expect(401);
    });

    it('형식이 틀린 토큰이면 401', async () => {
      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', 'Bearer not-a-jwt')
        .expect(401);
    });

    it('Bearer 접두사가 없으면 401', async () => {
      await request(app.getHttpServer())
        .get('/auth/me')
        .set('Authorization', 'some-token')
        .expect(401);
    });
  });

  describe('GET /auth/google — 로그인 시작', () => {
    it('구글 동의 화면으로 리다이렉트한다', async () => {
      const res = await request(app.getHttpServer())
        .get('/auth/google')
        .expect(302);

      expect(res.headers.location).toContain('accounts.google.com');
      // 요청하는 scope 가 email·profile 로 최소화되어 있는지
      expect(res.headers.location).toContain('scope=email%20profile');
    });
  });
});
