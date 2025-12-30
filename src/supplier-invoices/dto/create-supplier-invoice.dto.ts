import { IsIn, IsNumber, IsOptional, IsString, Min } from 'class-validator';

export class CreateSupplierInvoiceDto {
  @IsString()
  date!: string;

  @IsString()
  supplierName!: string;

  @IsOptional()
  @IsString()
  invoiceNumber?: string;

  @IsNumber()
  @Min(0)
  totalAmount!: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  paidAmount?: number;

  @IsOptional()
  @IsIn(['unpaid', 'partial', 'paid'])
  status?: 'unpaid' | 'partial' | 'paid';

  @IsOptional()
  @IsString()
  dueDate?: string;

  @IsOptional()
  @IsString()
  note?: string;
}
