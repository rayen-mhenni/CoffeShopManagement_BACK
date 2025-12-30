import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { Types } from 'mongoose';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { SalesService } from './sales.service';
import { CreateSaleDto } from './dto/create-sale.dto';
import { keymap, parseExcel } from '../common/excel';
import { ProductsService } from '../products/products.service';

@UseGuards(JwtAuthGuard)
@Controller('sales')
export class SalesController {
  constructor(
    private readonly service: SalesService,
    private readonly products: ProductsService,
  ) {}

  @Get()
  list() {
    return this.service.list();
  }

  @Post()
  create(@Body() dto: CreateSaleDto) {
    return this.service.createSale(dto);
  }

  // POST /sales/import (xlsx/xls/csv)
  // Each row can represent one line sale.
  // Columns supported (case-insensitive):
  // - date (required)
  // - paidBy / paid / method (optional: cash/card/bank/transfer)
  // - productId / product / name (required)
  // - qty / quantity (optional, default 1)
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
    const errors: { row: number; message: string }[] = [];
    let created = 0;

    for (let i = 0; i < (parsed.rows || []).length; i++) {
      const m = keymap(parsed.rows[i]);

      const date = String(m.date ?? m.day ?? '').trim();
      if (!date) continue;

      const paidRaw = String(m.paidby ?? m.paid ?? m.method ?? 'cash').toLowerCase();
      const paidBy = paidRaw === 'transfer' ? 'bank' : paidRaw;

      const productRef = String(
        m.productid ?? m.productId ?? m.product ?? m.name ?? m.productname ?? '',
      ).trim();

      if (!productRef) {
        errors.push({ row: i + 2, message: 'Missing productId/product/name' });
        continue;
      }

      let productId = '';

      if (Types.ObjectId.isValid(productRef)) {
        productId = productRef;
      } else {
        const p = await this.products.findByName(productRef).catch(() => null);
        if (!p) {
          errors.push({ row: i + 2, message: `Product not found: ${productRef}` });
          continue;
        }
        productId = String((p as any)._id);
      }

      const qty = Number(m.qty ?? m.quantity ?? 1);
      if (!Number.isFinite(qty) || qty <= 0) {
        errors.push({ row: i + 2, message: 'Invalid qty' });
        continue;
      }

      try {
        await this.service.createSale({
          date,
          paidBy: (paidBy as any) || 'cash',
          lines: [{ productId, qty }],
        });
        created += 1;
      } catch (e: any) {
        errors.push({ row: i + 2, message: e?.message || 'Failed to create sale' });
      }
    }

    return {
      ok: true,
      created,
      errors: errors.slice(0, 50),
    };
  }
}
