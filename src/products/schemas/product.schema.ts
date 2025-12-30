import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type ProductDocument = HydratedDocument<Product>;

@Schema({ timestamps: true })
export class Product {
  @Prop({ required: true })
  name!: string;

  @Prop({ required: true })
  category!: string;

  @Prop({ required: true })
  price!: number; // LYD

  @Prop({ default: 0 })
  targetDailyQty!: number;

  @Prop({ default: true })
  active!: boolean;

  /** Public URL to the product image (served from /uploads/...) */
  @Prop()
  imageUrl?: string;

  // thresholds
  @Prop({ default: 0 })
  targetDailyAvgQty!: number;

  @Prop({ default: 0 })
  targetMonthlyQty!: number;
}

export const ProductSchema = SchemaFactory.createForClass(Product);
