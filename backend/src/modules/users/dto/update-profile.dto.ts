import { ApiPropertyOptional } from '@nestjs/swagger';
import { Transform } from 'class-transformer';
import { IsNotEmpty, IsOptional, IsString, Length, Matches, MaxLength } from 'class-validator';

// ACC-09: only these three fields can be edited here. Anything else in the body
// (role, email, password, isSuspended...) is stripped by the global ValidationPipe (whitelist: true).
export class UpdateProfileDto {
  @ApiPropertyOptional({ example: 'Malak Mohamed' })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsString()
  @IsNotEmpty({ message: 'name cannot be empty' })
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional({
    example: '+201012345678',
    nullable: true,
    description: 'Digits only, optional leading +, 7 to 15 digits. Empty or null removes the phone number',
  })
  // ACC-09: the profile form always sends phone, and sends '' when there is none. An empty
  // phone becomes null, which @IsOptional skips, and the service then removes the stored phone.
  @Transform(({ value }) => (typeof value === 'string' ? value.replace(/[\s-]/g, '') || null : value))
  @IsOptional()
  @Matches(/^\+?[0-9]{7,15}$/, { message: 'phone must be 7 to 15 digits, optionally starting with +' })
  phone?: string | null;

  @ApiPropertyOptional({ example: 'EGP', description: 'A currency code used by one of the seeded countries' })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @IsString()
  @Length(3, 3, { message: 'preferredCurrency must be a 3-letter code, e.g. EGP' })
  preferredCurrency?: string;
}