import { IsBoolean, IsIn, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class CreateIngredientDto {
  @IsString()
  name!: string;

  @IsIn(['kg', 'g', 'l', 'ml', 'pcs'])
  unit!: 'kg' | 'g' | 'l' | 'ml' | 'pcs';

  @IsNumber()
  @Min(0)
  stockQty!: number;

  @IsNumber()
  @Min(0)
  costPerUnit!: number;

  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(0)
  minStockQty?: number;

  @IsOptional()
  @IsIn(['avg', 'fifo'])
  costingMethod?: 'avg' | 'fifo';
}
