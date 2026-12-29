import { Controller, Get } from '@nestjs/common';
import {
  NEWS_SOURCES,
  toPublicNewsSource,
  type ApiResponse,
  type NewsSourcePublic,
} from '@repo/shared';

@Controller('news')
export class NewsController {
  @Get('sources')
  getSources(): ApiResponse<NewsSourcePublic[]> {
    return {
      data: NEWS_SOURCES.map(toPublicNewsSource),
      message: 'News sources retrieved',
      error: null,
      success: true,
    };
  }
}
