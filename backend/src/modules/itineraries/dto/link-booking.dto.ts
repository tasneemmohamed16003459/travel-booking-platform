import { ApiProperty } from '@nestjs/swagger';
import { IsEnum, IsMongoId } from 'class-validator';
import { BookingType } from '../../payments/payments.constants';

// ITN-27: body of POST /api/itineraries/:id/bookings
export class LinkBookingDto {
  @ApiProperty({ example: '665f1c2a9b1e8a0012345678', description: '_id of a day in this itinerary' })
  @IsMongoId()
  dayId: string;

  @ApiProperty({ enum: BookingType, example: BookingType.HOTEL })
  @IsEnum(BookingType)
  bookingType: BookingType;

  @ApiProperty({ example: '665f1c2a9b1e8a0012345679', description: '_id of one of my Confirmed bookings' })
  @IsMongoId()
  bookingId: string;
}
