import { Module } from '@nestjs/common';
import { ScheduleModule } from '@nestjs/schedule';
import { CacheModule } from '@nestjs/cache-manager';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './features/auth/auth.module';
import { UsersModule } from './features/users/users.module';
import { GoogleModule } from './features/google/google.module';
import { SseModule } from './features/sse/sse.module';
import { DigestModule } from './features/digest/digest.module';
import { PushModule } from './features/push/push.module';
import { NewsModule } from './features/news/news.module';
import { ConfigModule } from '@nestjs/config';
import { HealthModule } from './features/health/health.module';

// Modules
@Module({
  imports: [
    ScheduleModule.forRoot(),
    CacheModule.register({
      isGlobal: true,
      ttl: 60 * 60 * 1000, // 30 minutes default TTL
      max: 500, // bounded in-memory cache
    }),
    PrismaModule,
    AuthModule,
    UsersModule,
    GoogleModule,
    SseModule,
    DigestModule,
    PushModule,
    NewsModule,
    HealthModule,
    ConfigModule.forRoot({ isGlobal: true }),
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}
