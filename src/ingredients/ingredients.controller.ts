import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
  BadRequestException,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { IngredientsService } from './ingredients.service';
import { CreateIngredientDto } from './dto/create-ingredient.dto';
import { UpdateIngredientDto } from './dto/update-ingredient.dto';
import { keymap, parseExcel } from '../common/excel';

@UseGuards(JwtAuthGuard)
@Controller('ingredients')
export class IngredientsController {
  constructor(private readonly service: IngredientsService) {}

  @Post()
  create(@Body() dto: CreateIngredientDto) {
    return this.service.create(dto);
  }

  @Post('import')
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: 10 * 1024 * 1024 },
    }),
  )
  // NOTE: we intentionally type this as `any` to avoid environment-specific
  // Express/Multer type augmentation issues. At runtime Nest provides a Multer file.
  async importExcel(@UploadedFile() file?: any) {
    if (!file?.buffer) throw new BadRequestException('File is required');
    const parsed = parseExcel(file.buffer);
    const rows = (parsed.rows || []).map((r) => {
      const m = keymap(r);
      return {
        name: String(m.name ?? m.ingredient ?? '').trim(),
        unit: String(m.unit ?? '').toLowerCase(),
        stockQty: Number(m.stockqty ?? m.stock ?? 0),
        costPerUnit: Number(m.costperunit ?? m.cost ?? 0),
        active: m.active === '' ? undefined : Boolean(m.active ?? true),
        minStockQty: Number(m.minstockqty ?? m.minstock ?? 0),
        costingMethod: (m.costingmethod ?? m.method ?? 'avg') as any,
      } as CreateIngredientDto;
    });

    const validUnits = new Set(['kg', 'g', 'l', 'ml', 'pcs']);
    const filtered = rows.filter((x) => x.name && validUnits.has((x as any).unit));
    if (filtered.length === 0) return { ok: true, inserted: 0 };
    return this.service.importMany(filtered);
  }

  @Get()
  findAll() {
    return this.service.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.service.findOne(id);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() dto: UpdateIngredientDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
