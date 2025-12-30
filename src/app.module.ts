import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { MongooseModule } from '@nestjs/mongoose';
import { AppController } from './app.controller';
import { AuthModule } from './auth/auth.module';
import { ProductsModule } from './products/products.module';
import { IngredientsModule } from './ingredients/ingredients.module';
import { RecipesModule } from './recipes/recipes.module';
import { InventoryModule } from './inventory/inventory.module';
import { MoneyModule } from './money/money.module';
import { SupplierInvoicesModule } from './supplier-invoices/supplier-invoices.module';
import { SalesModule } from './sales/sales.module';
import { ReportsModule } from './reports/reports.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    MongooseModule.forRootAsync({
      inject: [ConfigService],
      useFactory: async (cfg: ConfigService) => ({
        uri: cfg.get<string>('MONGODB_URI') ?? 'mongodb://localhost:27017/coffee_dashboard',
      }),
    }),
    AuthModule,
    ProductsModule,
    IngredientsModule,
    RecipesModule,
    InventoryModule,
    MoneyModule,
    SupplierInvoicesModule,
    SalesModule,
    ReportsModule,
  ],
  controllers: [AppController],
})
export class AppModule {}
