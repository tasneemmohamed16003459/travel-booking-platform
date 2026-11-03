import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length } from 'class-validator';

export class CancelFlightDto {
  @ApiProperty({ example: 'Aircraft maintenance' })
  @IsString() @Length(3, 300)
  reason: string;
}