import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { UploadsModule } from '../../common/uploads/uploads.module';
import { CabinInventory, CabinInventorySchema } from '../flights/schemas/cabin-inventory.schema';
import { Flight, FlightSchema } from '../flights/schemas/flight.schema';
import { ReferenceModule } from '../reference/reference.module';
import { User, UserSchema } from '../users/schemas/user.schema';
import { ExchangeRatesService } from './exchange-rates.service';
import { ItinerariesController } from './itineraries.controller';
import { ItinerariesService } from './itineraries.service';
import {
  ActivitiesController,
  BudgetsController,
  TransportCostsController,
} from './itinerary-items.controller';
import { ItineraryBudgetService } from './itinerary-budget.service';
import { ItineraryItemsService } from './itinerary-items.service';
import { ItineraryTravelService } from './itinerary-travel.service';
import { PublicItinerariesController } from './public-itineraries.controller';
import { ReferenceDataService } from './reference-data.service';
import { ExchangeRate, ExchangeRateSchema } from './schemas/exchange-rate.schema';
import { Itinerary, ItinerarySchema } from './schemas/itinerary.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Itinerary.name, schema: ItinerarySchema },
      { name: ExchangeRate.name, schema: ExchangeRateSchema }, // ITN-18 cache
      // Read-only use for ITN-26 until the flights module exports a search service
      { name: Flight.name, schema: FlightSchema },
      { name: CabinInventory.name, schema: CabinInventorySchema },
      // Author names (ITN-21) + preferred currency (ITN-18). Registered directly instead of
      // importing UsersModule: UsersModule -> BlogModule -> ItinerariesModule would be a cycle.
      { name: User.name, schema: UserSchema },
    ]),
    ReferenceModule, // countries, cities, airports (GEN-12)
    UploadsModule, // GEN-08 shared image upload (activity images, ITN-12)
  ],
  // PublicItinerariesController MUST stay first: it owns /public/...
  controllers: [
    PublicItinerariesController,
    ItinerariesController,
    ActivitiesController,
    BudgetsController,
    TransportCostsController,
  ],
  providers: [
    ItinerariesService,
    ItineraryItemsService,
    ItineraryBudgetService,
    ItineraryTravelService,
    ExchangeRatesService,
    ReferenceDataService,
  ],
  exports: [MongooseModule, ItinerariesService], // e.g. the blog's author page (BLG-12)
})
export class ItinerariesModule {}