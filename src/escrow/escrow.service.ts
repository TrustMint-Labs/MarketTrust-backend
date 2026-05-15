import { Injectable, NotFoundException, BadRequestException, Inject } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { WINSTON_MODULE_PROVIDER } from 'nest-winston';
import { Logger } from 'winston';
import { Escrow, EscrowStatus } from './escrow.entity';
import { CreateEscrowDto, ReleaseEscrowDto, RefundEscrowDto, DisputeEscrowDto } from './escrow.dto';
import { StellarService } from '../stellar/stellar.service';

@Injectable()
export class EscrowService {
  constructor(
    @InjectRepository(Escrow) private readonly repo: Repository<Escrow>,
    private readonly stellar: StellarService,
    @Inject(WINSTON_MODULE_PROVIDER) private readonly logger: Logger,
  ) {}

  async create(dto: CreateEscrowDto): Promise<Escrow> {
    const { txHash, contractEscrowId } = await this.stellar.submitCreateEscrow(dto.signedXdr);

    const escrow = this.repo.create({
      contractEscrowId,
      buyer: dto.buyer,
      seller: dto.seller,
      amount: dto.amount,
      asset: dto.asset ?? 'XLM',
      status: EscrowStatus.FUNDED,
      txHash,
    });

    const saved = await this.repo.save(escrow);
    this.logger.info('Escrow created', { id: saved.id, txHash });
    return saved;
  }

  async release(dto: ReleaseEscrowDto): Promise<Escrow> {
    const escrow = await this.findActiveEscrow(dto.escrowId, EscrowStatus.FUNDED);
    const { txHash } = await this.stellar.submitReleaseEscrow(escrow.contractEscrowId, dto.signedXdr);

    escrow.status = EscrowStatus.RELEASED;
    escrow.txHash = txHash;
    const saved = await this.repo.save(escrow);
    this.logger.info('Escrow released', { id: saved.id, txHash });
    return saved;
  }

  async refund(dto: RefundEscrowDto): Promise<Escrow> {
    const escrow = await this.findActiveEscrow(dto.escrowId, EscrowStatus.FUNDED);
    const { txHash } = await this.stellar.submitRefundEscrow(escrow.contractEscrowId, dto.signedXdr);

    escrow.status = EscrowStatus.REFUNDED;
    escrow.txHash = txHash;
    const saved = await this.repo.save(escrow);
    this.logger.info('Escrow refunded', { id: saved.id, txHash });
    return saved;
  }

  async dispute(dto: DisputeEscrowDto): Promise<Escrow> {
    const escrow = await this.findActiveEscrow(dto.escrowId, EscrowStatus.FUNDED);
    const { txHash } = await this.stellar.submitDisputeEscrow(escrow.contractEscrowId, dto.signedXdr);

    escrow.status = EscrowStatus.DISPUTED;
    escrow.disputeReason = dto.reason;
    escrow.txHash = txHash;
    const saved = await this.repo.save(escrow);
    this.logger.info('Escrow disputed', { id: saved.id, txHash });
    return saved;
  }

  async findOne(id: string): Promise<Escrow> {
    const escrow = await this.repo.findOneBy({ id });
    if (!escrow) throw new NotFoundException(`Escrow ${id} not found`);
    return escrow;
  }

  async updateFromEvent(contractEscrowId: string, status: EscrowStatus, txHash?: string): Promise<void> {
    await this.repo.update({ contractEscrowId }, { status, ...(txHash && { txHash }) });
  }

  private async findActiveEscrow(id: string, requiredStatus: EscrowStatus): Promise<Escrow> {
    const escrow = await this.repo.findOneBy({ id });
    if (!escrow) throw new NotFoundException(`Escrow ${id} not found`);
    if (escrow.status !== requiredStatus)
      throw new BadRequestException(`Escrow is not in ${requiredStatus} status`);
    return escrow;
  }
}
