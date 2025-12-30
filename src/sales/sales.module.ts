import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { SalesController } from './sales.controller';
import { SalesService } from './sales.service';
import { Sale, SaleSchema } from './schemas/sale.schema';
import { ProductsModule } from '../products/products.module';
import { RecipesModule } from '../recipes/recipes.module';
import { IngredientsModule } from '../ingredients/ingredients.module';
import { InventoryModule } from '../inventory/inventory.module';
import { MoneyModule } from '../money/money.module';
import { StockMovement, StockMovementSchema } from '../inventory/schemas/stock-movement.schema';
import { IngredientLot, IngredientLotSchema } from '../inventory/schemas/ingredient-lot.schema';

@Module({
  imports: [
    ProductsModule,
    RecipesModule,
    IngredientsModule,
    InventoryModule,
    MoneyModule,
    MongooseModule.forFeature([
      { name: Sale.name, schema: SaleSchema },
      // reuse these models for internal consumption logic
      { name: StockMovement.name, schema: StockMovementSchema },
      { name: IngredientLot.name, schema: IngredientLotSchema },
    ]),
  ],
  controllers: [SalesController],
  providers: [SalesService],
})
export class SalesModule {}
