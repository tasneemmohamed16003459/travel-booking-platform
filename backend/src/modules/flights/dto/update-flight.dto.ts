import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsEnum, IsOptional } from 'class-validator';
import { FlightStatus } from '../schemas/flight.schema';

export class UpdateFlightDto {
  @ApiPropertyOptional({ example: '2026-12-20T09:00:00Z' })
  @IsOptional() @IsDateString()
  departureTime?: string;

  @ApiPropertyOptional({ example: '2026-12-20T21:30:00Z' })
  @IsOptional() @IsDateString()
  arrivalTime?: string;

  // 'cancelled' is set only through POST /flights/:id/cancel
  @ApiPropertyOptional({ enum: [FlightStatus.SCHEDULED, FlightStatus.DEPARTED] })
  @IsOptional()
  @IsEnum([FlightStatus.SCHEDULED, FlightStatus.DEPARTED])
  status?: FlightStatus;
}