import { Body, Controller, Get, Param, ParseEnumPipe, Post, Req, UseFilters, UseGuards } from '@nestjs/common';
import { ParseObjectIdPipe } from '@nestjs/mongoose';
import { AuthGuard } from '@nestjs/passport';
import { ApiOperation, ApiParam, ApiTags } from '@nestjs/swagger';
import { Types } from 'mongoose';
import { MongooseExceptionFilter } from '../../common/filters/mongoose-exception.filter';
import { BookingProviderRegistry } from './booking-provider.registry';
import { AcceptPoliciesDto } from './dto/accept-policies.dto';
import { BookingType } from './payments.constants';

@ApiTags('Payments')
@UseFilters(MongooseExceptionFilter)
@UseGuards(AuthGuard('jwt'))
@Controller('api/bookings')
export class BookingPoliciesController {
  constructor(private readonly registry: BookingProviderRegistry) {}

  @Get(':type/:id/policies')
  @ApiParam({ name: 'type', enum: BookingType })
  @ApiOperation({ summary: 'Policies and total price to review before paying (PAY-02)' })
  getPolicies(
    @Param('type', new ParseEnumPipe(BookingType)) type: BookingType,
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Req() req: any,
  ) {
    return this.registry.get(type).getPolicies(id.toString(), req.user.userId);
  }

  @Post(':type/:id/accept-policies')
  @ApiParam({ name: 'type', enum: BookingType })
  @ApiOperation({ summary: 'Accept the policies; the time is stored and payment is allowed after this (PAY-02)' })
  acceptPolicies(
    @Param('type', new ParseEnumPipe(BookingType)) type: BookingType,
    @Param('id', ParseObjectIdPipe) id: Types.ObjectId,
    @Body() _dto: AcceptPoliciesDto,
    @Req() req: any,
  ) {
    return this.registry.get(type).acceptPolicies(id.toString(), req.user.userId);
  }
}
