import { Injectable } from '@nestjs/common';
import { join } from 'path';
import PDFDocument from 'pdfkit';
import { Types } from 'mongoose';
import { pdfTextRuns } from '../flight-bookings/pdf-text.util';
import { ItinerariesService } from './itineraries.service';
import { ItineraryBookingsService, LinkedBookingView } from './itinerary-bookings.service';
import { ItineraryBudgetService } from './itinerary-budget.service';

// Same font as the e-tickets: it has Arabic and accented letters
const FONT = join(__dirname, '..', 'flight-bookings', 'assets', 'DejaVuSans.ttf');
const TEXT = '#213247';
const MUTED = '#596A7B';
const ACCENT = '#39726A';
const MARGIN = 48;

const LABELS: Record<string, string> = {
  food: 'Food',
  accommodation: 'Accommodation',
  local_transport: 'In-city transport',
  activities: 'Activities',
  intercity_transport: 'Intercity transport',
};

// "new_york" -> "New York", like the itinerary page shows transport costs
const cityLabel = (cityId: string) => cityId.replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());

// Ends Arabic text with an invisible left-to-right mark, so a price after it keeps its order
const ltr = (text: string) => `${text}\u200E`;

const money = (amount: number, currency: string) => `${amount.toFixed(2)} ${currency}`;

// ITN-28: the itinerary as a PDF, for its owner or (when it is public) for anyone.
// Attached bookings and their costs are only ever included for the owner.
@Injectable()
export class ItineraryPdfService {
  constructor(
    private readonly itineraries: ItinerariesService,
    private readonly bookings: ItineraryBookingsService,
    private readonly budget: ItineraryBudgetService,
  ) {}

  async generate(id: Types.ObjectId, userId?: string, requestedCurrency?: string): Promise<Buffer> {
    const { itinerary, isOwner } = await this.itineraries.findReadableOrFail(id, userId);
    const linked = isOwner ? await this.bookings.linked(itinerary) : [];
    const currency = await this.budget.resolveCurrency(requestedCurrency, userId);
    const [view, author, summary] = await Promise.all([
      this.itineraries.view(itinerary),
      this.itineraries.authorOf(itinerary),
      // If exchange rates are down, the rest of the itinerary is still worth printing
      this.budget.summarize(itinerary, currency, linked).catch(() => null),
    ]);
    return this.render(view, author.name, linked, summary);
  }

  private async render(view: any, author: string, linked: LinkedBookingView[], summary: any): Promise<Buffer> {
    const doc = new PDFDocument({
      size: 'A4',
      margin: MARGIN,
      bufferPages: true,
      info: { Title: view.title, Author: 'Travel Booking Platform' },
    });
    const chunks: Buffer[] = [];
    const finished = new Promise<Buffer>((resolve, reject) => {
      doc.on('data', (chunk: Buffer) => chunks.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(chunks)));
      doc.on('error', reject);
    });
    doc.font(FONT);

    const line = (text: string, size = 10, color = TEXT, indent = 0) => {
      doc.fontSize(size).fillColor(color);
      for (const paragraph of text.split(/\r?\n/)) {
        const runs = pdfTextRuns(paragraph);
        doc.x = MARGIN + indent;
        runs.forEach((run, index) =>
          doc.text(run.text, {
            width: doc.page.width - 2 * MARGIN - indent,
            lineGap: 3,
            continued: index < runs.length - 1,
            // Shapes a whole Arabic run at once, in its correct order (see FLT-23)
            ...(run.rtl ? { features: [] } : {}),
          }),
        );
      }
      doc.x = MARGIN;
    };
    // A heading never sits alone at the bottom of a page
    const heading = (text: string, size = 14) => {
      if (doc.y > doc.page.height - MARGIN - 90) doc.addPage();
      else doc.moveDown(0.8);
      line(text, size, ACCENT);
    };

    line('TRAVEL BOOKING PLATFORM', 9, ACCENT);
    line(view.title, 22);
    const length = `${view.dayCount} day${view.dayCount === 1 ? '' : 's'}`;
    line(
      view.endDate ? `${view.startDate} to ${view.endDate}  |  ${length}` : `Starts ${view.startDate}  |  No days yet`,
      11,
      MUTED,
    );
    line(`Countries: ${view.countries.join(', ')}  |  By ${author}`, 10, MUTED);
    if (view.clonedFrom) line(`Cloned from an itinerary by ${view.clonedFrom.authorName}`, 9, MUTED);

    for (const day of view.days) {
      heading(`Day ${day.dayNumber}: ${day.cityName ?? day.cityId}  |  ${day.date}`);
      if (day.notes) line(day.notes, 10, MUTED);
      for (const booking of linked.filter((item) => item.dayId === String(day._id))) {
        line(`Booking: ${booking.title}`, 11);
        for (const detail of booking.details) line(detail, 9, MUTED, 12);
        line(
          `Reference ${booking.reference}  |  ${booking.status}  |  ${money(booking.price, booking.currency)}` +
            (booking.inBudget ? '' : ' (not counted in the budget)'),
          9,
          MUTED,
          12,
        );
      }
      // Timed activities in order first, like the itinerary page
      const activities = [...day.activities].sort((a, b) => (a.time ?? '99').localeCompare(b.time ?? '99'));
      for (const activity of activities) {
        const cost = activity.cost != null && activity.currency ? `  |  ${money(activity.cost, activity.currency)}` : '';
        line(`${activity.time ? `${activity.time}  ` : ''}${ltr(activity.name)}${cost}`, 11);
        if (activity.description) line(activity.description, 9, MUTED, 12);
      }
      if (!activities.length) line('No activities planned.', 10, MUTED);
      for (const entry of day.budgetEntries) {
        line(`${LABELS[entry.category]}${entry.note ? ` (${ltr(entry.note)})` : ''}: ${money(entry.amount, entry.currency)}`, 9);
      }
      for (const cost of view.transportCosts.filter((item: any) => String(item.dayId) === String(day._id))) {
        line(
          `Transport (${cost.mode}), ${cityLabel(cost.fromCityId)} to ${cityLabel(cost.toCityId)}: ${money(cost.amount, cost.currency)}`,
          9,
        );
      }
    }

    heading('Budget');
    if (summary) {
      for (const [category, amount] of Object.entries<number>(summary.byCategory)) {
        line(`${LABELS[category]}: ${money(amount, summary.currency)}`);
      }
      line(`Total: ${money(summary.total, summary.currency)}`, 13);
      if (summary.exchangeRates) {
        const rateDate = new Date(summary.exchangeRates.rateDate).toISOString().slice(0, 10);
        line(`Converted with ${summary.exchangeRates.source} rates from ${rateDate}.`, 8, MUTED);
      }
    } else {
      line('The total could not be calculated because exchange rates are unavailable.', 10, MUTED);
    }

    const pages = doc.bufferedPageRange();
    for (let index = 0; index < pages.count; index++) {
      doc.switchToPage(index);
      doc
        .fontSize(8)
        .fillColor(MUTED)
        .text(`Page ${index + 1} of ${pages.count}`, MARGIN, 804, { lineBreak: false });
    }
    doc.end();
    return finished;
  }
}
