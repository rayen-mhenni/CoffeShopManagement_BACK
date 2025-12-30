import { Injectable, BadRequestException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model, Types } from 'mongoose';
import { Sale, SaleDocument } from '../sales/schemas/sale.schema';
import { StockMovement, StockMovementDocument } from '../inventory/schemas/stock-movement.schema';
import { RecipeLine, RecipeLineDocument } from '../recipes/schemas/recipe-line.schema';
import { Product, ProductDocument } from '../products/schemas/product.schema';
import { Ingredient, IngredientDocument } from '../ingredients/schemas/ingredient.schema';

function daysBetweenInclusive(from: string, to: string) {
  // YYYY-MM-DD
  const a = new Date(from + 'T00:00:00Z').getTime();
  const b = new Date(to + 'T00:00:00Z').getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return 0;
  const diff = Math.floor((b - a) / (24 * 3600 * 1000));
  return diff >= 0 ? diff + 1 : 0;
}

function isoWeekKey(isoDate: string) {
  // Returns key like 2025-W03 (ISO week)
  const d0 = new Date(isoDate + 'T00:00:00Z');
  if (Number.isNaN(d0.getTime())) return isoDate;

  // Copy as UTC date
  const d = new Date(Date.UTC(d0.getUTCFullYear(), d0.getUTCMonth(), d0.getUTCDate()));

  // ISO week-year is the year of the Thursday in the current week
  const dayNum = (d.getUTCDay() + 6) % 7; // Monday=0
  d.setUTCDate(d.getUTCDate() - dayNum + 3); // Thursday

  const isoYear = d.getUTCFullYear();
  const firstThursday = new Date(Date.UTC(isoYear, 0, 4));
  const firstDayNum = (firstThursday.getUTCDay() + 6) % 7;
  firstThursday.setUTCDate(firstThursday.getUTCDate() - firstDayNum + 3);

  const week = 1 + Math.round((d.getTime() - firstThursday.getTime()) / (7 * 24 * 3600 * 1000));
  return `${isoYear}-W${String(week).padStart(2, '0')}`;
}

