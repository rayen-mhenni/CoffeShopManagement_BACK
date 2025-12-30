import { IsMongoId, IsOptional, IsString } from 'class-validator';

export class OverviewQueryDto {
  @IsOptional()
  @IsString()
  bucket?: 'day' | 'week' | 'month';

  @IsString()
  from!: string; // YYYY-MM-DD

  @IsString()
  to!: string; // YYYY-MM-DD

  @IsOptional()
  @IsMongoId()
  beefIngredientId?: string;
}
