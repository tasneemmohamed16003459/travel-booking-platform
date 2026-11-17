import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, Equals } from 'class-validator';
import { StatusChangeDto } from './status-change.dto';

export class ConfirmedStatusChangeDto extends StatusChangeDto {
  @ApiProperty({
    example: true,
    description: 'Must be true to confirm this status change.',
  })
  @IsBoolean()
  @Equals(true, { message: 'This action must be confirmed' })
  confirmed: boolean;
}