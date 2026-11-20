import { Controller, Get, Query, UseFilters } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { MongooseExceptionFilter } from '../../common/filters/mongoose-exception.filter';
import { AirportsService } from './airports.service';
import { AirportQueryDto } from './dto/airport-query.dto';

@ApiTags('Airports')
@UseFilters(MongooseExceptionFilter)
@Controller('api/airports')
export class AirportsController {
  constructor(private readonly airportsService: AirportsService) {}

  @Get()
  @ApiOperation({
    summary: 'Predefined read-only list of airports, with search and pagination (FLT-02, GEN-05)',
  })
  findAll(@Query() query: AirportQueryDto) {
    return this.airportsService.findAll(query);
  }
}