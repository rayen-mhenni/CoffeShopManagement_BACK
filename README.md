# Coffee Dashboard Backend (Part 1)

NestJS + MongoDB backend for the Coffee Dashboard frontend.

## Requirements
- Node.js 18+
- MongoDB running locally (or Atlas)

## Setup
1) Copy env:
```bash
cp .env.example .env
```

2) Generate admin password hash (recommended):
```bash
# Windows PowerShell:
$env:ADMIN_PASSWORD="adminCoffeShop2025"; npm run seed:admin-hash

# macOS/Linux:
ADMIN_PASSWORD="adminCoffeShop2025" npm run seed:admin-hash
```
Paste the printed `ADMIN_PASSWORD_HASH=...` into your `.env`.

3) Install + run:
```bash
npm install
npm run start:dev
```

API base: `http://localhost:4000/api`

## Auth (NO signup)
- POST `/api/auth/login`
```json
{ "email": "bassem@coffeShop.com", "password": "adminCoffeShop2025" }
```

- GET `/api/auth/me` (Bearer token)

## Included in Part 1
- Auth (JWT) with single admin account
- Products CRUD (protected)

Next parts will add: ledger, ingredients, recipes, suppliers, sales, stock movements, alerts, etc.


## Part 2 Added
- Ingredients CRUD (protected)
- Recipes (get/set) (protected)
- Inventory operations:
  - GET `/api/inventory/movements`
  - GET `/api/inventory/lots/:ingredientId`
  - POST `/api/inventory/receive`
  - POST `/api/inventory/adjust-out`


## Part 3 Added
### Money Ledger (protected)
- GET `/api/entries`
- POST `/api/entries`
- PATCH `/api/entries/:id`
- DELETE `/api/entries/:id`

### Supplier invoices (protected)
- GET `/api/supplier-invoices`
- POST `/api/supplier-invoices`
- PATCH `/api/supplier-invoices/:id`
- DELETE `/api/supplier-invoices/:id`

### Sales (protected)
- GET `/api/sales`
- POST `/api/sales`

`POST /api/sales` will:
- compute revenue from Products
- compute COGS from Recipes + Ingredients (AVG or FIFO)
- reduce ingredient stock (and FIFO lots)
- write stock movements (COGS out)
- create a Money IN entry (category: Sales)


## Part 4 (Reports + Product thresholds)
- Product: added `targetDailyQty` field (sales threshold)
- Reports (protected):
  - GET `/api/reports/overview?from=YYYY-MM-DD&to=YYYY-MM-DD&beefIngredientId=...`
    - totals, byDay, byProduct (underperforming flag), beef contribution


### Part 9 enhancements
- `/api/reports/overview` now returns `lowStock` and `beefWeekly`.
- New endpoint: GET `/api/reports/alerts-count?from=YYYY-MM-DD&to=YYYY-MM-DD`


### Part 10 enhancements
- `/api/reports/overview` adds:
  - `alertsWeekly`, `alertsMonthly`
  - `byProduct.marginPct`
  - `waste` (stock adjustments/non-COGS OUT movements): totalCost, byDay, byIngredient


### Part 11 enhancements
- New endpoint: GET `/api/reports/dashboard?date=YYYY-MM-DD`
  - todayTotals, alertsLast7Days, lowStockCount, wasteWeekCost
