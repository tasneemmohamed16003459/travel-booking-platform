export enum BookingType {
  HOTEL = 'hotel',
  FLIGHT = 'flight',
}

// Currencies that Stripe charges in whole units instead of cents
const ZERO_DECIMAL_CURRENCIES = new Set([
  'BIF', 'CLP', 'DJF', 'GNF', 'JPY', 'KMF', 'KRW', 'MGA',
  'PYG', 'RWF', 'UGX', 'VND', 'VUV', 'XAF', 'XOF', 'XPF',
]);

// PAY-04: the single currency for every flight and hotel price, payment and refund.
// Read on each call because ConfigModule loads .env after this file is imported.
export function platformCurrency(): string {
  return (process.env.PLATFORM_CURRENCY || 'USD').trim().toUpperCase();
}

// Stripe amounts are integers in the currency's smallest unit (cents for USD)
export function toMinorUnits(amount: number, currency = platformCurrency()): number {
  return ZERO_DECIMAL_CURRENCIES.has(currency) ? Math.round(amount) : Math.round(amount * 100);
}

export function fromMinorUnits(amountMinor: number, currency = platformCurrency()): number {
  return ZERO_DECIMAL_CURRENCIES.has(currency) ? amountMinor : amountMinor / 100;
}
