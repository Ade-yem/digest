import { z } from 'zod';

export interface UserDto {
  id?: string;
  name?: string;
  email: string;
  image?: string | null;
  isActive?: boolean;
  digestTime?: number;
  passwordHash?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export const UserUpdateInputSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  isActive: z.boolean().optional(),
  digestTime: z.number().int().min(0).max(23).optional(),
});

export type UserUpdateInput = z.infer<typeof UserUpdateInputSchema>;
