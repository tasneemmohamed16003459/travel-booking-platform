import { applyDecorators } from '@nestjs/common';
import { IsISO8601, Matches } from 'class-validator';

// Calendar dates only (YYYY-MM-DD), so a stay never shifts with the caller's timezone
export function IsDateOnly() {
  return applyDecorators(
    Matches(/^\d{4}-\d{2}-\d{2}$/, { message: '$property must be in YYYY-MM-DD format' }),
    IsISO8601({ strict: true }),
  );
}
