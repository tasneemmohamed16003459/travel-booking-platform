import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, IsString, Length, Matches } from 'class-validator';

export class CreateFlightDto {
  @ApiProperty({ example: 'MS777' })
  @IsString()
  @Matches(/^[A-Za-z0-9]{3,8}$/, { message: 'flightNumber must be 3-8 letters/digits' })
  flightNumber: string;

  @ApiProperty({ example: 'CAI', description: 'Departure airport IATA code' })
  @IsString() @Length(3, 3)
  originIata: string;

  @ApiProperty({ example: 'JFK', description: 'Arrival airport IATA code' })
  @IsString() @Length(3, 3)
  destinationIata: string;

  @ApiProperty({ example: '2026-12-20T08:00:00Z', description: 'Departure time in UTC' })
  @IsDateString()
  departureTime: string;

  @ApiProperty({ example: '2026-12-20T20:30:00Z', description: 'Arrival time in UTC' })
  @IsDateString()
  arrivalTime: string;
}