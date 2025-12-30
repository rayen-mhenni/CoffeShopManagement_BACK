import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { SupplierInvoicesService } from './supplier-invoices.service';
import { CreateSupplierInvoiceDto } from './dto/create-supplier-invoice.dto';
import { UpdateSupplierInvoiceDto } from './dto/update-supplier-invoice.dto';
import { keymap, parseExcel } from '../common/excel';

@UseGuards(JwtAuthGuard)
@Controller('supplier-invoices')
export class SupplierInvoicesController {
  constructor(private readonly service: SupplierInvoicesService) {}

  @Post()
  create(@Body() dto: CreateSupplierInvoiceDto) {
    return this.service.create(dto);
  }

  @Post('import')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  // NOTE: typed as `any` to avoid Express/Multer type augmentation issues across environments.
  async importExcel(@UploadedFile() file?: any) {
    if (!file?.buffer) throw new BadRequestException('File is required');
    const parsed = parseExcel(file.buffer);
    const rows = (parsed.rows || []).map((r) => {
      const m = keymap(r);
      const supplier = String(m.suppliername ?? m.supplier ?? '').trim();
      const invoice = String(m.invoicenumber ?? m.invoiceno ?? m.invoice ?? '').trim();
      return {
        date: String(m.date ?? '').trim(),
        supplierName: supplier,
        invoiceNumber: invoice || undefined,
        totalAmount: Number(m.totalamount ?? m.amount ?? 0),
        paidAmount: Number(m.paidamount ?? 0),
        status: (m.status ? String(m.status).toLowerCase() : undefined) as any,
        dueDate: m.duedate ? String(m.duedate).trim() : undefined,
        note: m.note ? String(m.note).trim() : undefined,
      } as CreateSupplierInvoiceDto;
    });
    const filtered = rows.filter((x) => x.date && (x as any).supplierName);
    if (filtered.length === 0) return { ok: true, inserted: 0 };
    return this.service.importMany(filtered);
  }

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateSupplierInvoiceDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
