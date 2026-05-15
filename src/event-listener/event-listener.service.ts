import { Injectable, Inject, OnModuleInit } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { WINSTON_MODULE_PROVIDER } from 'nest-winston';
import { Logger } from 'winston';
import { StellarService } from '../stellar/stellar.service';
import { EscrowService } from '../escrow/escrow.service';
import { EscrowStatus } from '../escrow/escrow.entity';

const EVENT_STATUS_MAP: Record<string, EscrowStatus> = {
  escrow_created: EscrowStatus.FUNDED,
  escrow_released: EscrowStatus.RELEASED,
  escrow_refunded: EscrowStatus.REFUNDED,
  escrow_disputed: EscrowStatus.DISPUTED,
};

@Injectable()
export class EventListenerService implements OnModuleInit {
  private lastProcessedLedger = 0;

  constructor(
    private readonly stellar: StellarService,
    private readonly escrow: EscrowService,
    @Inject(WINSTON_MODULE_PROVIDER) private readonly logger: Logger,
  ) {}

  async onModuleInit() {
    this.lastProcessedLedger = (await this.stellar.getLatestLedger()) - 1;
  }

  @Cron(CronExpression.EVERY_10_SECONDS)
  async pollContractEvents() {
    try {
      const events = await this.stellar.getContractEvents(this.lastProcessedLedger);

      for (const event of events.events) {
        await this.processEvent(event);
      }

      if (events.events.length > 0) {
        const latest = events.events[events.events.length - 1];
        this.lastProcessedLedger = latest.ledger;
        this.logger.info(`Processed ${events.events.length} contract events`, {
          upToLedger: this.lastProcessedLedger,
        });
      }
    } catch (err) {
      this.logger.error('Event polling error', { error: (err as Error).message });
    }
  }

  private async processEvent(event: any) {
    const topic = event.topic?.[0]?.sym?.() ?? '';
    const status = EVENT_STATUS_MAP[topic];
    if (!status) return;

    const contractEscrowId = event.value?.str?.() ?? '';
    if (!contractEscrowId) return;

    await this.escrow.updateFromEvent(contractEscrowId, status, event.txHash);
    this.logger.info('Escrow status updated from event', { contractEscrowId, status });
  }
}
