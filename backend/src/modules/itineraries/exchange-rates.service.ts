import { Injectable, Logger, ServiceUnavailableException } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { DEFAULT_FX_API_URL, DEFAULT_FX_BASE_CURRENCY } from './itinerary.constants';
import { ReferenceDataService } from './reference-data.service';
import { ExchangeRate } from './schemas/exchange-rate.schema';

export interface RateTable {
  base: string;
  rates: Record<string, number>;
  rateDate: Date;
  fetchedAt: Date;
  stale: boolean; // true when FXRatesAPI failed and older cached rates are being used
}

// ITN-18: FXRatesAPI integration. Rates are fetched at most once per day (UTC), cached in
// MongoDB, and the cache is used whenever the API is unavailable. The API key (optional for
// FXRatesAPI's free tier) is read from .env and never sent to the frontend.
// Configurable in .env; read on each call because ConfigModule loads .env after imports
const fxBase = () => (process.env.FX_BASE_CURRENCY || DEFAULT_FX_BASE_CURRENCY).trim().toUpperCase();
const fxUrl = () => (process.env.FX_API_URL || DEFAULT_FX_API_URL).trim();

@Injectable()
export class ExchangeRatesService {
  private readonly logger = new Logger(ExchangeRatesService.name);
  private refreshing: Promise<RateTable> | null = null; // stops parallel requests double-fetching

  constructor(
    @InjectModel(ExchangeRate.name) private readonly rateModel: Model<ExchangeRate>,
    private readonly referenceData: ReferenceDataService,
  ) {}

  async getRates(): Promise<RateTable> {
    const cached = await this.rateModel.findOne({ base: fxBase() }).lean();
    if (cached && this.isToday(cached.fetchedAt)) return this.toTable(cached, false);

    this.refreshing ??= this.refresh(cached).finally(() => (this.refreshing = null));
    return this.refreshing;
  }

  // amount in `from` -> amount in `to`, going through the base currency (USD)
  convert(amount: number, from: string, to: string, table: RateTable): number {
    if (from === to) return amount;
    const fromRate = from === table.base ? 1 : table.rates[from];
    const toRate = to === table.base ? 1 : table.rates[to];
    if (!fromRate || !toRate) {
      throw new ServiceUnavailableException(
        `No exchange rate available between ${from} and ${to}`,
      );
    }
    return (amount / fromRate) * toRate;
  }

  private async refresh(cached: any): Promise<RateTable> {
    try {
      const fresh = await this.fetchFromApi();
      const saved = await this.rateModel
        .findOneAndUpdate(
          { base: fxBase() },
          { base: fxBase(), ...fresh, fetchedAt: new Date() },
          { upsert: true, returnDocument: 'after', lean: true },
        )
        .exec();
      return this.toTable(saved, false);
    } catch (error) {
      this.logger.warn(`FXRatesAPI request failed: ${(error as Error).message}`);
      // ITN-18: "If the API is unavailable, the last cached rates are used"
      if (cached) return this.toTable(cached, true);
      throw new ServiceUnavailableException(
        'Exchange rates are unavailable right now and none are cached yet. Please try again later.',
      );
    }
  }

  private async fetchFromApi(): Promise<{ rates: Record<string, number>; rateDate: Date }> {
    const currencies = await this.referenceData.supportedCurrencies();
    const url = new URL(fxUrl());
    url.searchParams.set('base', fxBase());
    url.searchParams.set('currencies', currencies.join(','));
    const apiKey = process.env.FX_RATES_API_KEY?.trim();
    if (apiKey && !apiKey.startsWith('your_')) url.searchParams.set('api_key', apiKey);

    const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);

    const body: any = await response.json();
    if (body?.success === false || typeof body?.rates !== 'object' || body.rates === null) {
      throw new Error(body?.description || body?.error || 'Unexpected response format');
    }

    const rates: Record<string, number> = {};
    for (const [code, value] of Object.entries(body.rates)) {
      if (typeof value === 'number' && value > 0) rates[code.toUpperCase()] = value;
    }
    return { rates, rateDate: body.date ? new Date(body.date) : new Date() };
  }

  private toTable(doc: any, stale: boolean): RateTable {
    const rates = doc.rates instanceof Map ? Object.fromEntries(doc.rates) : { ...doc.rates };
    return { base: doc.base, rates, rateDate: doc.rateDate, fetchedAt: doc.fetchedAt, stale };
  }

  private isToday(date: Date): boolean {
    return new Date(date).toISOString().slice(0, 10) === new Date().toISOString().slice(0, 10);
  }
}
