import {
  BadRequestException,
  Controller,
  Get,
  Param,
  Put,
  Query,
  Body,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { Types } from 'mongoose';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { RecipesService } from './recipes.service';
import { SetRecipeDto } from './dto/set-recipe.dto';
import { ProductsService } from '../products/products.service';
import { IngredientsService } from '../ingredients/ingredients.service';
import { keymap, parseExcel } from '../common/excel';

@UseGuards(JwtAuthGuard)
@Controller('recipes')
export class RecipesController {
  constructor(
    private readonly service: RecipesService,
    private readonly products: ProductsService,
    private readonly ingredients: IngredientsService,
  ) {}

  // GET /recipes?productId=...
  @Get()
  findAll(@Query('productId') productId?: string) {
    return this.service.findAll(productId);
  }

  // GET /recipes/:productId
  @Get(':productId')
  getForProduct(@Param('productId') productId: string) {
    return this.service.getForProduct(productId);
  }

  // PUT /recipes/:productId  { lines: [...] }
  @Put(':productId')
  setForProduct(@Param('productId') productId: string, @Body() dto: SetRecipeDto) {
    return this.service.setForProduct(productId, dto.lines);
  }

  // POST /recipes/import (xlsx/xls/csv)
  // Each row should have: product (name or id), ingredient (name or id), qtyPerUnit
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
    const grouped: Record<string, { ingredientId: string; qtyPerUnit: number }[]> = {};
    const errors: { row: number; message: string }[] = [];

    for (let i = 0; i < (parsed.rows || []).length; i++) {
      const m = keymap(parsed.rows[i]);

      const productRef = String(m.productid ?? m.product ?? m.productname ?? m.name ?? '').trim();
      const ingredientRef = String(
        m.ingredientid ?? m.ingredient ?? m.ingredientname ?? m.material ?? '',
      ).trim();
      const qtyPerUnit = Number(m.qtyperunit ?? m.qty ?? m.quantity ?? m.perunit ?? 0);

      if (!productRef || !ingredientRef || !Number.isFinite(qtyPerUnit) || qtyPerUnit <= 0) {
        // skip empty/invalid rows silently
        continue;
      }

      // Resolve product id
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

      // Resolve ingredient id
      let ingredientId = '';
      if (Types.ObjectId.isValid(ingredientRef)) {
        ingredientId = ingredientRef;
      } else {
        const ing = await this.ingredients.findByName(ingredientRef).catch(() => null);
        if (!ing) {
          errors.push({ row: i + 2, message: `Ingredient not found: ${ingredientRef}` });
          continue;
        }
        ingredientId = String((ing as any)._id);
      }

      grouped[productId] = grouped[productId] || [];
      grouped[productId].push({ ingredientId, qtyPerUnit });
    }

    const productIds = Object.keys(grouped);
    let updated = 0;
    for (const pid of productIds) {
      await this.service.setForProduct(pid, grouped[pid]);
      updated += 1;
    }

    return { ok: true, updatedProducts: updated, errors: errors.slice(0, 50) };
  }
}
