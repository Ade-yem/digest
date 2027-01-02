import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { hashPassword } from '../../common/utils/crypto';
import { UserDto } from '@repo/shared';
import { User } from '../../generated/prisma/client';

/**
 * Service handling user creation, updates, deletion - crud operations
 */
@Injectable()
export class UserService {
  private readonly logger = new Logger(UserService.name);

  private scheduleListener?: (user: User) => void;

  constructor(private prisma: PrismaService) {}

  /**
   * Registers the callback told about users whose digest schedule may have
   * changed. The digest module subscribes, so this module need not import it.
   */
  onScheduleChange(listener: (user: User) => void): void {
    this.scheduleListener = listener;
  }

  /**
   * Creates a new user with an email and hashed password.
   *
   * @param {UserDto} data The user data including email and password.
   * @returns {Promise<void>} A promise that resolves when the user is created.
   * @throws {BadRequestException} If the email is already in use.
   */
  async createUser(data: UserDto): Promise<User> {
    // create a new user in the database
    const user = await this.prisma.user.create({
      data: {
        email: data.email,
        name: data.name,
        passwordHash: data.passwordHash
          ? await hashPassword(data.passwordHash)
          : null,
        isActive: data.isActive,
        image: data.image,
      },
    });
    this.logger.log(`User saved successfully ${user.id}`);
    this.scheduleListener?.(user);
    return user;
  }

  /**
   * Upserts user data in the database. If the user exists, it updates the user data; if not, it creates a new user.
   *
   * @param {UserDto} data The user data to upsert.
   * @returns {Promise<User>} A promise that resolves when the operation is complete.
   */
  async upsertUser(data: UserDto): Promise<User> {
    const user = await this.prisma.user.upsert({
      where: { email: data.email },
      // isActive is the user's own setting: signing in again must not change it.
      update: {
        name: data.name,
        image: data.image,
      },
      create: {
        email: data.email,
        name: data.name,
        passwordHash: data.passwordHash
          ? await hashPassword(data.passwordHash)
          : null,
        isActive: data.isActive,
        image: data.image,
      },
    });
    this.logger.log(`User saved successfully ${user.id}`);
    this.scheduleListener?.(user);
    return user;
  }

  async getUserByEmail(email: string): Promise<User | null> {
    return await this.prisma.user.findUnique({
      where: { email },
    });
  }

  async getUserById(id: string): Promise<User | null> {
    return await this.prisma.user.findUnique({
      where: { id },
    });
  }

  async deleteUserById(id: string): Promise<void> {
    await this.prisma.user.delete({
      where: { id },
    });
  }

  async deleteUserByEmail(email: string): Promise<void> {
    await this.prisma.user.delete({
      where: { email },
    });
  }

  async updateUser(id: string, data: Partial<User>): Promise<User> {
    const updated = await this.prisma.user.update({
      where: { id },
      data: {
        name: data.name,
        isActive: data.isActive,
        digestTime: data.digestTime,
        newsSources: data.newsSources,
        interestKeywords: data.interestKeywords,
      },
    });
    if (data.digestTime !== undefined || data.isActive !== undefined) {
      this.scheduleListener?.(updated);
    }
    return updated;
  }

  async findUsersDueForDigest(hour: number): Promise<User[]> {
    return this.prisma.user.findMany({
      where: { isActive: true, digestTime: hour, googleAuth: { isNot: null } },
    });
  }
}
