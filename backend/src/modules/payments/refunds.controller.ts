import { Controller, Get, Param, Req, UseFilters, UseGuards } from '@nestjs/common';
import { ParseObjectIdPipe } from '@nestjs/mongoose';
import { AuthGuard } from '@nestjs/passport';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { Types } from 'mongoose';
import { MongooseExceptionFilter } from '../../common/filters/mongoose-exception.filter';
import { PaymentsService } from './payments.service';

@ApiTags('Payments')
@UseFilters(MongooseExceptionFilter)
@UseGuards(AuthGuard('jwt'))
@Controller('api/refunds')
export class RefundsController {
  constructor(private readonly paymentsService: PaymentsService) {}

  @Get(':id')
  @ApiOperation({ summary: 'Refund amount, percentage and status (PAY-03)' })
  findOne(@Param('id', ParseObjectIdPipe) id: Types.ObjectId, @Req() req: any) {
    return this.paymentsService.findRefund(id, req.user);
  }
}
