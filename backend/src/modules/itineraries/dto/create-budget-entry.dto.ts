import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsEnum,
  IsISO4217CurrencyCode,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { BudgetCategory } from '../itinerary.constants';

// ITN-14: body of POST /api/itineraries/:id/days/:dayId/budgets
// The day comes from the URL (:dayId), so it's not in the body.
export class CreateBudgetEntryDto {
  @ApiProperty({ enum: BudgetCategory, example: BudgetCategory.FOOD })
  @IsEnum(BudgetCategory)
  category: BudgetCategory;

  @ApiProperty({ example: 45.5, minimum: 0 })
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0) // ITN-14: non-negative
  amount: number;

  @ApiProperty({ example: 'EUR' })
  @IsISO4217CurrencyCode() // format check; "is it a SUPPORTED currency?" is checked in the service (Phase 2)
  currency: string;

  @ApiPropertyOptional({ example: 'Dinner near the Eiffel Tower' })
  @IsOptional()
  @IsString()
  @MaxLength(200)
  note?: string;
}
