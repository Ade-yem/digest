import { UnauthorizedException } from '@nestjs/common';
import { AuthService } from './auth.service';
import { GoogleAuthRepository } from '../google/google.service';

describe('AuthService & GoogleAuthRepository', () => {
  it('throws UnauthorizedException when password login is attempted for OAuth-only user (passwordHash null)', async () => {
    const userService = {
      getUserByEmail: jest.fn().mockResolvedValue({
        id: 'user-1',
        email: 'oauth@example.com',
        passwordHash: null,
      }),
    };
    const authService = new AuthService(
      { sign: jest.fn() } as never,
      userService as never,
      { scopes: [] } as never,
    );

    await expect(
      authService.login('oauth@example.com', 'any-password'),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('does not overwrite existing refreshToken when rawRefreshToken is empty', async () => {
    const prisma = {
      googleAuth: {
        upsert: jest.fn(),
        update: jest.fn(),
        create: jest.fn(),
        findUnique: jest.fn().mockResolvedValue({
          id: 'ga-1',
          userId: 'user-1',
          refreshToken: 'existing-encrypted-token',
        }),
      },
    };
    const repo = new GoogleAuthRepository(prisma as never);

    await repo.saveGoogleCredentials('user-1', 'google-1', '', ['scope1']);

    const upsertCall = prisma.googleAuth.upsert.mock.calls[0]?.[0];
    if (upsertCall) {
      expect(upsertCall.update.refreshToken).toBeUndefined();
    } else {
      expect(prisma.googleAuth.update).toHaveBeenCalledWith(
        expect.objectContaining({
          data: expect.not.objectContaining({
            refreshToken: expect.any(String),
          }),
        }),
      );
    }
  });
});
