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

  @ApiPropertyOptional({ example: '+201012345678', description: 'Digits only, optional leading +, 7 to 15 digits' })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.replace(/[\s-]/g, '') : value))
  @Matches(/^\+?[0-9]{7,15}$/, { message: 'phone must be 7 to 15 digits, optionally starting with +' })
  phone?: string;

  @ApiPropertyOptional({ example: 'EGP', description: 'A currency code used by one of the seeded countries' })
  @IsOptional()
  @Transform(({ value }) => (typeof value === 'string' ? value.trim().toUpperCase() : value))
  @IsString()
  @Length(3, 3, { message: 'preferredCurrency must be a 3-letter code, e.g. EGP' })
  preferredCurrency?: string;
}