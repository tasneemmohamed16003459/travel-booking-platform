import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, Matches } from 'class-validator';
import { PAYMENT_METHOD_ID_REGEX } from './create-payment.dto';

export class RetryPaymentDto {
  @ApiPropertyOptional({ example: 'pm_card_visa' })
  @IsOptional()
  @Matches(PAYMENT_METHOD_ID_REGEX, { message: 'paymentMethodId must be a Stripe PaymentMethod id (pm_...)' })
  paymentMethodId?: string;
}
