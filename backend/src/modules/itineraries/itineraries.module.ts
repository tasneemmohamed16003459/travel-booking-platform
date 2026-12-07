import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { UploadsModule } from '../../common/uploads/uploads.module';
import { FlightBooking, FlightBookingSchema } from '../flights/schemas/flight-booking.schema';
import { HotelBooking, HotelBookingSchema } from '../hotel/schemas/hotel-booking.schema';
import { Hotel, HotelSchema } from '../hotel/schemas/hotel.schema';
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
import { ItineraryBookingsService } from './itinerary-bookings.service';
import { ItineraryBudgetService } from './itinerary-budget.service';
import { ItineraryItemsService } from './itinerary-items.service';
import { ItineraryPdfService } from './itinerary-pdf.service';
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
      // Author names (ITN-21) + preferred currency (ITN-18). Registered directly instead of
      // importing UsersModule: UsersModule -> BlogModule -> ItinerariesModule would be a cycle.
      { name: User.name, schema: UserSchema },
      // ITN-27: read-only, to show the owner's booked flights and hotels
      { name: FlightBooking.name, schema: FlightBookingSchema },
      { name: HotelBooking.name, schema: HotelBookingSchema },
      { name: Hotel.name, schema: HotelSchema },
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
    ItineraryBookingsService,
    ItineraryPdfService,
    ExchangeRatesService,
    ReferenceDataService,
  ],
  exports: [MongooseModule, ItinerariesService], // e.g. the blog's author page (BLG-12)
})
export class ItinerariesModule {}
