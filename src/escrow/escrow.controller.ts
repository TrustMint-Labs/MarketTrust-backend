import { Controller, Post, Get, Param, Body, UseGuards } from '@nestjs/common';
import { ThrottlerGuard } from '@nestjs/throttler';
import { EscrowService } from './escrow.service';
import { CreateEscrowDto, ReleaseEscrowDto, RefundEscrowDto, DisputeEscrowDto } from './escrow.dto';

@Controller('escrow')
@UseGuards(ThrottlerGuard)
export class EscrowController {
  constructor(private readonly escrowService: EscrowService) {}

  @Post('create')
  create(@Body() dto: CreateEscrowDto) {
    return this.escrowService.create(dto);
  }

  @Post('release')
  release(@Body() dto: ReleaseEscrowDto) {
    return this.escrowService.release(dto);
  }

  @Post('refund')
  refund(@Body() dto: RefundEscrowDto) {
    return this.escrowService.refund(dto);
  }

  @Post('dispute')
  dispute(@Body() dto: DisputeEscrowDto) {
    return this.escrowService.dispute(dto);
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.escrowService.findOne(id);
  }
}
