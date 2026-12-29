import { z } from 'zod';
import { NEWS_SOURCE_IDS } from './news.dto.js';

export interface UserDto {
  id?: string;
  name?: string;
  email: string;
  image?: string | null;
  isActive?: boolean;
  digestTime?: number;
  newsSources?: string[];
  interestKeywords?: string[];
  passwordHash?: string | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export const InterestKeywordSchema = z
  .string()
  .trim()
  .min(2, 'Keyword must be at least 2 characters')
  .max(50, 'Keyword must be at most 50 characters');

export const UserUpdateInputSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  isActive: z.boolean().optional(),
  digestTime: z.number().int().min(0).max(23).optional(),
  newsSources: z.array(z.enum(NEWS_SOURCE_IDS)).max(20).optional(),
  interestKeywords: z
    .array(InterestKeywordSchema)
    .max(10, 'You can add up to 10 interest keywords')
    .transform((kws) => {
      const seen = new Set<string>();
      return kws.filter((kw) => {
        const key = kw.toLowerCase();
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    })
    .optional(),
});

export type UserUpdateInput = z.infer<typeof UserUpdateInputSchema>;
