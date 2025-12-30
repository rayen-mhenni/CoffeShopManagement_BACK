import { Type } from 'class-transformer';
import { IsArray, IsIn, IsMongoId, IsNumber, IsString, Min, ValidateNested } from 'class-validator';

class SaleLineInput {
  @IsMongoId()
  productId!: string;

  @IsNumber()
  @Min(0.000001)
  qty!: number;
}

export class CreateSaleDto {
  @IsString()
  date!: string; // YYYY-MM-DD

  // Accept both "bank" and legacy "transfer". Frontend uses "bank".
  @IsIn(['cash', 'card', 'bank', 'transfer'])
  paidBy!: 'cash' | 'card' | 'bank' | 'transfer';

  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => SaleLineInput)
  lines!: SaleLineInput[];
}
