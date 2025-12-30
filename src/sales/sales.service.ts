import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { ProductsService } from '../products/products.service';
import { RecipesService } from '../recipes/recipes.service';
import { IngredientsService } from '../ingredients/ingredients.service';
import { MoneyService } from '../money/money.service';
import { Sale, SaleDocument } from './schemas/sale.schema';
import { StockMovement, StockMovementDocument } from '../inventory/schemas/stock-movement.schema';
import { IngredientLot, IngredientLotDocument } from '../inventory/schemas/ingredient-lot.schema';

type Usage = Record<string, number>;

@Injectable()
export class SalesService {
  constructor(
    @InjectModel(Sale.name) private readonly sales: Model<SaleDocument>,
    @InjectModel(StockMovement.name) private readonly moves: Model<StockMovementDocument>,
    @InjectModel(IngredientLot.name) private readonly lots: Model<IngredientLotDocument>,
    private readonly products: ProductsService,
    private readonly recipes: RecipesService,
    private readonly ingredients: IngredientsService,
    private readonly money: MoneyService,
  ) {}

  async list() {
    return this.sales.find().sort({ date: -1, createdAt: -1 }).lean();
  }

  private async consumeLotsFIFO(ingredientId: string, qtyNeeded: number) {
    const lots = await this.lots
      .find({ ingredientId: new Types.ObjectId(ingredientId), qty: { $gt: 0 } })
      .sort({ date: 1, createdAt: 1 });

    let remaining = qtyNeeded;
    let cost = 0;

    for (const lot of lots) {
      if (remaining <= 0) break;
      const take = Math.min(lot.qty, remaining);
      cost += take * lot.unitCost;
      lot.qty = lot.qty - take;
      remaining -= take;
      await lot.save();
    }

    if (remaining > 0) {
      throw new BadRequestException('Not enough stock (FIFO lots)');
    }

    return cost;
  }

  async createSale(args: {
    date: string;
    paidBy: 'cash' | 'card' | 'bank' | 'transfer';
    lines: { productId: string; qty: number }[];
  }) {
    if (!args.lines || args.lines.length === 0) throw new BadRequestException('No sale lines');

    // Load products
    const ids = [...new Set(args.lines.map((l) => l.productId))];
    const products = await Promise.all(ids.map((id) => this.products.findOne(id).catch(() => null)));
    const pMap = new Map(products.filter(Boolean).map((p: any) => [String(p._id), p]));

    // Validate + build sale lines
    const saleLines = args.lines.map((l) => {
      const p = pMap.get(String(l.productId));
      if (!p) throw new NotFoundException(`Product not found: ${l.productId}`);
      if (l.qty <= 0) throw new BadRequestException('qty must be > 0');
      return {
        productId: new Types.ObjectId(String(p._id)),
        name: p.name,
        qty: l.qty,
        unitPrice: p.price,
      };
    });

    const revenue = saleLines.reduce((acc, it) => acc + it.qty * it.unitPrice, 0);
    const note = saleLines.map((it) => `${it.name} x${it.qty}`).join('; ');

    // Aggregate ingredient usage from recipes
    const usage: Usage = {};
    for (const sl of saleLines) {
      const recipe = await this.recipes.getForProduct(String(sl.productId));
      for (const r of recipe as any[]) {
        const used = (r.qtyPerUnit ?? 0) * sl.qty;
        const iid = String(r.ingredientId);
        usage[iid] = (usage[iid] ?? 0) + used;
      }
    }

    // Compute COGS + apply inventory changes
    let cogs = 0;
    const costByIngredient: Record<string, number> = {};

    for (const [ingredientId, qtyUsed] of Object.entries(usage)) {
      if (qtyUsed <= 0) continue;

      const ing: any = await this.ingredients.findOne(ingredientId);
      if (!ing) throw new NotFoundException(`Ingredient not found: ${ingredientId}`);

      // stock check (optional strict)
      if ((ing.stockQty ?? 0) < qtyUsed) {
        throw new BadRequestException(`Not enough stock for ingredient: ${ing.name}`);
      }

      const method = ing.costingMethod ?? 'avg';

      if (method === 'fifo') {
        const cost = await this.consumeLotsFIFO(ingredientId, qtyUsed);
        costByIngredient[ingredientId] = cost;
        cogs += cost;
      } else {
        const cost = qtyUsed * (ing.costPerUnit ?? 0);
        costByIngredient[ingredientId] = cost;
        cogs += cost;
      }

      // update ingredient stock
      await this.ingredients.update(ingredientId, { stockQty: (ing.stockQty ?? 0) - qtyUsed } as any);

      // create stock movement out
      await this.moves.create({
        date: args.date,
        ingredientId: new Types.ObjectId(ingredientId),
        direction: 'out',
        qty: qtyUsed,
        costTotal: costByIngredient[ingredientId],
        note: 'COGS (sale)',
      });
    }

    const profit = revenue - cogs;

    // Normalize paidBy to "bank" (frontend) when legacy "transfer" is received.
    const paidBy = args.paidBy === 'transfer' ? 'bank' : args.paidBy;

    const sale = await this.sales.create({
      date: args.date,
      paidBy,
      lines: saleLines,
      revenue,
      cogs,
      profit,
      note,
    });

    // Money entry in
    await this.money.create({
      date: args.date,
      type: 'in',
      category: 'Sales',
      note,
      amount: revenue,
      paidBy,
    } as any);

    return sale.toObject();
  }
}
