import { IsBoolean, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class CreateProductDto {
  @IsString()
  name!: string;

  @IsString()
  category!: string;

  @IsNumber()
  @Min(0)
  price!: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  targetDailyQty?: number;

  @IsOptional()
  @IsBoolean()
  active?: boolean;

  @IsOptional()
  @IsNumber()
  @Min(0)
  targetDailyAvgQty?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  targetMonthlyQty?: number;

  @IsOptional()
  @IsString()
  imageUrl?: string;
}
