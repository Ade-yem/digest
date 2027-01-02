import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { SchedulerRegistry } from '@nestjs/schedule';
import { CronJob } from 'cron';
import pLimit from 'p-limit';
import { PrismaService } from '../../prisma/prisma.service';
import { DigestOrchestratorService } from './digest-orchestrator.service';
import { UserService } from '../users/users.service';

export interface UserScheduleTarget {
  id: string;
  digestTime: number;
  isActive: boolean;
}

const DIGEST_CONCURRENCY_LIMIT = 3;

/**
 * Manages per-user daily digest CronJobs in memory via SchedulerRegistry,
 * eliminating hourly DB polling while bounding concurrent executions.
 */
@Injectable()
export class DigestSchedulerService implements OnModuleInit {
  private readonly logger = new Logger(DigestSchedulerService.name);
  private readonly limit = pLimit(DIGEST_CONCURRENCY_LIMIT);

  constructor(
    private readonly prisma: PrismaService,
    private readonly schedulerRegistry: SchedulerRegistry,
    private readonly orchestrator: DigestOrchestratorService,
    private readonly userService: UserService,
  ) {}

  async onModuleInit(): Promise<void> {
    this.userService.onScheduleChange((user) => this.syncUserSchedule(user));

    const activeUsers = await this.prisma.user.findMany({
      where: { isActive: true },
      select: { id: true, digestTime: true, isActive: true },
    });

    for (const user of activeUsers) {
      this.syncUserSchedule(user);
    }

    this.logger.log(
      `Initialized ${activeUsers.length} per-user digest schedules.`,
    );
  }

  /**
   * Registers, updates, or removes a user's daily CronJob in SchedulerRegistry.
   */
  syncUserSchedule(user: UserScheduleTarget): void {
    const jobName = this.getJobName(user.id);

    if (this.schedulerRegistry.doesExist('cron', jobName)) {
      this.schedulerRegistry.deleteCronJob(jobName);
    }

    if (!user.isActive) {
      return;
    }

    const hour = Math.max(0, Math.min(23, Math.floor(user.digestTime)));
    const cronExpression = `0 0 ${hour} * * *`;

    // digestTime is a UTC hour, so the job must not follow server local time.
    const job = new CronJob(
      cronExpression,
      () => {
        void this.runUserDigestWithLimit(user.id);
      },
      null,
      false,
      'UTC',
    );

    this.schedulerRegistry.addCronJob(
      jobName,
      job as unknown as Parameters<SchedulerRegistry['addCronJob']>[1],
    );
    job.start();
  }

  /**
   * Executes a user's digest through the p-limit(3) concurrency gate.
   */
  async runUserDigestWithLimit(userId: string): Promise<void> {
    return this.limit(async () => {
      try {
        await this.orchestrator.processUserDigest(userId);
      } catch (error) {
        this.logger.error(
          `Scheduled digest failed for user ${userId}: ${error instanceof Error ? error.message : String(error)}`,
        );
      }
    });
  }

  private getJobName(userId: string): string {
    return `digest-user-${userId}`;
  }
}
