import { ApiProperty } from '@nestjs/swagger';
import { IsString, Matches, MinLength } from 'class-validator';

// ACC-07a: the temporary password follows the ACC-01 rules
export class ResetPasswordDto {
  @ApiProperty({ example: 'TempPass2', description: 'Temporary password; the user must change it at next login' })
  @IsString()
  @MinLength(8)
  @Matches(/^(?=.*[A-Za-z])(?=.*\d).+$/, {
    message: 'temporaryPassword must contain at least one letter and one digit',
  })
  temporaryPassword: string;
}