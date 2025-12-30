import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { MoneyEntry, MoneyEntryDocument } from './schemas/money-entry.schema';
import { CreateMoneyEntryDto } from './dto/create-money-entry.dto';
import { UpdateMoneyEntryDto } from './dto/update-money-entry.dto';

@Injectable()
export class MoneyService {
  constructor(@InjectModel(MoneyEntry.name) private readonly model: Model<MoneyEntryDocument>) {}

  async create(dto: CreateMoneyEntryDto) {
    const paidBy = (dto as any).paidBy === 'transfer' ? 'bank' : (dto as any).paidBy;
    return this.model.create({ ...dto, paidBy } as any);
  }

  async findAll() {
    return this.model.find().sort({ date: -1, createdAt: -1 }).lean();
  }

  async findOne(id: string) {
    const doc = await this.model.findById(id).lean();
    if (!doc) throw new NotFoundException('Money entry not found');
    return doc;
  }

  async update(id: string, dto: UpdateMoneyEntryDto) {
    const patch: any = { ...dto };
    if (patch.paidBy === 'transfer') patch.paidBy = 'bank';
    const doc = await this.model.findByIdAndUpdate(id, patch, { new: true }).lean();
    if (!doc) throw new NotFoundException('Money entry not found');
    return doc;
  }

  async importMany(rows: CreateMoneyEntryDto[]) {
    const docs = (rows || []).map((r) => ({ ...r, paidBy: (r as any).paidBy === 'transfer' ? 'bank' : (r as any).paidBy })) as any[];
    if (docs.length === 0) return { ok: true, inserted: 0 };
    await this.model.insertMany(docs, { ordered: false });
    return { ok: true, inserted: docs.length };
  }

  async remove(id: string) {
    const doc = await this.model.findByIdAndDelete(id).lean();
    if (!doc) throw new NotFoundException('Money entry not found');
    return { ok: true };
  }
}
