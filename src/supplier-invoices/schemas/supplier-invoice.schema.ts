import { Prop, Schema, SchemaFactory } from '@nestjs/mongoose';
import { HydratedDocument } from 'mongoose';

export type SupplierInvoiceDocument = HydratedDocument<SupplierInvoice>;

export type SupplierInvoiceStatus = 'unpaid' | 'partial' | 'paid';

@Schema({ timestamps: true })
export class SupplierInvoice {
  @Prop({ required: true })
  date!: string; // YYYY-MM-DD

  @Prop({ required: true })
  supplierName!: string;

  @Prop()
  invoiceNumber?: string;

  @Prop({ required: true, min: 0 })
  totalAmount!: number;

  @Prop({ default: 0, min: 0 })
  paidAmount!: number;

  @Prop({ default: 'unpaid', enum: ['unpaid', 'partial', 'paid'] })
  status!: SupplierInvoiceStatus;

  @Prop()
  dueDate?: string;

  @Prop()
  note?: string;
}

export const SupplierInvoiceSchema = SchemaFactory.createForClass(SupplierInvoice);
SupplierInvoiceSchema.index({ date: -1 });
