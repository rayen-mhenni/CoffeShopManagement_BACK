import { IsIn, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class CreateMoneyEntryDto {
  @IsString()
  date!: string; // YYYY-MM-DD

  @IsIn(['in', 'out'])
  type!: 'in' | 'out';

  @IsString()
  category!: string;

  @IsOptional()
  @IsString()
  note?: string;

  @IsNumber()
  @Min(0)
  amount!: number;

  @IsIn(['cash', 'card', 'bank', 'transfer'])
  paidBy!: 'cash' | 'card' | 'bank' | 'transfer';
}
