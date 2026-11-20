import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length, Matches } from 'class-validator';

const LOCAL_DATE_TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

export class CreateFlightDto {
  @ApiProperty({ example: 'MS777' })
  @IsString()
  @Matches(/^[A-Za-z0-9]{3,8}$/, { message: 'flightNumber must be 3-8 letters or digits' })
  flightNumber: string;

  @ApiProperty({ example: 'CAI', description: 'Departure airport IATA code' })
  @IsString()
  @Length(3, 3)
  originIata: string;

  @ApiProperty({ example: 'FRA', description: 'Arrival airport IATA code' })
  @IsString()
  @Length(3, 3)
  destinationIata: string;

  @ApiProperty({
    example: '2026-12-20T08:00',
    description: 'Departure time in the LOCAL time of the departure airport (YYYY-MM-DDTHH:mm)',
  })
  @Matches(LOCAL_DATE_TIME, { message: 'departureTime must look like 2026-12-20T08:00' })
  departureTime: string;

  @ApiProperty({
    example: '2026-12-20T12:30',
    description: 'Arrival time in the LOCAL time of the arrival airport (YYYY-MM-DDTHH:mm)',
  })
  @Matches(LOCAL_DATE_TIME, { message: 'arrivalTime must look like 2026-12-20T12:30' })
  arrivalTime: string;
}