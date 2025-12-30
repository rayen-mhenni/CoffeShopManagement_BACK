import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { IngredientsModule } from '../ingredients/ingredients.module';
import { MoneyModule } from '../money/money.module';
import { InventoryController } from './inventory.controller';
import { InventoryService } from './inventory.service';
import { StockMovement, StockMovementSchema } from './schemas/stock-movement.schema';
import { IngredientLot, IngredientLotSchema } from './schemas/ingredient-lot.schema';

@Module({
  imports: [
    IngredientsModule,
    MoneyModule,
    MongooseModule.forFeature([
      { name: StockMovement.name, schema: StockMovementSchema },
      { name: IngredientLot.name, schema: IngredientLotSchema },
    ]),
  ],
  controllers: [InventoryController],
  providers: [InventoryService],
})
export class InventoryModule {}
