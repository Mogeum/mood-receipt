import { Test } from '@nestjs/testing';
import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { PrismaService } from '../prisma/prisma.service.js';
import { UserService } from './user.service.js';

describe('UserService', () => {
  let service: UserService;
  const upsert = vi.fn();
  const findUnique = vi.fn();
  const create = vi.fn();
  const deleteFn = vi.fn();

  beforeEach(async () => {
    vi.clearAllMocks();
    const mod = await Test.createTestingModule({
      providers: [
        UserService,
        {
          provide: PrismaService,
          useValue: {
            user: { upsert, findUnique, create, delete: deleteFn },
          },
        },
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

  // googleId 를 nullable 로 바꾼 뒤 신규 가입 경로가 깨지지 않았는지 본다
  it('새 구글 계정은 googleId 와 함께 생성된다', async () => {
    upsert.mockResolvedValue({ id: 1 });
    await service.upsertByGoogle({
      googleId: 'g-new',
      email: 'new@b.com',
      name: '신규',
      avatarUrl: 'https://img/a.png',
    });

    expect(upsert.mock.calls[0]![0].create).toEqual({
      googleId: 'g-new',
      email: 'new@b.com',
      name: '신규',
      avatarUrl: 'https://img/a.png',
    });
  });

  it('빈 데이터: 없는 유저를 조회하면 NotFoundException(404)', async () => {
    findUnique.mockResolvedValue(null);
    await expect(service.findById(999)).rejects.toThrow(NotFoundException);
  });

  it('있는 유저는 그대로 반환한다', async () => {
    findUnique.mockResolvedValue({ id: 1, email: 'a@b.com' });
    await expect(service.findById(1)).resolves.toMatchObject({ id: 1 });
  });

  describe('createWithPassword — 이메일 가입', () => {
    it('비밀번호를 해시로 바꿔 저장한다 (평문 금지)', async () => {
      findUnique.mockResolvedValue(null);
      create.mockResolvedValue({ id: 1 });

      await service.createWithPassword({
        email: 'new@test.com',
        password: 'secret123',
        name: '새 사용자',
      });

      const data = create.mock.calls[0]![0].data;
      expect(data.passwordHash).not.toBe('secret123');
      expect(data.passwordHash).toMatch(/^\$2[aby]\$/); // bcrypt 모양
      expect('password' in data).toBe(false);
    });

    it('이메일을 소문자로 바꿔 저장한다', async () => {
      findUnique.mockResolvedValue(null);
      create.mockResolvedValue({ id: 1 });

      await service.createWithPassword({
        email: '  Me@Test.COM  ',
        password: 'secret123',
        name: '이름',
      });

      expect(create.mock.calls[0]![0].data.email).toBe('me@test.com');
    });

    it('이름의 앞뒤 공백을 뗀다', async () => {
      findUnique.mockResolvedValue(null);
      create.mockResolvedValue({ id: 1 });

      await service.createWithPassword({
        email: 'a@b.com',
        password: 'secret123',
        name: '  모겸  ',
      });

      expect(create.mock.calls[0]![0].data.name).toBe('모겸');
    });

    it('이메일 가입자는 googleId 가 null 이다', async () => {
      findUnique.mockResolvedValue(null);
      create.mockResolvedValue({ id: 1 });

      await service.createWithPassword({
        email: 'a@b.com',
        password: 'secret123',
        name: '이름',
      });

      expect(create.mock.calls[0]![0].data.googleId).toBeNull();
    });

    it('에러 응답: 이미 구글로 가입된 이메일이면 막는다', async () => {
      findUnique.mockResolvedValue({ id: 1, googleId: 'g-1' });

      await expect(
        service.createWithPassword({
          email: 'a@b.com',
          password: 'secret123',
          name: '이름',
        }),
      ).rejects.toThrow('이미 구글로 가입된 이메일입니다');

      expect(create).not.toHaveBeenCalled();
    });

    it('에러 응답: 이미 이메일로 가입했으면 막는다', async () => {
      findUnique.mockResolvedValue({ id: 1, googleId: null });

      await expect(
        service.createWithPassword({
          email: 'a@b.com',
          password: 'secret123',
          name: '이름',
        }),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('verifyPassword — 이메일 로그인', () => {
    /** 실제 bcrypt 해시를 만들어 쓴다 — 모킹하면 검증 자체를 안 보게 된다 */
    const hashed = async (plain: string) =>
      (await import('bcrypt')).default.hash(plain, 4);

    it('비밀번호가 맞으면 사용자를 준다', async () => {
      findUnique.mockResolvedValue({
        id: 1,
        passwordHash: await hashed('secret123'),
      });

      const found = await service.verifyPassword('a@b.com', 'secret123');
      expect(found?.id).toBe(1);
    });

    it('권한 없음: 비밀번호가 틀리면 null', async () => {
      findUnique.mockResolvedValue({
        id: 1,
        passwordHash: await hashed('secret123'),
      });

      expect(await service.verifyPassword('a@b.com', 'wrong')).toBeNull();
    });

    it('권한 없음: 없는 이메일이면 null (틀린 비밀번호와 구분하지 않는다)', async () => {
      findUnique.mockResolvedValue(null);
      expect(await service.verifyPassword('none@b.com', 'secret123')).toBeNull();
    });

    it('권한 없음: 구글로만 가입한 사용자는 비밀번호로 못 들어온다', async () => {
      findUnique.mockResolvedValue({ id: 1, googleId: 'g-1', passwordHash: null });

      expect(await service.verifyPassword('a@b.com', 'anything')).toBeNull();
    });

    it('이메일 대소문자·공백을 무시하고 찾는다', async () => {
      findUnique.mockResolvedValue(null);
      await service.verifyPassword('  Me@Test.COM  ', 'x');

      expect(findUnique.mock.calls[0]![0].where).toEqual({
        email: 'me@test.com',
      });
    });
  });

  describe('deleteLocalAccount — E2E 테스트 계정 정리', () => {
    it('이메일 계정을 지운다', async () => {
      findUnique.mockResolvedValue({ id: 5, googleId: null });

      await service.deleteLocalAccount(5);

      expect(deleteFn).toHaveBeenCalledWith({ where: { id: 5 } });
    });

    // 실수로 운영 계정을 지우는 길을 막는다
    it('권한 없음: 구글 계정은 지우지 않는다', async () => {
      findUnique.mockResolvedValue({ id: 3, googleId: 'g-1' });

      await expect(service.deleteLocalAccount(3)).rejects.toThrow(
        ForbiddenException,
      );
      expect(deleteFn).not.toHaveBeenCalled();
    });

    it('빈 데이터: 없는 계정이면 404', async () => {
      findUnique.mockResolvedValue(null);

      await expect(service.deleteLocalAccount(999)).rejects.toThrow(
        NotFoundException,
      );
      expect(deleteFn).not.toHaveBeenCalled();
    });
  });
});
