import { Controller, Get, Param, Query, Req, Res, UseFilters, UseGuards } from '@nestjs/common';
import { ParseObjectIdPipe } from '@nestjs/mongoose';
import { ApiOperation, ApiProduces, ApiTags } from '@nestjs/swagger';
import type { Response } from 'express';
import { Types } from 'mongoose';
import { MongooseExceptionFilter } from '../../common/filters/mongoose-exception.filter';
import { OptionalJwtGuard } from '../../common/guards/optional-jwt.guard';
import { BudgetSummaryQueryDto } from './dto/budget-summary-query.dto';
import { SearchPublicItinerariesDto } from './dto/search-public-itineraries.dto';
import { ItinerariesService } from './itineraries.service';
import { ItineraryBudgetService } from './itinerary-budget.service';
import { ItineraryPdfService } from './itinerary-pdf.service';
import { ReferenceDataService } from './reference-data.service';

// No login needed: guests can search and read public itineraries (ITN-20, ITN-21).
// Registered BEFORE ItinerariesController in the module, so "public" is matched here
// and never read as an itinerary id.
@ApiTags('Itineraries (public)')
@UseFilters(MongooseExceptionFilter)
@Controller('api/itineraries')
export class PublicItinerariesController {
  constructor(
    private readonly itineraries: ItinerariesService,
    private readonly budget: ItineraryBudgetService,
    private readonly referenceData: ReferenceDataService,
    private readonly pdf: ItineraryPdfService,
  ) {}

  @Get('reference')
  @ApiOperation({ summary: 'Seeded countries, cities, airports and supported currencies for the itinerary forms (GEN-12)' })
  reference() {
    return this.referenceData.lists();
  }

  @Get('public/search')
  @ApiOperation({ summary: 'Search public itineraries by keyword, country, city and length (ITN-20, ITN-21, GEN-05)' })
  search(@Query() query: SearchPublicItinerariesDto) {
    return this.itineraries.searchPublic(query);
  }

  @Get('public/:id')
  @ApiOperation({ summary: 'Read-only view of a public itinerary with author, days, activities and budget (ITN-21)' })
  async getPublic(@Param('id', ParseObjectIdPipe) id: Types.ObjectId, @Query() query: BudgetSummaryQueryDto) {
    const itinerary = await this.itineraries.getPublicOrFail(id);
    // ITN-27: the owner's bookings are private
    const [{ bookings: _private, ...view }, author] = await Promise.all([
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

  @Get(':id/pdf')
  @UseGuards(OptionalJwtGuard)
  @ApiProduces('application/pdf')
  @ApiOperation({
    summary: 'Download an itinerary as PDF: my own, or any public one without login (ITN-28)',
    description: 'Days, cities, activities and budget. Attached bookings and their costs are included only for the owner.',
  })
  async downloadPdf(
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Query() query: BudgetSummaryQueryDto,
    @Req() req: any,
    @Res() res: Response,
  ) {
    const buffer = await this.pdf.generate(id, req.user?.userId, query.currency);
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="itinerary-${id}.pdf"`);
    res.setHeader('Cache-Control', 'private, no-store'); // the owner's copy differs from the public one
    res.send(buffer);
  }
}
