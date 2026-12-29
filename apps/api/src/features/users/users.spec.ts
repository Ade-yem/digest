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
});
