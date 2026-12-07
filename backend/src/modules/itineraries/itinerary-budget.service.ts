import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { BookingType, platformCurrency } from '../payments/payments.constants';
import { User } from '../users/schemas/user.schema';
import { ExchangeRatesService, RateTable } from './exchange-rates.service';
import { BudgetCategory, INTERCITY_TRANSPORT } from './itinerary.constants';
import { buildCityGroups, dayDate, toDateOnly } from './itinerary-view.util';
import { LinkedBookingView } from './itinerary-bookings.service';
import { ReferenceDataService } from './reference-data.service';
import { ItineraryDocument } from './schemas/itinerary.schema';

const round = (amount: number) => Math.round(amount * 100) / 100;

// ITN-14 + ITN-18 (+ ITN-09 group subtotals): the itinerary's total budget, broken down by
// category, by day and by city group, converted into ONE display currency.
// Nothing here is stored: it is recalculated on every request, so adding, deleting or
// moving days (ITN-07, ITN-08) always gives correct totals.
@Injectable()
export class ItineraryBudgetService {
  constructor(
    @InjectModel(User.name) private readonly userModel: Model<User>,
    private readonly exchangeRates: ExchangeRatesService,
    private readonly referenceData: ReferenceDataService,
  ) {}

  // Display currency: the ?currency query, else the user's preferred currency (ACC-09),
  // else the platform currency (PAY-04)
  async resolveCurrency(requested: string | undefined, userId?: string): Promise<string> {
    let currency = requested;
    if (!currency && userId) {
      const user: any = await this.userModel.findById(userId).lean();
      currency = user?.preferredCurrency;
    }
    return this.referenceData.assertCurrencySupported(currency || platformCurrency());
  }

  // `bookings` (ITN-27) is passed only for the itinerary's owner, so the public budget
  // never includes what the owner paid for their bookings
  async summarize(itinerary: ItineraryDocument | any, currency: string, bookings: LinkedBookingView[] = []) {
    const days: any[] = itinerary.days ?? [];
    const startDate = new Date(itinerary.startDate);

    // Every amount in the itinerary, tagged with where it belongs
    const lines: { dayIndex: number; category: string; amount: number; currency: string }[] = [];
    days.forEach((day, dayIndex) => {
      for (const entry of day.budgetEntries) {
        lines.push({ dayIndex, category: entry.category, amount: entry.amount, currency: entry.currency });
      }
      for (const activity of day.activities) {
        // ITN-14: activity costs count under Activities
        if (activity.cost !== undefined && activity.cost !== null && activity.currency) {
          lines.push({ dayIndex, category: BudgetCategory.ACTIVITIES, amount: activity.cost, currency: activity.currency });
        }
      }
    });
    for (const cost of itinerary.transportCosts ?? []) {
      const dayIndex = days.findIndex((day) => String(day._id) === String(cost.dayId));
      lines.push({ dayIndex, category: INTERCITY_TRANSPORT, amount: cost.amount, currency: cost.currency });
    }

    for (const booking of bookings.filter((item) => item.inBudget)) {
      lines.push({
        dayIndex: days.findIndex((day) => String(day._id) === booking.dayId),
        category: booking.bookingType === BookingType.FLIGHT ? INTERCITY_TRANSPORT : BudgetCategory.ACCOMMODATION,
        amount: booking.price,
        currency: booking.currency,
      });
    }

    // Only call FXRatesAPI when something actually needs converting
    const needsRates = lines.some((line) => line.currency !== currency);
    const rates: RateTable | null = needsRates ? await this.exchangeRates.getRates() : null;
    const toDisplay = (amount: number, from: string) =>
      rates ? this.exchangeRates.convert(amount, from, currency, rates) : amount;

    const byCategory: Record<string, number> = {
      [BudgetCategory.FOOD]: 0,
      [BudgetCategory.ACCOMMODATION]: 0,
      [BudgetCategory.LOCAL_TRANSPORT]: 0,
      [BudgetCategory.ACTIVITIES]: 0,
      [INTERCITY_TRANSPORT]: 0,
    };
    const byDayTotals = days.map(() => 0);
    let total = 0;

    for (const line of lines) {
      const amount = toDisplay(line.amount, line.currency);
      byCategory[line.category] = (byCategory[line.category] ?? 0) + amount;
      if (line.dayIndex >= 0) byDayTotals[line.dayIndex] += amount;
      total += amount;
    }

    const byDay = days.map((day, index) => ({
      dayId: day._id,
      dayNumber: index + 1,
      date: toDateOnly(dayDate(startDate, index)),
      cityId: day.cityId,
      total: round(byDayTotals[index]),
    }));

    // ITN-09: each city group with its day count and budget subtotal
    const cityNames = await this.referenceData.cityNames(days.map((day) => day.cityId));
    const byCityGroup = buildCityGroups(days, startDate, cityNames).map((group) => ({
      ...group,
      subtotal: round(byDayTotals.slice(group.fromDay - 1, group.toDay).reduce((a, b) => a + b, 0)),
    }));

    return {
      currency,
      total: round(total),
      byCategory: Object.fromEntries(Object.entries(byCategory).map(([key, value]) => [key, round(value)])),
      byDay,
      byCityGroup,
      // ITN-18: show which rates were used and when they are from
      exchangeRates: rates
        ? { source: 'FXRatesAPI', base: rates.base, rateDate: rates.rateDate, fetchedAt: rates.fetchedAt, stale: rates.stale }
        : null,
    };
  }
}
