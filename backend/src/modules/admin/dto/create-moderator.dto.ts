import { ApiProperty } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsEmail, IsEnum, IsMongoId, IsNotEmpty, IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { ProviderType } from '../../users/schemas/user.schema';

// ACC-13: an admin creates a hotel or airline moderator linked to exactly one provider
export class CreateModeratorDto {
  @ApiProperty({ example: 'Nile Hotel Moderator' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @ApiProperty({ example: 'moderator@nilehotel.com' })
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsEmail()
  email: string;

  // ACC-01 password rules: at least 8 characters, at least one letter and one digit
  @ApiProperty({ example: 'TempPass1', description: 'Temporary password; the moderator must change it at first login' })
  @IsString()
  @MinLength(8)
  @Matches(/^(?=.*[A-Za-z])(?=.*\d).+$/, {
    message: 'temporaryPassword must contain at least one letter and one digit',
  })
  temporaryPassword: string;

  @ApiProperty({ enum: ProviderType })
  @IsEnum(ProviderType)
  providerType: ProviderType;

  @ApiProperty({ description: 'The _id of the hotel or airline this moderator will manage' })
  @IsMongoId()
  providerId: string;
}