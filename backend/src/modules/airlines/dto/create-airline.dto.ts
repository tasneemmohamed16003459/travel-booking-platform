import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsEmail, IsOptional, IsString, IsUrl, Length, MaxLength } from 'class-validator';

export class CreateAirlineDto {
  @ApiProperty({ example: 'EgyptAir' })
  @IsString() @Length(2, 100)
  name: string;

  @ApiProperty({ example: 'MS', description: '2 to 3 letter IATA code' })
  @IsString() @Length(2, 3)
  iataCode: string;

  @ApiPropertyOptional() @IsOptional() @IsString() @MaxLength(1000)
  description?: string;

  @ApiPropertyOptional({ example: 'https://example.com/logo.png' })
  @IsOptional() @IsUrl()
  logoUrl?: string;

  @ApiProperty({ example: 'support@egyptair.com' })
  @IsEmail()
  contactEmail: string;

  @ApiPropertyOptional({ example: '+20 2 1234 5678' })
  @IsOptional() @IsString() @MaxLength(30)
  contactPhone?: string;

  @ApiPropertyOptional({ example: 'EG' })
  @IsOptional() @IsString() @MaxLength(60)
  country?: string;
}