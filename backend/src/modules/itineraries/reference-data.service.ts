import { BadRequestException, Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Airport } from '../reference/schemas/airport.schema';
import { City } from '../reference/schemas/city.schema';
import { Country } from '../reference/schemas/country.schema';

// Checks values against the seeded reference data (GEN-12). The DTOs only check the FORMAT
// of a code; this checks that the code actually exists in OUR seeded lists.
@Injectable()
export class ReferenceDataService {
  constructor(
    @InjectModel(Country.name) private readonly countryModel: Model<Country>,
    @InjectModel(City.name) private readonly cityModel: Model<City>,
    @InjectModel(Airport.name) private readonly airportModel: Model<Airport>,
  ) {}

  // ITN frontend: the seeded lists the itinerary forms need (country, city, currency and
  // airport pickers), so the frontend never hardcodes a copy that can drift from the seed.
  async lists() {
    const [countries, cities, airports, currencies] = await Promise.all([
      this.countryModel.find().select('-_id code name currency').sort({ name: 1 }).lean(),
      this.cityModel.find().select('-_id city_id name country_code').sort({ name: 1 }).lean(),
      this.airportModel.find().select('-_id iata_code name city_id country_code').sort({ iata_code: 1 }).lean(),
      this.supportedCurrencies(),
    ]);
    return { countries, cities, airports, currencies };
  }

  async assertCountriesExist(codes: string[]): Promise<void> {
    const upper = codes.map((code) => code.toUpperCase());
    const found = await this.countryModel.find({ code: { $in: upper } }).select('code').lean();
    const known = new Set(found.map((country) => country.code));
    const missing = upper.filter((code) => !known.has(code));
    if (missing.length) throw new BadRequestException(`Unknown country code(s): ${missing.join(', ')}`);
  }

  // Returns the city so callers can check which country it belongs to
  async getCityOrFail(cityId: string) {
    const city = await this.cityModel.findOne({ city_id: cityId.toLowerCase() }).lean();
    if (!city) throw new BadRequestException(`Unknown city: ${cityId}`);
    return city;
  }

  // The project description: "the supported currencies are the currency codes listed in Countries.csv"
  async supportedCurrencies(): Promise<string[]> {
    const currencies = await this.countryModel.distinct('currency');
    return (currencies as string[]).map((code) => code.toUpperCase()).sort();
  }

  async assertCurrencySupported(currency: string): Promise<string> {
    const code = currency.toUpperCase();
    const supported = await this.supportedCurrencies();
    if (!supported.includes(code)) {
      throw new BadRequestException(
        `Unsupported currency ${code}. Supported currencies: ${supported.join(', ')}`,
      );
    }
    return code;
  }

  // city_id -> display name, for the cities used in an itinerary
  async cityNames(cityIds: string[]): Promise<Map<string, string>> {
    const cities = await this.cityModel.find({ city_id: { $in: [...new Set(cityIds)] } }).lean();
    return new Map(cities.map((city) => [city.city_id, city.name]));
  }

  // ITN-21 keyword search: which countries / cities have a name (or code) matching the keyword
  async matchKeyword(pattern: RegExp) {
    const [countries, cities] = await Promise.all([
      this.countryModel.find({ $or: [{ name: pattern }, { code: pattern }] }).select('code').lean(),
      this.cityModel.find({ $or: [{ name: pattern }, { city_id: pattern }] }).select('city_id').lean(),
    ]);
    return {
      countryCodes: countries.map((country) => country.code),
      cityIds: cities.map((city) => city.city_id),
    };
  }
}
