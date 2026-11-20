import { ApiProperty } from '@nestjs/swagger';
import { IsInt, IsNotEmpty, IsNumber, IsPositive, IsString, Min } from 'class-validator';

export class CreateRoomDto {
  @ApiProperty({ example: '204', description: 'Number or name, unique within the hotel' })
  @IsString()
  @IsNotEmpty()
  roomNumber: string;

  @ApiProperty({ example: 'Deluxe Double' })
  @IsString()
  @IsNotEmpty()
  type: string;

  @ApiProperty({ example: 2, minimum: 1 })
  @IsInt()
  @Min(1)
  beds: number;

  @ApiProperty({ example: 3, minimum: 1 })
  @IsInt()
  @Min(1)
  maxOccupancy: number;

  @ApiProperty({ example: 120, description: 'Must be greater than 0' })
  @IsNumber()
  @IsPositive()
  pricePerNight: number;
}
