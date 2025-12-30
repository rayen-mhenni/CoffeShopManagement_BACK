import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Product, ProductDocument } from './schemas/product.schema';
import { CreateProductDto } from './dto/create-product.dto';
import { UpdateProductDto } from './dto/update-product.dto';

function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

@Injectable()
export class ProductsService {
  constructor(@InjectModel(Product.name) private readonly model: Model<ProductDocument>) {}

  async findByName(name: string) {
    const n = String(name || '').trim();
    if (!n) return null;
    // Case-insensitive exact match first, then fallback to loose match.
    const exact = await this.model
      .findOne({ name: { $regex: new RegExp(`^${escapeRegExp(n)}$`, 'i') } })
      .lean();
    if (exact) return exact;

    return this.model
      .findOne({ name: { $regex: new RegExp(escapeRegExp(n), 'i') } })
      .lean();
  }

  async create(dto: CreateProductDto) {
    const created = await this.model.create(dto);
    return created;
  }

  async importMany(rows: CreateProductDto[]) {
    const clean = (rows || [])
      .filter((r) => r && typeof r.name === 'string' && r.name.trim())
      .map((r) => ({
        ...r,
        name: String(r.name).trim(),
        category: String(r.category ?? 'Other').trim() || 'Other',
        price: Number(r.price ?? 0),
        active: r.active ?? true,
        targetDailyQty: r.targetDailyQty ?? 0,
        targetDailyAvgQty: r.targetDailyAvgQty ?? 0,
        targetMonthlyQty: r.targetMonthlyQty ?? 0,
        imageUrl: r.imageUrl,
      }));

    if (clean.length === 0) return { inserted: 0, updated: 0, total: 0 };

    const ops = clean.map((r) => ({
      updateOne: {
        filter: { name: r.name },
        update: { $set: r },
        upsert: true,
      },
    }));

    const res = await this.model.bulkWrite(ops, { ordered: false });
    const inserted = Number(res.upsertedCount ?? 0);
    const updated = Number(res.modifiedCount ?? 0);
    return { inserted, updated, total: clean.length };
  }

  async findAll() {
    return this.model.find().sort({ createdAt: -1 }).lean();
  }

  async findOne(id: string) {
    const doc = await this.model.findById(id).lean();
    if (!doc) throw new NotFoundException('Product not found');
    return doc;
  }

  async update(id: string, dto: UpdateProductDto) {
    const doc = await this.model.findByIdAndUpdate(id, dto, { new: true }).lean();
    if (!doc) throw new NotFoundException('Product not found');
    return doc;
  }

  async setImage(id: string, imageUrl: string) {
    const doc = await this.model.findByIdAndUpdate(id, { imageUrl }, { new: true }).lean();
    if (!doc) throw new NotFoundException('Product not found');
    return doc;
  }

  async remove(id: string) {
    const doc = await this.model.findByIdAndDelete(id).lean();
    if (!doc) throw new NotFoundException('Product not found');
    return { ok: true };
  }
}
