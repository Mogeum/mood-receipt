import { Test } from '@nestjs/testing';
import { NotFoundException } from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { UserService } from './user.service.js';

describe('UserService', () => {
  let service: UserService;
  const upsert = vi.fn();
  const findUnique = vi.fn();

  beforeEach(async () => {
    vi.clearAllMocks();
    const mod = await Test.createTestingModule({
      providers: [
        UserService,
        { provide: PrismaService, useValue: { user: { upsert, findUnique } } },
      ],
    }).compile();
    service = mod.get(UserService);
  });

  it('googleId 기준으로 upsert 한다 (재로그인 시 프로필 최신화)', async () => {
    upsert.mockResolvedValue({ id: 1 });
    await service.upsertByGoogle({
      googleId: 'g-1',
      email: 'a@b.com',
      name: '이름',
      avatarUrl: null,
    });

    const arg = upsert.mock.calls[0]![0];
    expect(arg.where).toEqual({ googleId: 'g-1' });
    // 이메일은 갱신하지 않는다 (구글 계정 식별자는 googleId)
    expect(arg.update).toEqual({ name: '이름', avatarUrl: null });
  });

  it('빈 데이터: 없는 유저를 조회하면 NotFoundException(404)', async () => {
    findUnique.mockResolvedValue(null);
    await expect(service.findById(999)).rejects.toThrow(NotFoundException);
  });

  it('있는 유저는 그대로 반환한다', async () => {
    findUnique.mockResolvedValue({ id: 1, email: 'a@b.com' });
    await expect(service.findById(1)).resolves.toMatchObject({ id: 1 });
  });
});
