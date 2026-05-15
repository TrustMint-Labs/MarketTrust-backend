import { Module } from '@nestjs/common';
import { EventListenerService } from './event-listener.service';
import { StellarModule } from '../stellar/stellar.module';
import { EscrowModule } from '../escrow/escrow.module';

@Module({
  imports: [StellarModule, EscrowModule],
  providers: [EventListenerService],
})
export class EventListenerModule {}
