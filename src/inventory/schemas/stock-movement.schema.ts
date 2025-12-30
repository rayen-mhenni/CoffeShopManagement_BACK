import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type StockMovementDocument = HydratedDocument<StockMovement>;

@Schema({ timestamps: true })
export class StockMovement {
  @Prop({ required: true })
  date!: string; // YYYY-MM-DD

  @Prop({ type: Types.ObjectId, required: true, index: true })
  ingredientId!: Types.ObjectId;

  @Prop({ required: true, enum: ['in', 'out'] })
  direction!: 'in' | 'out';

  @Prop({ required: true, min: 0 })
  qty!: number;

  @Prop()
  costTotal?: number;

  @Prop()
  note?: string;
}

export const StockMovementSchema = SchemaFactory.createForClass(StockMovement);
StockMovementSchema.index({ date: -1 });
