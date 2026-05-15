import { IsString, IsNotEmpty, IsNumberString, IsOptional, MinLength } from 'class-validator';

export class CreateEscrowDto {
  @IsString() @IsNotEmpty()
  buyer: string;

  @IsString() @IsNotEmpty()
  seller: string;

  @IsNumberString()
  amount: string;

  @IsString() @IsOptional()
  asset?: string;

  /** Signed XDR transaction envelope from the buyer's wallet */
  @IsString() @IsNotEmpty()
  signedXdr: string;
}

export class ReleaseEscrowDto {
  @IsString() @IsNotEmpty()
  escrowId: string;

  /** Signed XDR from the buyer authorizing release */
  @IsString() @IsNotEmpty()
  signedXdr: string;
}

export class RefundEscrowDto {
  @IsString() @IsNotEmpty()
  escrowId: string;

  /** Signed XDR from the seller authorizing refund */
  @IsString() @IsNotEmpty()
  signedXdr: string;
}

export class DisputeEscrowDto {
  @IsString() @IsNotEmpty()
  escrowId: string;

  @IsString() @IsNotEmpty() @MinLength(10)
  reason: string;

  /** Signed XDR from buyer or seller */
  @IsString() @IsNotEmpty()
  signedXdr: string;
}
