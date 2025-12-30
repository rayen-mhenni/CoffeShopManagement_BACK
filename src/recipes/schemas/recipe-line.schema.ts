import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument, Types } from 'mongoose';

export type RecipeLineDocument = HydratedDocument<RecipeLine>;

@Schema({ timestamps: true })
export class RecipeLine {
  @Prop({ type: Types.ObjectId, required: true, index: true })
  productId!: Types.ObjectId;

  @Prop({ type: Types.ObjectId, required: true, index: true })
  ingredientId!: Types.ObjectId;

  @Prop({ required: true, min: 0 })
  qtyPerUnit!: number;
}

export const RecipeLineSchema = SchemaFactory.createForClass(RecipeLine);
RecipeLineSchema.index({ productId: 1, ingredientId: 1 }, { unique: true });
