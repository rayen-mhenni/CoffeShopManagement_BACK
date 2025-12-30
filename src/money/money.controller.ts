import {
  BadRequestException,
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
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { memoryStorage } from 'multer';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { MoneyService } from './money.service';
import { CreateMoneyEntryDto } from './dto/create-money-entry.dto';
import { UpdateMoneyEntryDto } from './dto/update-money-entry.dto';
import { keymap, parseExcel } from '../common/excel';

@UseGuards(JwtAuthGuard)
@Controller('entries')
export class MoneyController {
  constructor(private readonly service: MoneyService) {}

  @Post()
  create(@Body() dto: CreateMoneyEntryDto) {
    return this.service.create(dto);
  }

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
    const rows = (parsed.rows || []).map((r) => {
      const m = keymap(r);
      return {
        date: String(m.date ?? '').trim(),
        type: String(m.type ?? '').toLowerCase() as any,
        category: String(m.category ?? '').trim(),
        note: m.note ? String(m.note).trim() : undefined,
        amount: Number(m.amount ?? 0),
        paidBy: String(m.paidby ?? m.paid ?? 'cash').toLowerCase() as any,
      } as CreateMoneyEntryDto;
    });
    const filtered = rows.filter((x) => x.date && (x.type === 'in' || x.type === 'out') && x.category);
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
  update(@Param('id') id: string, @Body() dto: UpdateMoneyEntryDto) {
    return this.service.update(id, dto);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.service.remove(id);
  }
}
