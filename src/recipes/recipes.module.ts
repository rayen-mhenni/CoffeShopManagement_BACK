import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { RecipesController } from './recipes.controller';
import { RecipesService } from './recipes.service';
import { RecipeLine, RecipeLineSchema } from './schemas/recipe-line.schema';
import { ProductsModule } from '../products/products.module';
import { IngredientsModule } from '../ingredients/ingredients.module';

@Module({
  imports: [
    ProductsModule,
    IngredientsModule,
    MongooseModule.forFeature([{ name: RecipeLine.name, schema: RecipeLineSchema }]),
  ],
  controllers: [RecipesController],
  providers: [RecipesService],
  exports: [RecipesService],
})
export class RecipesModule {}
