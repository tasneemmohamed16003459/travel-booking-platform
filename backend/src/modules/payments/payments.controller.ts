import { Body, Controller, Get, Headers, HttpCode, Param, Post, Req, UseFilters, UseGuards } from '@nestjs/common';
import { ParseObjectIdPipe } from '@nestjs/mongoose';
import { AuthGuard } from '@nestjs/passport';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Types } from 'mongoose';
import { MongooseExceptionFilter } from '../../common/filters/mongoose-exception.filter';
import { CreatePaymentDto } from './dto/create-payment.dto';
import { RetryPaymentDto } from './dto/retry-payment.dto';
import { PaymentsService } from './payments.service';

@ApiTags('Payments')
@UseFilters(MongooseExceptionFilter)
@Controller('api/payments')
export class PaymentsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Post()
  @UseGuards(AuthGuard('jwt'))
  @ApiOperation({
    summary:
      'Pay for a booking that is awaiting payment, using Stripe test mode. Policies must be accepted first (PAY-01, PAY-02, PAY-04)',
  })
  pay(@Body() dto: CreatePaymentDto, @Req() req: any) {
    return this.paymentsService.pay(dto, req.user.userId);
  }

  // No login: Stripe calls this, and the signature check proves the request is from Stripe
  @Post('webhook')
  @HttpCode(200)
  @ApiOperation({ summary: 'Stripe webhook, called by Stripe only (PAY-01)' })
  webhook(@Req() req: any, @Headers('stripe-signature') signature: string) {
    return this.paymentsService.handleWebhook(req.rawBody, signature);
  }

  @Post(':id/retry')
  @UseGuards(AuthGuard('jwt'))
  @ApiOperation({ summary: 'Retry a failed payment while the booking hold is still valid (PAY-01)' })
  retry(@Param('id', ParseObjectIdPipe) id: Types.ObjectId, @Body() dto: RetryPaymentDto, @Req() req: any) {
    return this.paymentsService.retry(id, dto, req.user.userId);
  }

  @Get(':id')
  @UseGuards(AuthGuard('jwt'))
  @ApiOperation({ summary: 'Payment status, with its refund if there is one (PAY-01, PAY-03)' })
  findOne(@Param('id', ParseObjectIdPipe) id: Types.ObjectId, @Req() req: any) {
    return this.paymentsService.findPayment(id, req.user);
  }
}
