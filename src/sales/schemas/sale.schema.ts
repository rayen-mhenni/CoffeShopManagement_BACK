import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type SaleDocument = HydratedDocument<Sale>;
// We accept both "bank" and legacy "transfer". Frontend uses "bank".
export type PaidBy = 'cash' | 'card' | 'bank' | 'transfer';

@Schema({ _id: false })
export class SaleLine {
  @Prop({ type: Types.ObjectId, required: true })
  productId!: Types.ObjectId;

  @Prop({ required: true })
  name!: string;

  @Prop({ required: true, min: 0 })
  qty!: number;

  @Prop({ required: true, min: 0 })
  unitPrice!: number;
}

const SaleLineSchema = SchemaFactory.createForClass(SaleLine);

@Schema({ timestamps: true })
export class Sale {
  @Prop({ required: true })
  date!: string; // YYYY-MM-DD

  @Prop({ required: true, enum: ['cash', 'card', 'bank', 'transfer'] })
  paidBy!: PaidBy;

  @Prop({ type: [SaleLineSchema], required: true })
  lines!: SaleLine[];

  @Prop({ required: true, min: 0 })
  revenue!: number;

  @Prop({ required: true, min: 0 })
  cogs!: number;

  @Prop({ required: true })
  profit!: number;

  @Prop()
  note?: string;
}

export const SaleSchema = SchemaFactory.createForClass(Sale);
SaleSchema.index({ date: -1 });
