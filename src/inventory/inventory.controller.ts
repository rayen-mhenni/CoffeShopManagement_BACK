import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { InventoryService } from './inventory.service';
import { ReceiveStockDto } from './dto/receive-stock.dto';
import { AdjustOutDto } from './dto/adjust-out.dto';

@UseGuards(JwtAuthGuard)
@Controller('inventory')
export class InventoryController {
  constructor(private readonly service: InventoryService) {}

  // movements history
  @Get('movements')
  listMovements() {
    return this.service.listMovements();
  }

  // FIFO lots per ingredient
  @Get('lots/:ingredientId')
  listLots(@Param('ingredientId') ingredientId: string) {
    return this.service.listLots(ingredientId);
  }

  // Receive stock (creates FIFO lot if ingredient.costingMethod=fifo, updates avg cost otherwise)
  @Post('receive')
  receive(@Body() dto: ReceiveStockDto) {
    return this.service.receiveStock(dto);
  }

  // Adjust out (waste/loss)
  @Post('adjust-out')
  adjustOut(@Body() dto: AdjustOutDto) {
    return this.service.adjustOut(dto);
  }
}
