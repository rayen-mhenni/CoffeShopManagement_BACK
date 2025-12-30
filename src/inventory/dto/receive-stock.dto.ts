import { IsBoolean, IsIn, IsMongoId, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class ReceiveStockDto {
  @IsString()
  date!: string; // YYYY-MM-DD

  @IsMongoId()
  ingredientId!: string;

  @IsNumber()
  @Min(0.000001)
  qty!: number;

  @IsNumber()
  @Min(0)
  costTotal!: number;

  // Optional: create an expense entry in Money ledger
  @IsOptional()
  @IsBoolean()
  createExpenseEntry?: boolean;

  @IsOptional()
  @IsIn(['cash', 'card', 'bank', 'transfer'])
  paidBy?: 'cash' | 'card' | 'bank' | 'transfer';

  @IsOptional()
  @IsBoolean()
  updateCostAverage?: boolean;

  @IsOptional()
  @IsString()
  note?: string;
}
