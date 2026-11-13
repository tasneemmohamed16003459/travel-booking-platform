import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, Matches } from 'class-validator';

const LOCAL_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

// FLT-05: only the schedule can be edited. The status changes through
// POST /flights/:id/cancel or automatically (FLT-30).
export class UpdateFlightDto {
  @ApiPropertyOptional({
    example: '2026-12-20T09:00',
    description: 'New departure time, in the LOCAL time of the departure airport',
  })
  @IsOptional()
  @Matches(LOCAL_DATE_TIME, { message: 'departureTime must look like 2026-12-20T09:00' })
  departureTime?: string;

  @ApiPropertyOptional({
    example: '2026-12-20T13:30',
    description: 'New arrival time, in the LOCAL time of the arrival airport',
  })
  @IsOptional()
  @Matches(LOCAL_DATE_TIME, { message: 'arrivalTime must look like 2026-12-20T13:30' })
  arrivalTime?: string;
}