import { Test } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthController } from './auth.controller.js';
import { AuthService } from './auth.service.js';
import { UserService } from '../user/user.service.js';

describe('AuthController · dev-login', () => {
  let controller: AuthController;
  const loginAsTestUser = vi.fn();
  const origEnv = process.env.NODE_ENV;

  beforeEach(async () => {
    vi.clearAllMocks();
    const mod = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: { loginAsTestUser } },
        { provide: UserService, useValue: {} },
      ],
    }).compile();
    controller = mod.get(AuthController);
  });

  afterEach(() => {
    process.env.NODE_ENV = origEnv;
  });

  it('권한 없음: 운영에서는 404 이고 토큰을 만들지 않는다', async () => {
    process.env.NODE_ENV = 'production';

    await expect(controller.devLogin()).rejects.toThrow(NotFoundException);
    expect(loginAsTestUser).not.toHaveBeenCalled();
  });

  it('개발에서는 토큰을 발급한다', async () => {
    process.env.NODE_ENV = 'development';
    loginAsTestUser.mockResolvedValue({ token: 'tkn', user: { id: 1 } });

    await expect(controller.devLogin()).resolves.toEqual({ token: 'tkn' });
  });

  it('테스트 환경에서도 토큰을 발급한다 (E2E 가 이 경로를 쓴다)', async () => {
    process.env.NODE_ENV = 'test';
    loginAsTestUser.mockResolvedValue({ token: 'tkn', user: { id: 1 } });

    await expect(controller.devLogin()).resolves.toEqual({ token: 'tkn' });
  });

  it('유저 정보는 응답에 넣지 않는다 (토큰만 준다)', async () => {
    process.env.NODE_ENV = 'development';
    loginAsTestUser.mockResolvedValue({
      token: 'tkn',
      user: { id: 1, email: 'test@mood-receipt.local' },
    });

    const result = await controller.devLogin();

    expect(Object.keys(result)).toEqual(['token']);
  });
});

describe('AuthController · dev-user 삭제', () => {
  let controller: AuthController;
  const deleteLocalAccount = vi.fn();
  const origEnv = process.env.NODE_ENV;

  beforeEach(async () => {
    vi.clearAllMocks();
    const mod = await Test.createTestingModule({
      controllers: [AuthController],
      providers: [
        { provide: AuthService, useValue: {} },
        { provide: UserService, useValue: { deleteLocalAccount } },
      ],
    }).compile();
    controller = mod.get(AuthController);
  });

  afterEach(() => {
    process.env.NODE_ENV = origEnv;
  });

  it('토큰 주인의 계정을 지운다', async () => {
    process.env.NODE_ENV = 'test';

    await controller.deleteDevUser({ id: 7, email: 'a@b.com' });

    expect(deleteLocalAccount).toHaveBeenCalledWith(7);
  });

  // 열려 있으면 토큰만 있으면 누구 계정이든 지울 수 있게 된다
  it('권한 없음: 운영에서는 404 이고 지우지 않는다', async () => {
    process.env.NODE_ENV = 'production';

    await expect(
      controller.deleteDevUser({ id: 7, email: 'a@b.com' }),
    ).rejects.toThrow(NotFoundException);

    expect(deleteLocalAccount).not.toHaveBeenCalled();
  });
});
