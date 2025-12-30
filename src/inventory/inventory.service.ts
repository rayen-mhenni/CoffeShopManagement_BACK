import { Injectable, NotFoundException, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { IngredientsService } from '../ingredients/ingredients.service';
import { MoneyService } from '../money/money.service';
import { StockMovement, StockMovementDocument } from './schemas/stock-movement.schema';
import { IngredientLot, IngredientLotDocument } from './schemas/ingredient-lot.schema';

@Injectable()
export class InventoryService {
  constructor(
    private readonly ingredients: IngredientsService,
    private readonly money: MoneyService,
    @InjectModel(StockMovement.name) private readonly moves: Model<StockMovementDocument>,
    @InjectModel(IngredientLot.name) private readonly lots: Model<IngredientLotDocument>,
  ) {}

  async listMovements() {
    return this.moves.find().sort({ date: -1, createdAt: -1 }).lean();
  }

  async listLots(ingredientId: string) {
    return this.lots
      .find({ ingredientId: new Types.ObjectId(ingredientId) })
      .sort({ date: 1, createdAt: 1 })
      .lean();
  }

  async receiveStock(args: {
    date: string;
    ingredientId: string;
    qty: number;
    costTotal: number;
    createExpenseEntry?: boolean;
    paidBy?: 'cash' | 'card' | 'bank' | 'transfer';
    updateCostAverage?: boolean;
    note?: string;
  }) {
    const ing = await this.ingredients.findOne(args.ingredientId);
    if (!ing) throw new NotFoundException('Ingredient not found');

    const qty = args.qty;
    const unitCost = qty > 0 ? args.costTotal / qty : 0;

    // Update ingredient stock
    const nextStock = (ing as any).stockQty + qty;
    const method = (ing as any).costingMethod ?? 'avg';

    let nextCostPerUnit = (ing as any).costPerUnit;

    if (method === 'fifo') {
      // keep costPerUnit as last purchase cost (display only)
      nextCostPerUnit = unitCost;
      // create lot
      await this.lots.create({
        ingredientId: new Types.ObjectId(args.ingredientId),
        date: args.date,
        qty,
        unitCost,
      });
    } else {
      // avg
      const update = args.updateCostAverage ?? true;
      if (update) {
        nextCostPerUnit =
          nextStock > 0
            ? (((ing as any).stockQty * (ing as any).costPerUnit + qty * unitCost) / nextStock)
            : unitCost;
      }
    }

    await this.ingredients.update(args.ingredientId, {
      stockQty: nextStock,
      costPerUnit: nextCostPerUnit,
    } as any);

    // Movement
    await this.moves.create({
      date: args.date,
      ingredientId: new Types.ObjectId(args.ingredientId),
      direction: 'in',
      qty,
      costTotal: args.costTotal,
      note: args.note?.trim() || 'Stock receive',
    });

    // Optional: create expense entry
    if (args.createExpenseEntry) {
      await this.money.create({
        date: args.date,
        type: 'out',
        category: 'Supplies',
        note: `Stock receive: ${ (ing as any).name }`,
        amount: args.costTotal,
        paidBy: ((args.paidBy ?? 'cash') as any),
      } as any);
    }

    return { ok: true };
  }

  async adjustOut(args: { date: string; ingredientId: string; qty: number; note?: string }) {
    const ing = await this.ingredients.findOne(args.ingredientId);
    if (!ing) throw new NotFoundException('Ingredient not found');

    const qty = args.qty;
    const nextStock = (ing as any).stockQty - qty;
    const method = (ing as any).costingMethod ?? 'avg';

    if (method === 'fifo') {
      // reduce from lots oldest-first
      const lots = await this.lots
        .find({ ingredientId: new Types.ObjectId(args.ingredientId), qty: { $gt: 0 } })
        .sort({ date: 1, createdAt: 1 });

      let remaining = qty;
      for (const lot of lots) {
        if (remaining <= 0) break;
        const take = Math.min(lot.qty, remaining);
        lot.qty = lot.qty - take;
        remaining -= take;
        await lot.save();
      }
      // allow shortage (demo), but warn
      if (remaining > 0) {
        throw new BadRequestException('Not enough stock in FIFO lots');
      }
    }

    await this.ingredients.update(args.ingredientId, { stockQty: nextStock } as any);

    await this.moves.create({
      date: args.date,
      ingredientId: new Types.ObjectId(args.ingredientId),
      direction: 'out',
      qty,
      note: args.note?.trim() || 'Stock adjustment',
    });

    return { ok: true };
  }
}
