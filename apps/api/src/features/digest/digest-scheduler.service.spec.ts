jest.mock('../../common/openai-client', () => ({ openai: {} }));

import { Test, TestingModule } from '@nestjs/testing';
import { SchedulerRegistry } from '@nestjs/schedule';
import { DigestSchedulerService } from './digest-scheduler.service';
import { DigestOrchestratorService } from './digest-orchestrator.service';
import { PrismaService } from '../../prisma/prisma.service';
import { UserService } from '../users/users.service';

describe('DigestSchedulerService', () => {
  let service: DigestSchedulerService;
  let schedulerRegistry: SchedulerRegistry;
  let userService: UserService;
  let prisma: {
    user: {
      findMany: jest.Mock;
      create: jest.Mock;
      upsert: jest.Mock;
      update: jest.Mock;
    };
  };
  let orchestrator: { processUserDigest: jest.Mock };

  beforeEach(async () => {
    prisma = {
      user: {
        findMany: jest.fn(),
        create: jest.fn(),
        upsert: jest.fn(),
        update: jest.fn(),
      },
    };
    orchestrator = {
      processUserDigest: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        DigestSchedulerService,
        SchedulerRegistry,
        UserService,
        { provide: PrismaService, useValue: prisma },
        { provide: DigestOrchestratorService, useValue: orchestrator },
      ],
    }).compile();

    service = module.get<DigestSchedulerService>(DigestSchedulerService);
    schedulerRegistry = module.get<SchedulerRegistry>(SchedulerRegistry);
    userService = module.get<UserService>(UserService);
  });

  const scheduledHour = (userId: string) =>
    schedulerRegistry
      .getCronJob(`digest-user-${userId}`)
      .nextDate()
      .toUTC().hour;

  afterEach(() => {
    for (const name of schedulerRegistry.getCronJobs().keys()) {
      schedulerRegistry.deleteCronJob(name);
    }
  });

  it('TEST-SCSD-SCHED-001: loads active users once onModuleInit and registers CronJobs', async () => {
    prisma.user.findMany.mockResolvedValue([
      { id: 'user-1', digestTime: 6, isActive: true },
      { id: 'user-2', digestTime: 14, isActive: true },
    ]);

    await service.onModuleInit();

    expect(prisma.user.findMany).toHaveBeenCalledTimes(1);
    expect(prisma.user.findMany).toHaveBeenCalledWith({
      where: { isActive: true },
      select: { id: true, digestTime: true, isActive: true },
    });
    expect(schedulerRegistry.doesExist('cron', 'digest-user-user-1')).toBe(true);
    expect(schedulerRegistry.doesExist('cron', 'digest-user-user-2')).toBe(true);
  });

  it('TEST-SCSD-SCHED-002: updates existing CronJob when user digestTime changes', () => {
    service.syncUserSchedule({ id: 'user-1', digestTime: 6, isActive: true });
    expect(schedulerRegistry.doesExist('cron', 'digest-user-user-1')).toBe(true);

    service.syncUserSchedule({ id: 'user-1', digestTime: 9, isActive: true });
    expect(schedulerRegistry.doesExist('cron', 'digest-user-user-1')).toBe(true);
  });

  it('TEST-SCSD-SCHED-003: removes CronJob when user isActive is false', () => {
    service.syncUserSchedule({ id: 'user-1', digestTime: 6, isActive: true });
    expect(schedulerRegistry.doesExist('cron', 'digest-user-user-1')).toBe(true);

    service.syncUserSchedule({ id: 'user-1', digestTime: 6, isActive: false });
    expect(schedulerRegistry.doesExist('cron', 'digest-user-user-1')).toBe(false);
  });

  it('TEST-SCSD-CONC-001: limits concurrent digest executions to 3', async () => {
    let activeCount = 0;
    let maxActive = 0;

    orchestrator.processUserDigest.mockImplementation(async () => {
      activeCount++;
      maxActive = Math.max(maxActive, activeCount);
      await new Promise((resolve) => setTimeout(resolve, 30));
      activeCount--;
    });

    await Promise.all(
      ['u1', 'u2', 'u3', 'u4', 'u5', 'u6'].map((id) =>
        service.runUserDigestWithLimit(id),
      ),
    );

    expect(orchestrator.processUserDigest).toHaveBeenCalledTimes(6);
    expect(maxActive).toBeLessThanOrEqual(3);
  });

  it('schedules in UTC regardless of server time zone', () => {
    service.syncUserSchedule({ id: 'user-1', digestTime: 9, isActive: true });

    const job = schedulerRegistry.getCronJob('digest-user-user-1');
    expect(job.cronTime.timeZone).toBe('UTC');
    expect(scheduledHour('user-1')).toBe(9);
  });

  it.each(['createUser', 'upsertUser'] as const)(
    'schedules a user saved through UserService.%s',
    async (method) => {
      prisma.user.findMany.mockResolvedValue([]);
      const saved = { id: 'new-user', digestTime: 6, isActive: true };
      prisma.user.create.mockResolvedValue(saved);
      prisma.user.upsert.mockResolvedValue(saved);
      await service.onModuleInit();

      await userService[method]({ email: 'new@example.com' } as never);

      expect(scheduledHour('new-user')).toBe(6);
    },
  );

  it('reschedules and unschedules on UserService.updateUser', async () => {
    prisma.user.findMany.mockResolvedValue([
      { id: 'user-1', digestTime: 6, isActive: true },
    ]);
    await service.onModuleInit();

    prisma.user.update.mockResolvedValue({
      id: 'user-1',
      digestTime: 9,
      isActive: true,
    });
    await userService.updateUser('user-1', { digestTime: 9 });
    expect(scheduledHour('user-1')).toBe(9);

    prisma.user.update.mockResolvedValue({
      id: 'user-1',
      digestTime: 9,
      isActive: false,
    });
    await userService.updateUser('user-1', { isActive: false });
    expect(schedulerRegistry.doesExist('cron', 'digest-user-user-1')).toBe(false);
  });

  it('leaves isActive alone when an existing user signs in with Google again', async () => {
    prisma.user.upsert.mockResolvedValue({
      id: 'user-1',
      digestTime: 6,
      isActive: false,
    });

    await userService.upsertUser({ email: 'a@example.com', isActive: true });

    const { update, create } = prisma.user.upsert.mock.calls[0][0];
    expect(update).not.toHaveProperty('isActive');
    expect(create.isActive).toBe(true);
    expect(schedulerRegistry.doesExist('cron', 'digest-user-user-1')).toBe(false);
  });
});
