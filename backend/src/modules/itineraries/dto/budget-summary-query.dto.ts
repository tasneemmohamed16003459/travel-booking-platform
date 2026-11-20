import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsISO4217CurrencyCode, IsOptional } from 'class-validator';

// ITN-14 / ITN-18: query of GET /api/itineraries/:id/budget-summary
export class BudgetSummaryQueryDto {
  @ApiPropertyOptional({
    example: 'EGP',
    description: "Display currency. Defaults to the user's preferred currency, then the platform currency.",
  })
  @IsOptional()
  @IsISO4217CurrencyCode()
  currency?: string;
}
