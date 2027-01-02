import { Module } from '@nestjs/common';
import { GoogleModule } from '../google/google.module';
import { UsersModule } from '../users/users.module';
import { AgentModule } from '../agent/agent.module';
import { SseModule } from '../sse/sse.module';
import { PushModule } from '../push/push.module';
import { NewsModule } from '../news/news.module';
import { DigestService } from './digest.service';
import { DigestOrchestratorService } from './digest-orchestrator.service';
import { DigestSchedulerService } from './digest-scheduler.service';
import { DigestController } from './digest.controller';

@Module({
  imports: [
    GoogleModule,
    UsersModule,
    AgentModule,
    SseModule,
    PushModule,
    NewsModule,
  ],
  providers: [
    DigestService,
    DigestOrchestratorService,
    DigestSchedulerService,
  ],
  controllers: [DigestController],
  exports: [
    DigestOrchestratorService,
    DigestService,
    DigestSchedulerService,
  ],
})
export class DigestModule {}
