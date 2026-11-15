import { ApiProperty } from '@nestjs/swagger';
import { Equals, IsBoolean } from 'class-validator';

export class CancelFlightBookingDto {
  @ApiProperty({
    example: true,
    description: 'Confirm after reviewing GET :id/cancellation-preview',
  })
  @IsBoolean()
  @Equals(true, { message: 'Cancellation must be confirmed' })
  confirmed: boolean;
}
