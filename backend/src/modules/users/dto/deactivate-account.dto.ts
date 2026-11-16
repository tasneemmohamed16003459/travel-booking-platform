import { ApiProperty } from '@nestjs/swagger';
import {
  IsNotEmpty,
  IsString,
  IsBoolean,
  Equals,
} from 'class-validator';

// ACC-12: the user confirms the deactivation by entering their password
export class DeactivateAccountDto {
  @ApiProperty({ description: 'Your current password, to confirm' })
  @IsString()
  @IsNotEmpty()
  password: string;

  @ApiProperty({
    example: true,
    description: 'Must be true to confirm account deactivation.',
  })
  @IsBoolean()
  @Equals(true, { message: 'Account deactivation must be confirmed' })
  confirmed: boolean;
}