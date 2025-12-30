import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { SupplierInvoice, SupplierInvoiceDocument } from './schemas/supplier-invoice.schema';
import { CreateSupplierInvoiceDto } from './dto/create-supplier-invoice.dto';
import { UpdateSupplierInvoiceDto } from './dto/update-supplier-invoice.dto';

function normalizeStatus(total: number, paid: number): 'unpaid' | 'partial' | 'paid' {
  if (paid <= 0) return 'unpaid';
  if (paid >= total) return 'paid';
  return 'partial';
}

@Injectable()
export class SupplierInvoicesService {
  constructor(@InjectModel(SupplierInvoice.name) private readonly model: Model<SupplierInvoiceDocument>) {}

  async create(dto: CreateSupplierInvoiceDto) {
    const paid = dto.paidAmount ?? 0;
    const status = dto.status ?? normalizeStatus(dto.totalAmount, paid);
    return this.model.create({ ...dto, paidAmount: paid, status });
  }

  async findAll() {
    return this.model.find().sort({ date: -1, createdAt: -1 }).lean();
  }

  async findOne(id: string) {
    const doc = await this.model.findById(id).lean();
    if (!doc) throw new NotFoundException('Supplier invoice not found');
    return doc;
  }

  async update(id: string, dto: UpdateSupplierInvoiceDto) {
    // Keep status consistent with amounts unless explicitly provided
    const existing = await this.model.findById(id).lean();
    if (!existing) throw new NotFoundException('Supplier invoice not found');

    const total = dto.totalAmount ?? existing.totalAmount;
    const paid = dto.paidAmount ?? existing.paidAmount;
    const status = dto.status ?? normalizeStatus(total, paid);

    const doc = await this.model.findByIdAndUpdate(
      id,
      { ...dto, status, paidAmount: paid, totalAmount: total },
      { new: true },
    ).lean();

    if (!doc) throw new NotFoundException('Supplier invoice not found');
    return doc;
  }

  async remove(id: string) {
    const doc = await this.model.findByIdAndDelete(id).lean();
    if (!doc) throw new NotFoundException('Supplier invoice not found');
    return { ok: true };
  }

  async importMany(rows: CreateSupplierInvoiceDto[]) {
    const docs = (rows || []).map((r) => {
      const total = Number((r as any).totalAmount ?? 0);
      const paid = Number((r as any).paidAmount ?? 0);
      const status = (r as any).status ?? normalizeStatus(total, paid);
      return {
        date: String((r as any).date || '').trim(),
        supplierName: String((r as any).supplierName || '').trim(),
        invoiceNumber: (r as any).invoiceNumber ? String((r as any).invoiceNumber).trim() : undefined,
        totalAmount: total,
        paidAmount: paid,
        status,
        dueDate: (r as any).dueDate ? String((r as any).dueDate).trim() : undefined,
        note: (r as any).note ? String((r as any).note).trim() : undefined,
      };
    }) as any[];

    const filtered = docs.filter((d) => d.date && d.supplierName);
    if (filtered.length === 0) return { ok: true, inserted: 0 };
    await this.model.insertMany(filtered, { ordered: false });
    return { ok: true, inserted: filtered.length };
  }
}
