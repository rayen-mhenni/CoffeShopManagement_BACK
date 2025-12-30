import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { RecipeLine, RecipeLineDocument } from './schemas/recipe-line.schema';

@Injectable()
export class RecipesService {
  constructor(@InjectModel(RecipeLine.name) private readonly model: Model<RecipeLineDocument>) {}

  async findAll(productId?: string) {
    const filter: any = {};
    if (productId) filter.productId = new Types.ObjectId(productId);
    return this.model.find(filter).sort({ createdAt: -1 }).lean();
  }

  async getForProduct(productId: string) {
    return this.model.find({ productId: new Types.ObjectId(productId) }).lean();
  }

  async setForProduct(productId: string, lines: { ingredientId: string; qtyPerUnit: number }[]) {
    const pid = new Types.ObjectId(productId);

    // Replace recipe lines for productId (simple + predictable)
    await this.model.deleteMany({ productId: pid });

    const docs = lines
      .filter((l) => l.qtyPerUnit > 0)
      .map((l) => ({
        productId: pid,
        ingredientId: new Types.ObjectId(l.ingredientId),
        qtyPerUnit: l.qtyPerUnit,
      }));

    if (docs.length === 0) return [];

    await this.model.insertMany(docs);
    return this.getForProduct(productId);
  }
}
