import { IsMongoId, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class AdjustOutDto {
  @IsString()
  date!: string;

  @IsMongoId()
  ingredientId!: string;

  @IsNumber()
  @Min(0.000001)
  qty!: number;

  @IsOptional()
  @IsString()
  note?: string;
}
