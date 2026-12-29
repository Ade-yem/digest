import { BadRequestException } from '@nestjs/common';
import { UsersController } from './users.controller';
import type { AuthenticatedRequest } from '../../common/types/authenticated-request';

describe('UsersController', () => {
  let controller: UsersController;
  let userService: { getUserById: jest.Mock; updateUser: jest.Mock };

  beforeEach(() => {
    userService = {
      getUserById: jest.fn(),
      updateUser: jest.fn(),
    };
    controller = new UsersController(userService as never);
  });

  const makeReq = (id = 'user-1'): AuthenticatedRequest =>
    ({ user: { id, email: 'ada@example.com' } }) as AuthenticatedRequest;

  it('rejects out-of-range digestTime with BadRequestException', async () => {
    await expect(
      controller.updateMe(makeReq(), { digestTime: 24 }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      controller.updateMe(makeReq(), { digestTime: -1 }),
    ).rejects.toThrow(BadRequestException);

    expect(userService.updateUser).not.toHaveBeenCalled();
  });

  it('strips unexpected fields and only forwards validated fields', async () => {
    userService.updateUser.mockResolvedValue({
      id: 'user-1',
      email: 'ada@example.com',
      name: 'Ada',
      image: null,
      isActive: true,
      digestTime: 8,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const res = await controller.updateMe(makeReq(), {
      name: 'Ada',
      digestTime: 8,
      isActive: true,
      passwordHash: 'hacked',
      email: 'other@example.com',
    } as Record<string, unknown>);

    expect(userService.updateUser).toHaveBeenCalledWith('user-1', {
      name: 'Ada',
      digestTime: 8,
      isActive: true,
    });
    expect(res.success).toBe(true);
    expect(res.data.digestTime).toBe(8);
  });

  it('rejects unknown newsSources IDs and invalid interestKeywords', async () => {
    await expect(
      controller.updateMe(makeReq(), {
        newsSources: ['https://evil.example/rss'],
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      controller.updateMe(makeReq(), {
        interestKeywords: ['a'],
      }),
    ).rejects.toThrow(BadRequestException);

    expect(userService.updateUser).not.toHaveBeenCalled();
  });

  it('accepts valid newsSources (including premium-times & channels-tv) and dedupes interestKeywords', async () => {
    userService.updateUser.mockResolvedValue({
      id: 'user-1',
      email: 'ada@example.com',
      name: 'Ada',
      image: null,
      isActive: true,
      digestTime: 8,
      newsSources: ['punch', 'premium-times', 'channels-tv'],
      interestKeywords: ['AI', 'Fintech'],
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const res = await controller.updateMe(makeReq(), {
      newsSources: ['punch', 'premium-times', 'channels-tv'],
      interestKeywords: ['AI', 'ai', 'Fintech'],
    });

    expect(userService.updateUser).toHaveBeenCalledWith('user-1', {
      newsSources: ['punch', 'premium-times', 'channels-tv'],
      interestKeywords: ['AI', 'Fintech'],
    });
    expect(res.data.newsSources).toEqual(['punch', 'premium-times', 'channels-tv']);
    expect(res.data.interestKeywords).toEqual(['AI', 'Fintech']);
  });

  it('rejects >10 interestKeywords and keywords over 50 characters', async () => {
    await expect(
      controller.updateMe(makeReq(), {
        interestKeywords: Array.from({ length: 11 }, (_, i) => `topic-${i}`),
      }),
    ).rejects.toThrow(BadRequestException);

    await expect(
      controller.updateMe(makeReq(), {
        interestKeywords: ['x'.repeat(51)],
      }),
    ).rejects.toThrow(BadRequestException);

    expect(userService.updateUser).not.toHaveBeenCalled();
  });

  it('returns default empty newsSources and interestKeywords on GET /users/me', async () => {
    userService.getUserById.mockResolvedValue({
      id: 'user-1',
      email: 'ada@example.com',
      name: 'Ada',
      image: null,
      isActive: true,
      digestTime: 6,
      createdAt: new Date(),
      updatedAt: new Date(),
    });

    const res = await controller.getMe(makeReq());
    expect(res.success).toBe(true);
    expect(res.data.newsSources).toEqual([]);
    expect(res.data.interestKeywords).toEqual([]);
  });
});
