import { Module } from '@nestjs/common';
import { RssService } from './rss.service';
import { NewsController } from './news.controller';

@Module({
  controllers: [NewsController],
  providers: [RssService],
  exports: [RssService],
})
export class NewsModule {}
