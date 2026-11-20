import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AirlinesModule } from '../airlines/airlines.module';
import { ReferenceModule } from '../reference/reference.module';
import { FlightBookingsModule } from '../flight-bookings/flight-bookings.module';
import { FlightSearchService } from './flight-search.service';
import { AirportsController } from './airports.controller';
import { AirportsService } from './airports.service';
import { FlightStatusService } from './flight-status.service';
import { FlightsController } from './flights.controller';
import { FlightsService } from './flights.service';
import { CabinInventory, CabinInventorySchema } from './schemas/cabin-inventory.schema';
import { FlightBooking, FlightBookingSchema } from './schemas/flight-booking.schema';
import { Flight, FlightSchema } from './schemas/flight.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Flight.name, schema: FlightSchema },
      { name: CabinInventory.name, schema: CabinInventorySchema },
      { name: FlightBooking.name, schema: FlightBookingSchema },
    ]),
    AirlinesModule,
    ReferenceModule,
    FlightBookingsModule,
  ],
  controllers: [AirportsController, FlightsController],
  providers: [AirportsService, FlightsService, FlightSearchService, FlightStatusService],
  exports: [MongooseModule, FlightSearchService],
})
export class FlightsModule {}
