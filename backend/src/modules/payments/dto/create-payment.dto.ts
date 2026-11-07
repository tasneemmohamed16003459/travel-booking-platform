import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsMongoId, IsOptional, Matches } from 'class-validator';
import { BookingType } from '../payments.constants';

// Only Stripe PaymentMethod ids are accepted, never card numbers (section 6.4)
export const PAYMENT_METHOD_ID_REGEX = /^pm_[A-Za-z0-9_]+$/;

export class CreatePaymentDto {
  @ApiProperty({ enum: BookingType, example: BookingType.HOTEL })
  @IsEnum(BookingType)
  bookingType: BookingType;

  @ApiProperty({ example: '665f1c2b9d3e4a0012345678' })
  @IsMongoId()
  bookingId: string;

  @ApiPropertyOptional({
    example: 'pm_card_visa',
    description:
      'A Stripe PaymentMethod id. Send a test one (pm_card_visa succeeds, pm_card_visa_chargeDeclined fails) ' +
      'to pay straight from Swagger. Leave it out to get a clientSecret for the frontend instead.',
  })
  @IsOptional()
  @Matches(PAYMENT_METHOD_ID_REGEX, { message: 'paymentMethodId must be a Stripe PaymentMethod id (pm_...)' })
  paymentMethodId?: string;
}
