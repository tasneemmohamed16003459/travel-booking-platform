import { Injectable } from '@nestjs/common';
import { InjectModel } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Airport, AirportDocument } from '../reference/schemas/airport.schema';
import { AirportQueryDto } from './dto/airport-query.dto';

// Stops user input from being read as a regular expression
function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

@Injectable()
export class AirportsService {
  constructor(
    @InjectModel(Airport.name) private readonly airportModel: Model<AirportDocument>,
  ) {}

  async findAll(query: AirportQueryDto) {
    const { page, limit, search, countryCode } = query;
    const filter: Record<string, any> = {};

    if (countryCode) filter.country_code = countryCode.toUpperCase();
    if (search) {
      const pattern = new RegExp(escapeRegex(search.trim()), 'i');
      filter.$or = [{ name: pattern }, { iata_code: pattern }];
    }

    const [data, total] = await Promise.all([
      this.airportModel
        .find(filter)
        .sort({ name: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .lean(),
      this.airportModel.countDocuments(filter),
    ]);

    return { data, total, page, limit, totalPages: Math.ceil(total / limit) };
  }
}