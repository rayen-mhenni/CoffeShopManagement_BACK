import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type IngredientDocument = HydratedDocument<Ingredient>;

export type Unit = 'kg' | 'g' | 'l' | 'ml' | 'pcs';
export type CostingMethod = 'avg' | 'fifo';

@Schema({ timestamps: true })
export class Ingredient {
  @Prop({ required: true })
  name!: string;

  @Prop({ required: true, enum: ['kg', 'g', 'l', 'ml', 'pcs'] })
  unit!: Unit;

  @Prop({ required: true, default: 0 })
  stockQty!: number;

  @Prop({ required: true, default: 0 })
  costPerUnit!: number; // LYD

  @Prop({ default: true })
  active!: boolean;

  @Prop({ default: 0 })
  minStockQty!: number;

  @Prop({ default: 'avg', enum: ['avg', 'fifo'] })
  costingMethod!: CostingMethod;
}

export const IngredientSchema = SchemaFactory.createForClass(Ingredient);
