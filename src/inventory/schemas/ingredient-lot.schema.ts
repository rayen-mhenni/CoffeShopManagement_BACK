import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type IngredientLotDocument = HydratedDocument<IngredientLot>;

@Schema({ timestamps: true })
export class IngredientLot {
  @Prop({ type: Types.ObjectId, required: true, index: true })
  ingredientId!: Types.ObjectId;

  @Prop({ required: true })
  date!: string; // YYYY-MM-DD

  @Prop({ required: true, min: 0 })
  qty!: number;

  @Prop({ required: true, min: 0 })
  unitCost!: number; // LYD per unit
}

export const IngredientLotSchema = SchemaFactory.createForClass(IngredientLot);
IngredientLotSchema.index({ ingredientId: 1, date: 1 });
