import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { MoneyController } from './money.controller';
import { MoneyService } from './money.service';
import { MoneyEntry, MoneyEntrySchema } from './schemas/money-entry.schema';

@Module({
  imports: [MongooseModule.forFeature([{ name: MoneyEntry.name, schema: MoneyEntrySchema }])],
  controllers: [MoneyController],
  providers: [MoneyService],
  exports: [MoneyService],
})
export class MoneyModule {}
