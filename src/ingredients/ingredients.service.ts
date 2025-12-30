import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Ingredient, IngredientDocument } from './schemas/ingredient.schema';
import { CreateIngredientDto } from './dto/create-ingredient.dto';
import { UpdateIngredientDto } from './dto/update-ingredient.dto';

function escapeRegExp(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

@Injectable()
export class IngredientsService {
  constructor(@InjectModel(Ingredient.name) private readonly model: Model<IngredientDocument>) {}

  async findByName(name: string) {
    const n = String(name || '').trim();
    if (!n) return null;
    const exact = await this.model
      .findOne({ name: { $regex: new RegExp(`^${escapeRegExp(n)}$`, 'i') } })
      .lean();
    if (exact) return exact;
    return this.model
      .findOne({ name: { $regex: new RegExp(escapeRegExp(n), 'i') } })
      .lean();
  }

  async create(dto: CreateIngredientDto) {
    return this.model.create(dto);
  }

  async findAll() {
    return this.model.find().sort({ createdAt: -1 }).lean();
  }

  async findOne(id: string) {
    const doc = await this.model.findById(id).lean();
    if (!doc) throw new NotFoundException('Ingredient not found');
    return doc;
  }

  async update(id: string, dto: UpdateIngredientDto) {
    const doc = await this.model.findByIdAndUpdate(id, dto, { new: true }).lean();
    if (!doc) throw new NotFoundException('Ingredient not found');
    return doc;
  }

  async importMany(rows: CreateIngredientDto[]) {
    const docs = (rows || []).map((r) => ({
      name: String((r as any).name || '').trim(),
      unit: (r as any).unit,
      stockQty: Number((r as any).stockQty ?? 0),
      costPerUnit: Number((r as any).costPerUnit ?? 0),
      active: (r as any).active ?? true,
      minStockQty: Number((r as any).minStockQty ?? 0),
      costingMethod: (r as any).costingMethod ?? 'avg',
    })) as any[];

    const filtered = docs.filter((d) => d.name && d.unit);
    if (filtered.length === 0) return { ok: true, inserted: 0 };
    await this.model.insertMany(filtered, { ordered: false });
    return { ok: true, inserted: filtered.length };
  }

  async remove(id: string) {
    const doc = await this.model.findByIdAndDelete(id).lean();
    if (!doc) throw new NotFoundException('Ingredient not found');
    return { ok: true };
  }
}
