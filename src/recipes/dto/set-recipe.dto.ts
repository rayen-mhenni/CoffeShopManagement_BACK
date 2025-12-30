import { Type } from 'class-transformer';
import { IsArray, IsMongoId, IsNumber, Min, ValidateNested } from 'class-validator';

class RecipeLineInput {
  @IsMongoId()
  ingredientId!: string;

  @IsNumber()
  @Min(0)
  qtyPerUnit!: number;
}

export class SetRecipeDto {
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => RecipeLineInput)
  lines!: RecipeLineInput[];
}
