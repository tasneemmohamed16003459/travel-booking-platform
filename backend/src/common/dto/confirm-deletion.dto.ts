import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, Equals } from 'class-validator';

export class ConfirmDeletionDto {
  @ApiProperty({
    example: true,
    description: 'Must be true to confirm deletion',
  })
  @IsBoolean()
  @Equals(true, { message: 'Deletion must be confirmed' })
  confirmed: boolean;
}