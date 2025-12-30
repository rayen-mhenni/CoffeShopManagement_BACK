import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type MoneyEntryDocument = HydratedDocument<MoneyEntry>;

export type MoneyType = 'in' | 'out';
export type PaidBy = 'cash' | 'card' | 'bank' | 'transfer';

@Schema({ timestamps: true })
export class MoneyEntry {
  @Prop({ required: true })
  date!: string; // YYYY-MM-DD

  @Prop({ required: true, enum: ['in', 'out'] })
  type!: MoneyType;

  @Prop({ required: true })
  category!: string;

  @Prop()
  note?: string;

  @Prop({ required: true, min: 0 })
  amount!: number; // LYD

  @Prop({ required: true, enum: ['cash', 'card', 'bank', 'transfer'] })
  paidBy!: PaidBy;
}

export const MoneyEntrySchema = SchemaFactory.createForClass(MoneyEntry);
MoneyEntrySchema.index({ date: -1 });
