import { UnauthorizedException } from '@nestjs/common';
import { CronController } from './cron.controller';
import { ENV } from '../../config/env';

jest.mock('../digest/digest-orchestrator.service', () => ({
  DigestOrchestratorService: jest.fn(),
}));

describe('CronController', () => {
  let controller: CronController;
  let orchestrator: { processCurrentHourWindow: jest.Mock };
  const originalCronSecret = ENV.CRON_SECRET_KEY;

  beforeEach(() => {
    orchestrator = {
      processCurrentHourWindow: jest.fn().mockResolvedValue(undefined),
    };
    controller = new CronController(orchestrator as never);
    ENV.CRON_SECRET_KEY = 'super-secret-cron-key';
  });

  afterEach(() => {
    ENV.CRON_SECRET_KEY = originalCronSecret;
    jest.restoreAllMocks();
  });

  it('rejects with 401 when ENV.CRON_SECRET_KEY is empty', () => {
    ENV.CRON_SECRET_KEY = '';
    expect(() => controller.triggerHourlyUpdate('')).toThrow(
      UnauthorizedException,
    );
    expect(orchestrator.processCurrentHourWindow).not.toHaveBeenCalled();
  });

  it('rejects with 401 on mismatch and does not log secrets', () => {
    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    expect(() => controller.triggerHourlyUpdate('wrong-secret')).toThrow(
      UnauthorizedException,
    );

    const logged = logSpy.mock.calls.flat().join(' ');
    expect(logged).not.toContain('super-secret-cron-key');
    expect(logged).not.toContain('wrong-secret');
    expect(orchestrator.processCurrentHourWindow).not.toHaveBeenCalled();
  });

  it('triggers processing when x-cron-secret matches', async () => {
    const result = await controller.triggerHourlyUpdate('super-secret-cron-key');
    expect(result).toEqual({ status: 'processing_initiated' });
    expect(orchestrator.processCurrentHourWindow).toHaveBeenCalledTimes(1);
  });
});
