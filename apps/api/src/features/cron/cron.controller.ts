import {
  Controller,
  Post,
  Headers,
  UnauthorizedException,
} from '@nestjs/common';
import { timingSafeEqual } from 'node:crypto';
import { DigestOrchestratorService } from '../digest/digest-orchestrator.service';
import { ENV } from '../../config/env';

@Controller('digest')
export class CronController {
  constructor(private readonly orchestrator: DigestOrchestratorService) {}

  @Post('update')
  triggerHourlyUpdate(@Headers('x-cron-secret') cronSecret?: string) {
    const expected = ENV.CRON_SECRET_KEY;
    if (!expected || !cronSecret) {
      throw new UnauthorizedException('Invalid cron security credentials.');
    }

    const incomingBuf = Buffer.from(cronSecret);
    const expectedBuf = Buffer.from(expected);
    if (
      incomingBuf.length !== expectedBuf.length ||
      !timingSafeEqual(incomingBuf, expectedBuf)
    ) {
      throw new UnauthorizedException('Invalid cron security credentials.');
    }

    void this.orchestrator.processCurrentHourWindow();

    return { status: 'processing_initiated' };
  }
}
