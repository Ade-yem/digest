import {
  Controller,
  Get,
  Patch,
  Body,
  UseGuards,
  Req,
  BadRequestException,
} from '@nestjs/common';
import { UserService } from './users.service';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import type { AuthenticatedRequest } from '../../common/types/authenticated-request';
import { ApiResponse, UserDto, UserUpdateInputSchema } from '@repo/shared';

@Controller('users')
@UseGuards(JwtAuthGuard)
export class UsersController {
  constructor(private readonly userService: UserService) {}

  @Get('me')
  async getMe(@Req() req: AuthenticatedRequest): Promise<ApiResponse<UserDto>> {
    const user = await this.userService.getUserById(req.user.id);
    if (!user) {
      return {
        data: {} as UserDto,
        message: 'User not found',
        error: 'User not found',
        success: false,
      };
    }
    
    const userDto: UserDto = {
      id: user.id,
      email: user.email,
      name: user.name || undefined,
      image: user.image,
      isActive: user.isActive,
      digestTime: user.digestTime,
      newsSources: user.newsSources ?? [],
      interestKeywords: user.interestKeywords ?? [],
      createdAt: user.createdAt,
      updatedAt: user.updatedAt,
    };

    return {
      data: userDto,
      message: 'User profile retrieved successfully',
      error: null,
      success: true,
    };
  }

  @Patch('me')
  async updateMe(
    @Req() req: AuthenticatedRequest,
    @Body() body: Record<string, unknown>,
  ): Promise<ApiResponse<UserDto>> {
    const parsed = UserUpdateInputSchema.safeParse(body);
    if (!parsed.success) {
      const issues = parsed.error.issues
        .map((i) => `${i.path.join('.')}: ${i.message}`)
        .join('; ');
      throw new BadRequestException(`Invalid profile update: ${issues}`);
    }

    const updated = await this.userService.updateUser(req.user.id, parsed.data);
    
    const userDto: UserDto = {
      id: updated.id,
      email: updated.email,
      name: updated.name || undefined,
      image: updated.image,
      isActive: updated.isActive,
      digestTime: updated.digestTime,
      newsSources: updated.newsSources ?? [],
      interestKeywords: updated.interestKeywords ?? [],
      createdAt: updated.createdAt,
      updatedAt: updated.updatedAt,
    };

    return {
      data: userDto,
      message: 'User profile updated successfully',
      error: null,
      success: true,
    };
  }
}