function startOfIsoWeek(isoDate: string) {
  const d = new Date(isoDate + 'T00:00:00Z');
  if (Number.isNaN(d.getTime())) return isoDate;
  const dayNum = (d.getUTCDay() + 6) % 7; // Monday=0
  d.setUTCDate(d.getUTCDate() - dayNum);
  const yyyy = d.getUTCFullYear();
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(d.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}



@Injectable()
export class ReportsService {
  constructor(
    @InjectModel(Sale.name) private readonly sales: Model<SaleDocument>,
    @InjectModel(StockMovement.name) private readonly moves: Model<StockMovementDocument>,
    @InjectModel(RecipeLine.name) private readonly recipes: Model<RecipeLineDocument>,
    @InjectModel(Product.name) private readonly products: Model<ProductDocument>,
    @InjectModel(Ingredient.name) private readonly ingredients: Model<IngredientDocument>,
  ) {}

  private validateRange(from: string, to: string) {
    if (!from || !to) throw new BadRequestException('from/to are required');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(from) || !/^\d{4}-\d{2}-\d{2}$/.test(to)) {
      throw new BadRequestException('from/to must be YYYY-MM-DD');
    }
    if (from > to) throw new BadRequestException('from must be <= to');
  }

  async overview(args: { from: string; to: string; beefIngredientId?: string }) {
    this.validateRange(args.from, args.to);

    const sales = await this.sales
      .find({ date: { $gte: args.from, $lte: args.to } })
      .sort({ date: 1, createdAt: 1 })
      .lean();

    const totals = sales.reduce(
      (acc, s: any) => {
        acc.revenue += Number(s.revenue ?? 0);
        acc.cogs += Number(s.cogs ?? 0);
        acc.profit += Number(s.profit ?? 0);
        acc.count += 1;
        return acc;
      },
      { revenue: 0, cogs: 0, profit: 0, count: 0 },
    );

    // Daily aggregation
    const byDayMap = new Map<string, { date: string; revenue: number; cogs: number; profit: number }>();
    for (const s of sales as any[]) {
      const d = String(s.date);
      const row = byDayMap.get(d) || { date: d, revenue: 0, cogs: 0, profit: 0 };
      row.revenue += Number(s.revenue ?? 0);
      row.cogs += Number(s.cogs ?? 0);
      row.profit += Number(s.profit ?? 0);
      byDayMap.set(d, row);
    }
    const byDay = Array.from(byDayMap.values()).sort((a, b) => (a.date < b.date ? -1 : 1));

    // Product aggregation (qty, revenue) + estimated cogs allocation
    const prodAgg = new Map<string, { productId: string; name: string; qty: number; revenue: number; estCogs: number }>();
    for (const s of sales as any[]) {
      const saleRevenue = Number(s.revenue ?? 0) || 0;
      const saleCogs = Number(s.cogs ?? 0) || 0;

      const lines = Array.isArray(s.lines) ? s.lines : [];
      const lineRevs = lines.map((l: any) => Number(l.qty ?? 0) * Number(l.unitPrice ?? 0));
      const sumLineRev = lineRevs.reduce((a, b) => a + b, 0) || saleRevenue || 1;

      lines.forEach((l: any, idx: number) => {
        const pid = String(l.productId);
        const name = String(l.name ?? '');
        const qty = Number(l.qty ?? 0);
        const rev = lineRevs[idx] ?? 0;
        const share = rev / sumLineRev;
        const allocCogs = saleCogs * share;

        const row = prodAgg.get(pid) || { productId: pid, name, qty: 0, revenue: 0, estCogs: 0 };
        row.qty += qty;
        row.revenue += rev;
        row.estCogs += allocCogs;
        prodAgg.set(pid, row);
      });
    }

    const productDocs = await this.products.find().lean();
    const pMeta = new Map(productDocs.map((p: any) => [String(p._id), p]));

    const dayCount = Math.max(1, daysBetweenInclusive(args.from, args.to));
    const byProduct = Array.from(prodAgg.values())
  .map((p) => {
    const meta: any = pMeta.get(p.productId);
    const targetDailyQty = Number(meta?.targetDailyQty ?? 0);
    const avgDailyQty = p.qty / dayCount;
    const expectedQty = targetDailyQty > 0 ? targetDailyQty * dayCount : 0;
    const ratio = expectedQty > 0 ? p.qty / expectedQty : null;

    // status based on ratio to expected (simple + useful)
    let status: 'ok' | 'warn' | 'critical' = 'ok';
    if (ratio !== null) {
      if (ratio < 0.6) status = 'critical';
      else if (ratio < 0.85) status = 'warn';
    }

    const underperforming = status !== 'ok';
    const profit = p.revenue - p.estCogs;

    return {
      productId: p.productId,
      name: p.name || String(meta?.name ?? ''),
      qty: p.qty,
      revenue: p.revenue,
      estimatedCogs: p.estCogs,
      estimatedProfit: profit,
      targetDailyQty,
      avgDailyQty,
      expectedQty,
      ratio,
      status,
      underperforming,
    };
  })
  .sort((a, b) => b.revenue - a.revenue);


    // Beef analysis (optional)
    let beef: any = null;
    if (args.beefIngredientId) {
      const iid = new Types.ObjectId(args.beefIngredientId);

      const moves = await this.moves
        .find({
          date: { $gte: args.from, $lte: args.to },
          ingredientId: iid,
          direction: 'out',
        })
        .lean();

      const beefCost = moves.reduce((acc: number, m: any) => acc + Number(m.costTotal ?? 0), 0);
      const beefQty = moves.reduce((acc: number, m: any) => acc + Number(m.qty ?? 0), 0);

      // Find products that include this ingredient in recipe
      const recipeLines = await this.recipes.find({ ingredientId: iid }).lean();
      const beefProductIds = new Set(recipeLines.map((r: any) => String(r.productId)));

      let beefRevenue = 0;
      for (const s of sales as any[]) {
        const lines = Array.isArray(s.lines) ? s.lines : [];
        for (const l of lines) {
          const pid = String(l.productId);
          if (!beefProductIds.has(pid)) continue;
          beefRevenue += Number(l.qty ?? 0) * Number(l.unitPrice ?? 0);
        }
      }

      const ing = await this.ingredients.findById(iid).lean();
      beef = {
        ingredientId: args.beefIngredientId,
        ingredientName: ing ? String((ing as any).name ?? '') : '',
        qtyUsed: beefQty,
        cost: beefCost,
        revenueFromBeefProducts: beefRevenue,
        contribution: beefRevenue - beefCost,
      };
    }

    
const underperformingAlerts = byProduct
  .filter((p) => p.underperforming)
  .sort((a, b) => {
    // critical first, then warn
    const pr = (v: any) => (v === 'critical' ? 2 : v === 'warn' ? 1 : 0);
    return pr(b.status) - pr(a.status);
  })
  .slice(0, 20);

// Weekly + Monthly alerts (use the same daily target but grouped)
const salesByWeek = new Map<string, Map<string, number>>(); // week -> (productId -> qty)
const salesByMonth = new Map<string, Map<string, number>>(); // month -> (productId -> qty)

for (const s of sales as any[]) {
  const week = isoWeekKey(String(s.date));
  const month = String(s.date).slice(0, 7); // YYYY-MM
  const lines = Array.isArray(s.lines) ? s.lines : [];

  if (!salesByWeek.has(week)) salesByWeek.set(week, new Map());
  if (!salesByMonth.has(month)) salesByMonth.set(month, new Map());

  for (const l of lines) {
    const pid = String(l.productId);
    const qty = Number(l.qty ?? 0);
    salesByWeek.get(week)!.set(pid, (salesByWeek.get(week)!.get(pid) ?? 0) + qty);
    salesByMonth.get(month)!.set(pid, (salesByMonth.get(month)!.get(pid) ?? 0) + qty);
  }
}

const weeks = Array.from(salesByWeek.keys()).sort();
const months = Array.from(salesByMonth.keys()).sort();

const productBucketsWeekly = new Map<string, any[]>();
const productBucketsMonthly = new Map<string, any[]>();

for (const p of byProduct) {
  const t = Number(p.targetDailyQty ?? 0);
  // weekly expected = daily target * 7
  const weeklyExpected = t > 0 ? t * 7 : 0;
  const monthlyExpected = t > 0 ? t * 30 : 0; // simple month approximation for alerting

  const wkRows = weeks.map((w) => {
    const actual = salesByWeek.get(w)?.get(p.productId) ?? 0;
    const expected = weeklyExpected;
    const ratio = expected > 0 ? actual / expected : null;
    let status: 'ok' | 'warn' | 'critical' = 'ok';
    if (ratio !== null) {
      if (ratio < 0.6) status = 'critical';
      else if (ratio < 0.85) status = 'warn';
    }
    return { key: w, actual, expected, ratio, status };
  });

  const moRows = months.map((m) => {
    const actual = salesByMonth.get(m)?.get(p.productId) ?? 0;
    const expected = monthlyExpected;
    const ratio = expected > 0 ? actual / expected : null;
    let status: 'ok' | 'warn' | 'critical' = 'ok';
    if (ratio !== null) {
      if (ratio < 0.6) status = 'critical';
      else if (ratio < 0.85) status = 'warn';
    }
    return { key: m, actual, expected, ratio, status };
  });

  productBucketsWeekly.set(p.productId, wkRows);
  productBucketsMonthly.set(p.productId, moRows);
}

const alertsWeekly = byProduct
  .map((p) => {
    const rows = productBucketsWeekly.get(p.productId) || [];
    const worst = rows.reduce(
      (acc: any, r: any) => (acc == null ? r : (r.ratio ?? 1) < (acc.ratio ?? 1) ? r : acc),
      null,
    );
    const status = worst?.status ?? 'ok';
    return { ...p, worstWeek: worst?.key ?? '', worstWeekRatio: worst?.ratio ?? null, status };
  })
  .filter((p: any) => p.status !== 'ok')
  .sort((a: any, b: any) => {
    const pr = (v: any) => (v === 'critical' ? 2 : v === 'warn' ? 1 : 0);
    return pr(b.status) - pr(a.status);
  })
  .slice(0, 20);

const alertsMonthly = byProduct
  .map((p) => {
    const rows = productBucketsMonthly.get(p.productId) || [];
    const worst = rows.reduce(
      (acc: any, r: any) => (acc == null ? r : (r.ratio ?? 1) < (acc.ratio ?? 1) ? r : acc),
      null,
    );
    const status = worst?.status ?? 'ok';
    return { ...p, worstMonth: worst?.key ?? '', worstMonthRatio: worst?.ratio ?? null, status };
  })
  .filter((p: any) => p.status !== 'ok')
  .sort((a: any, b: any) => {
    const pr = (v: any) => (v === 'critical' ? 2 : v === 'warn' ? 1 : 0);
    return pr(b.status) - pr(a.status);
  })
  .slice(0, 20);
const topByRevenue = [...byProduct].sort((a, b) => b.revenue - a.revenue).slice(0, 5);
const topByProfit = [...byProduct].sort((a, b) => b.estimatedProfit - a.estimatedProfit).slice(0, 5);
const worstByProfit = [...byProduct].sort((a, b) => a.estimatedProfit - b.estimatedProfit).slice(0, 5);

// Beef daily series (optional)
let beefSeries: any[] = [];
if (args.beefIngredientId) {
  const iid = new Types.ObjectId(args.beefIngredientId);

  // Products that include beef in recipe
  const recipeLines = await this.recipes.find({ ingredientId: iid }).lean();
  const beefProductIds = new Set(recipeLines.map((r: any) => String(r.productId)));

  // Map sale revenue by day for beef products
  const beefRevByDay = new Map<string, number>();
  for (const s of sales as any[]) {
    const d = String(s.date);
    const lines = Array.isArray(s.lines) ? s.lines : [];
    let dayRev = beefRevByDay.get(d) ?? 0;
    for (const l of lines) {
      const pid = String(l.productId);
      if (!beefProductIds.has(pid)) continue;
      dayRev += Number(l.qty ?? 0) * Number(l.unitPrice ?? 0);
    }
    beefRevByDay.set(d, dayRev);
  }

  // Map beef cost by day from movements
  const moves = await this.moves
    .find({
      date: { $gte: args.from, $lte: args.to },
      ingredientId: iid,
      direction: 'out',
    })
    .lean();

  const beefCostByDay = new Map<string, number>();
  const beefQtyByDay = new Map<string, number>();
  for (const mv of moves as any[]) {
    const d = String(mv.date);
    beefCostByDay.set(d, (beefCostByDay.get(d) ?? 0) + Number(mv.costTotal ?? 0));
    beefQtyByDay.set(d, (beefQtyByDay.get(d) ?? 0) + Number(mv.qty ?? 0));
  }

  // Compose series based on existing byDay dates (stable)
  beefSeries = byDay.map((row) => {
    const d = row.date;
    const revenue = beefRevByDay.get(d) ?? 0;
    const cost = beefCostByDay.get(d) ?? 0;
    const qtyUsed = beefQtyByDay.get(d) ?? 0;
    return {
      date: d,
      qtyUsed,
      cost,
      revenue,
      contribution: revenue - cost,
    };
  });
}

// Waste / adjustments report (stock movements that are OUT but not COGS)
const wasteMoves = await this.moves
  .find({
    date: { $gte: args.from, $lte: args.to },
    direction: 'out',
    $or: [{ note: { $exists: false } }, { note: { $ne: 'COGS (sale)' } }],
  })
  .lean();

const wasteAgg = new Map<string, { ingredientId: string; qty: number; cost: number; count: number }>();
const wasteByDayMap = new Map<string, { date: string; cost: number; qty: number }>();

for (const mv of wasteMoves as any[]) {
  const iid = String(mv.ingredientId);
  const qty = Number(mv.qty ?? 0);
  const cost = Number(mv.costTotal ?? 0);
  const row = wasteAgg.get(iid) || { ingredientId: iid, qty: 0, cost: 0, count: 0 };
  row.qty += qty;
  row.cost += cost;
  row.count += 1;
  wasteAgg.set(iid, row);

  const d = String(mv.date);
  const dr = wasteByDayMap.get(d) || { date: d, cost: 0, qty: 0 };
  dr.cost += cost;
  dr.qty += qty;
  wasteByDayMap.set(d, dr);
}

const wasteByDay = Array.from(wasteByDayMap.values()).sort((a, b) => (a.date < b.date ? -1 : 1));
const wasteTotal = wasteByDay.reduce((acc, r) => acc + r.cost, 0);

// Attach ingredient names
const ingNameMap = new Map<string, any>();
const allIngs = await this.ingredients.find().select({ name: 1, unit: 1 }).lean();
for (const i of allIngs as any[]) ingNameMap.set(String(i._id), i);

const wasteByIngredient = Array.from(wasteAgg.values())
  .map((r) => {
    const meta = ingNameMap.get(r.ingredientId);
    return {
      ingredientId: r.ingredientId,
      name: String(meta?.name ?? ''),
      unit: String(meta?.unit ?? ''),
      qty: r.qty,
      cost: r.cost,
      count: r.count,
    };
  })
  .sort((a, b) => b.cost - a.cost);


// Low-stock alerts (minStockQty)
const ingredientDocs = await this.ingredients.find({ active: true }).lean();
const lowStock = (ingredientDocs as any[])
  .filter((i) => Number(i.minStockQty ?? 0) > 0 && Number(i.stockQty ?? 0) < Number(i.minStockQty ?? 0))
  .map((i) => {
    const stockQty = Number(i.stockQty ?? 0);
    const minStockQty = Number(i.minStockQty ?? 0);
    const ratio = minStockQty > 0 ? stockQty / minStockQty : null;
    let status: 'warn' | 'critical' = 'warn';
    if (ratio !== null && ratio < 0.5) status = 'critical';
    return {
      ingredientId: String(i._id),
      name: String(i.name ?? ''),
      unit: String(i.unit ?? ''),
      stockQty,
      minStockQty,
      ratio,
      status,
      shortage: Math.max(0, minStockQty - stockQty),
    };
  })
  .sort((a, b) => {
    const pr = (v: any) => (v === 'critical' ? 2 : 1);
    return pr(b.status) - pr(a.status);
  });

// Beef weekly summary (optional)
let beefWeekly: any[] = [];
if (beefSeries.length) {
  const map = new Map<string, { week: string; revenue: number; cost: number; contribution: number; qtyUsed: number }>();
  for (const r of beefSeries as any[]) {
    const wk = isoWeekKey(String(r.date));
    const row = map.get(wk) || { week: wk, revenue: 0, cost: 0, contribution: 0, qtyUsed: 0 };
    row.revenue += Number(r.revenue ?? 0);
    row.cost += Number(r.cost ?? 0);
    row.contribution += Number(r.contribution ?? 0);
    row.qtyUsed += Number(r.qtyUsed ?? 0);
    map.set(wk, row);
  }
  beefWeekly = Array.from(map.values())
    .sort((a, b) => (a.week < b.week ? -1 : 1))
    .map((w) => ({
      ...w,
      marginPct: w.revenue > 0 ? w.contribution / w.revenue : null,
    }));
}
return { range: { from: args.from, to: args.to, dayCount }, totals, byDay, byProduct, alerts: underperformingAlerts, alertsWeekly, alertsMonthly, rankings: { topByRevenue, topByProfit, worstByProfit }, beef, beefSeries, beefWeekly, lowStock, waste: { totalCost: wasteTotal, byDay: wasteByDay, byIngredient: wasteByIngredient } };
  }

async alertsCount(args: { from: string; to: string }) {
  this.validateRange(args.from, args.to);

  const dayCount = Math.max(1, daysBetweenInclusive(args.from, args.to));

  const [sales, productDocs, ingredientDocs] = await Promise.all([
    this.sales
      .find({ date: { $gte: args.from, $lte: args.to } })
      .select({ date: 1, lines: 1 })
      .lean(),
    this.products.find().select({ targetDailyQty: 1 }).lean(),
    this.ingredients.find({ active: true }).select({ stockQty: 1, minStockQty: 1 }).lean(),
  ]);

  const targets = new Map<string, number>();
  for (const p of productDocs as any[]) {
    const t = Number(p.targetDailyQty ?? 0);
    if (t > 0) targets.set(String(p._id), t);
  }

  const qtyByProduct = new Map<string, number>();
  for (const s of sales as any[]) {
    const lines = Array.isArray(s.lines) ? s.lines : [];
    for (const l of lines) {
      const pid = String(l.productId);
      const qty = Number(l.qty ?? 0);
      qtyByProduct.set(pid, (qtyByProduct.get(pid) ?? 0) + qty);
    }
  }

  let salesAlertsCount = 0;
  for (const [pid, targetDailyQty] of targets.entries()) {
    const expected = targetDailyQty * dayCount;
    const actual = qtyByProduct.get(pid) ?? 0;
    const ratio = expected > 0 ? actual / expected : 1;
    if (ratio < 0.85) salesAlertsCount += 1;
  }

  const lowStockCount = (ingredientDocs as any[]).filter(
    (i) => Number(i.minStockQty ?? 0) > 0 && Number(i.stockQty ?? 0) < Number(i.minStockQty ?? 0),
  ).length;

  return { from: args.from, to: args.to, salesAlertsCount, lowStockCount, total: salesAlertsCount + lowStockCount };
}


async dashboard(args: { date?: string }) {
  const today = (() => {
    if (args.date && /^\d{4}-\d{2}-\d{2}$/.test(args.date)) return args.date;
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  })();

  // Today totals
  const salesToday = await this.sales.find({ date: today }).lean();
  const todayTotals = salesToday.reduce(
    (acc, s: any) => {
      acc.revenue += Number(s.revenue ?? 0);
      acc.cogs += Number(s.cogs ?? 0);
      acc.profit += Number(s.profit ?? 0);
      acc.count += 1;
      return acc;
    },
    { revenue: 0, cogs: 0, profit: 0, count: 0 },
  );

  // Alerts last 7 days (including today)
  const from7 = (() => {
    const d = new Date(today + 'T00:00:00Z');
    d.setUTCDate(d.getUTCDate() - 6);
    const yyyy = d.getUTCFullYear();
    const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
    const dd = String(d.getUTCDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  })();

  const alerts = await this.alertsCount({ from: from7, to: today });

  // Low stock now
  const ingredientDocs = await this.ingredients.find({ active: true }).lean();
  const lowStock = (ingredientDocs as any[]).filter(
    (i) => Number(i.minStockQty ?? 0) > 0 && Number(i.stockQty ?? 0) < Number(i.minStockQty ?? 0),
  );
  const lowStockCount = lowStock.length;
  const lowStockCriticalCount = lowStock.filter((i) => {
    const stockQty = Number(i.stockQty ?? 0);
    const minStockQty = Number(i.minStockQty ?? 0);
    return minStockQty > 0 && stockQty / minStockQty < 0.5;
  }).length;

  // Waste this week (Mon..today)
  const weekStart = startOfIsoWeek(today);
  const wasteMoves = await this.moves
    .find({
      date: { $gte: weekStart, $lte: today },
      direction: 'out',
      $or: [{ note: { $exists: false } }, { note: { $ne: 'COGS (sale)' } }],
    })
    .lean();
  const wasteWeekCost = (wasteMoves as any[]).reduce((acc, mv) => acc + Number(mv.costTotal ?? 0), 0);

  return {
    date: today,
    weekStart,
    todayTotals,
    alertsLast7Days: alerts,
    lowStockCount,
    lowStockCriticalCount,
    wasteWeekCost,
  };
}

}
