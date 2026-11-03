import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { AirlinesModule } from '../airlines/airlines.module';
import { ReferenceModule } from '../reference/reference.module';
import { AirportsController } from './airports.controller';
import { AirportsService } from './airports.service';
import { CabinInventory, CabinInventorySchema } from './schemas/cabin-inventory.schema';
import { Flight, FlightSchema } from './schemas/flight.schema';

@Module({
  imports: [
    MongooseModule.forFeature([
      { name: Flight.name, schema: FlightSchema },
      { name: CabinInventory.name, schema: CabinInventorySchema },
    ]),
    AirlinesModule,
    ReferenceModule,
  ],
  controllers: [AirportsController],
  providers: [AirportsService],
  exports: [MongooseModule],
})
export class FlightsModule {}