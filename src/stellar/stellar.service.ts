import { Injectable, InternalServerErrorException, Inject } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { WINSTON_MODULE_PROVIDER } from 'nest-winston';
import { Logger } from 'winston';
import {
  SorobanRpc,
  TransactionBuilder,
  Networks,
  xdr,
  Transaction,
  FeeBumpTransaction,
} from '@stellar/stellar-sdk';

export interface TxResult {
  txHash: string;
  contractEscrowId?: string;
}

@Injectable()
export class StellarService {
  private readonly rpc: SorobanRpc.Server;
  private readonly networkPassphrase: string;
  private readonly contractId: string;

  constructor(
    private readonly config: ConfigService,
    @Inject(WINSTON_MODULE_PROVIDER) private readonly logger: Logger,
  ) {
    this.rpc = new SorobanRpc.Server(config.getOrThrow('STELLAR_RPC_URL'));
    this.networkPassphrase = config.getOrThrow('STELLAR_NETWORK_PASSPHRASE');
    this.contractId = config.getOrThrow('SOROBAN_CONTRACT_ID');
  }

  /**
   * Submit a pre-signed XDR transaction and return the tx hash.
   * Private keys never touch this service — signing is done client-side.
   */
  async submitSignedXdr(signedXdr: string): Promise<SorobanRpc.Api.GetTransactionResponse> {
    let tx: Transaction | FeeBumpTransaction;
    try {
      tx = TransactionBuilder.fromXDR(signedXdr, this.networkPassphrase);
    } catch {
      throw new InternalServerErrorException('Invalid XDR transaction envelope');
    }

    const sendResult = await this.rpc.sendTransaction(tx);
    if (sendResult.status === 'ERROR') {
      this.logger.error('Stellar tx submission failed', { result: sendResult });
      throw new InternalServerErrorException('Transaction submission failed');
    }

    return this.pollTransaction(sendResult.hash);
  }

  async submitCreateEscrow(signedXdr: string): Promise<TxResult> {
    const result = await this.submitSignedXdr(signedXdr);
    const contractEscrowId = this.extractReturnValue(result);
    return { txHash: result.txHash ?? '', contractEscrowId };
  }

  async submitReleaseEscrow(contractEscrowId: string, signedXdr: string): Promise<TxResult> {
    const result = await this.submitSignedXdr(signedXdr);
    return { txHash: result.txHash ?? '', contractEscrowId };
  }

  async submitRefundEscrow(contractEscrowId: string, signedXdr: string): Promise<TxResult> {
    const result = await this.submitSignedXdr(signedXdr);
    return { txHash: result.txHash ?? '', contractEscrowId };
  }

  async submitDisputeEscrow(contractEscrowId: string, signedXdr: string): Promise<TxResult> {
    const result = await this.submitSignedXdr(signedXdr);
    return { txHash: result.txHash ?? '', contractEscrowId };
  }

  /** Fetch latest ledger for event polling */
  async getLatestLedger(): Promise<number> {
    const info = await this.rpc.getLatestLedger();
    return info.sequence;
  }

  /** Fetch contract events from a given ledger range */
  async getContractEvents(startLedger: number) {
    return this.rpc.getEvents({
      startLedger,
      filters: [{ type: 'contract', contractIds: [this.contractId] }],
    });
  }

  private async pollTransaction(hash: string, attempts = 20): Promise<SorobanRpc.Api.GetTransactionResponse> {
    for (let i = 0; i < attempts; i++) {
      await new Promise((r) => setTimeout(r, 1500));
      const result = await this.rpc.getTransaction(hash);
      if (result.status !== SorobanRpc.Api.GetTransactionStatus.NOT_FOUND) {
        if (result.status === SorobanRpc.Api.GetTransactionStatus.FAILED) {
          throw new InternalServerErrorException(`Transaction failed: ${hash}`);
        }
        return result;
      }
    }
    throw new InternalServerErrorException(`Transaction ${hash} timed out`);
  }

  private extractReturnValue(result: SorobanRpc.Api.GetTransactionResponse): string {
    try {
      if (result.status === SorobanRpc.Api.GetTransactionStatus.SUCCESS && result.returnValue) {
        return result.returnValue.str().toString();
      }
    } catch {
      // return value may not be a string — caller handles undefined
    }
    return '';
  }
}
