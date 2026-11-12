import { Controller, Get, NotFoundException, Param, Query, Res, UseFilters } from '@nestjs/common';
import { ParseObjectIdPipe } from '@nestjs/mongoose';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { existsSync } from 'fs';
import { Types } from 'mongoose';
import { MongooseExceptionFilter } from '../../common/filters/mongoose-exception.filter';
import { ActivityImageStorage } from './activity-image.storage';
import { BudgetSummaryQueryDto } from './dto/budget-summary-query.dto';
import { SearchPublicItinerariesDto } from './dto/search-public-itineraries.dto';
import { ItinerariesService } from './itineraries.service';
import { ItineraryBudgetService } from './itinerary-budget.service';

// No login needed: guests can search and read public itineraries (ITN-20, ITN-21).
// Registered BEFORE ItinerariesController in the module, so "public" and "images"
// are matched here and never read as an itinerary id.
@ApiTags('Itineraries (public)')
@UseFilters(MongooseExceptionFilter)
@Controller('api/itineraries')
export class PublicItinerariesController {
  constructor(
    private readonly itineraries: ItinerariesService,
    private readonly budget: ItineraryBudgetService,
    private readonly images: ActivityImageStorage,
  ) {}

  @Get('public/search')
  @ApiOperation({ summary: 'Search public itineraries by keyword, country, city and length (ITN-20, ITN-21, GEN-05)' })
  search(@Query() query: SearchPublicItinerariesDto) {
    return this.itineraries.searchPublic(query);
  }

  @Get('public/:id')
  @ApiOperation({ summary: 'Read-only view of a public itinerary with author, days, activities and budget (ITN-21)' })
  async getPublic(@Param('id', ParseObjectIdPipe) id: Types.ObjectId, @Query() query: BudgetSummaryQueryDto) {
    const itinerary = await this.itineraries.getPublicOrFail(id);
    const [view, author] = await Promise.all([
      this.itineraries.view(itinerary),
      this.itineraries.authorOf(itinerary),
    ]);

    // The budget is a bonus on this page: if exchange rates are down, still show the itinerary
    let budgetSummary: any = null;
    try {
      const currency = await this.budget.resolveCurrency(query.currency);
      budgetSummary = await this.budget.summarize(itinerary, currency);
    } catch (error) {
      budgetSummary = { error: (error as Error).message };
    }
    return { ...view, author, budgetSummary };
  }

  @Get('images/:filename')
  @ApiOperation({ summary: 'Serve an uploaded activity image by URL (ITN-12, GEN-08)' })
  image(@Param('filename') filename: string, @Res() res: Response) {
    const path = this.images.pathFor(filename);
    if (!path || !existsSync(path)) throw new NotFoundException('Image not found');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.sendFile(path);
  }
}
