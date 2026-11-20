import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsInt,
  IsMongoId,
  Max,
  Min,
  IsOptional,
  ValidateNested,
} from 'class-validator';
import { IsDateOnly } from '../../../common/decorators/is-date-only.decorator';
import { MAX_ROOMS_PER_BOOKING } from '../hotel-bookings.constants';

export class RoomGuestAssignmentDto {
  @ApiProperty({ example: '665f1c2b9d3e4a0012345679' })
  @IsMongoId()
  roomId: string;

  @ApiProperty({ example: 1, minimum: 0 })
  @Type(() => Number)
  @IsInt()
  @Min(0)
  adults: number;

  @ApiPropertyOptional({ type: [Number], example: [7, 12], description: 'Child ages from 0 through 17' })
  @IsOptional()
  @IsArray()
  @Type(() => Number)
  @IsInt({ each: true })
  @Min(0, { each: true })
  @Max(17, { each: true })
  childrenAges?: number[];
}

export class CreateHotelBookingDto {
  @ApiProperty({ example: '665f1c2b9d3e4a0012345678' })
  @IsMongoId()
  hotelId: string;

  @ApiProperty({
    type: [RoomGuestAssignmentDto],
    description: `HTL-16: assign adults and children to one to ${MAX_ROOMS_PER_BOOKING} rooms in the same hotel`,
  })
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(MAX_ROOMS_PER_BOOKING)
  @ArrayUnique((assignment: RoomGuestAssignmentDto) => assignment.roomId)
  @ValidateNested({ each: true })
  @Type(() => RoomGuestAssignmentDto)
  guestAssignments: RoomGuestAssignmentDto[];

  @ApiProperty({ example: '2026-12-10' })
  @IsDateOnly()
  checkIn: string;

  @ApiProperty({ example: '2026-12-15' })
  @IsDateOnly()
  checkOut: string;

}
