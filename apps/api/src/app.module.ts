import { Module } from '@nestjs/common';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './features/auth/auth.module';
import { UsersModule } from './features/users/users.module';
import { GoogleModule } from './features/google/google.module';
import { SseModule } from './features/sse/sse.module';
import { DigestModule } from './features/digest/digest.module';
import { CronModule } from './features/cron/cron.module';
import { PushModule } from './features/push/push.module';
import { NewsModule } from './features/news/news.module';
import { ConfigModule } from '@nestjs/config';
import { HealthModule } from './features/health/health.module';

// Modules
@Module({
  imports: [
    PrismaModule,
    AuthModule,
    UsersModule,
    GoogleModule,
    SseModule,
    DigestModule,
    CronModule,
    PushModule,
    NewsModule,
    HealthModule,
    ConfigModule.forRoot({ isGlobal: true }),
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}
