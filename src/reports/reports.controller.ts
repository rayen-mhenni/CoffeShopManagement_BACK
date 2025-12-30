import { Controller, Get, Query, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { ReportsService } from './reports.service';
import { OverviewQueryDto } from './dto/overview-query.dto';
import { DashboardQueryDto } from './dto/dashboard-query.dto';

@UseGuards(JwtAuthGuard)
@Controller('reports')
export class ReportsController {
  constructor(private readonly service: ReportsService) {}

  // GET /api/reports/overview?from=YYYY-MM-DD&to=YYYY-MM-DD&beefIngredientId=...
  @Get('overview')
  overview(@Query() q: OverviewQueryDto) {
    return this.service.overview({
      from: q.from,
      to: q.to,
      beefIngredientId: q.beefIngredientId,
    });
  }

// GET /api/reports/alerts-count?from=YYYY-MM-DD&to=YYYY-MM-DD
@Get('alerts-count')
alertsCount(@Query() q: OverviewQueryDto) {
  return this.service.alertsCount({ from: q.from, to: q.to });
}


// GET /api/reports/dashboard?date=YYYY-MM-DD
@Get('dashboard')
dashboard(@Query() q: DashboardQueryDto) {
  return this.service.dashboard({ date: q.date });
}

}
