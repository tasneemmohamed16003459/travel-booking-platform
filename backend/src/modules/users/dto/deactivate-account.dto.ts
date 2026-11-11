import { ApiProperty } from '@nestjs/swagger';
import { IsNotEmpty, IsString } from 'class-validator';

// ACC-12: the user confirms the deactivation by entering their password
export class DeactivateAccountDto {
  @ApiProperty({ description: 'Your current password, to confirm' })
  @IsString()
  @IsNotEmpty()
  password: string;
}