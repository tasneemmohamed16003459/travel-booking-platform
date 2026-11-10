import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsEnum, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../../../common/dto/pagination-query.dto';
import { HotelBookingStatus } from '../../hotel/schemas/hotel-booking.schema';

export class HotelBookingQueryDto extends PaginationQueryDto {
  @ApiPropertyOptional({ enum: HotelBookingStatus })
  @IsOptional()
  @IsEnum(HotelBookingStatus)
  status?: HotelBookingStatus;
}
