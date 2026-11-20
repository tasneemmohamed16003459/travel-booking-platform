import { ApiProperty } from '@nestjs/swagger';
import { IsString, Length, IsBoolean, Equals } from 'class-validator';

export class CancelFlightDto {
  @ApiProperty({ example: 'Aircraft maintenance' })
  @IsString()
  @Length(3, 300)
  reason: string;

  @ApiProperty({
    example: true,
    description: 'Must be true to confirm flight cancellation',
  })
  @IsBoolean()
  @Equals(true, { message: 'Cancellation must be confirmed' })
  confirmed: boolean;
}