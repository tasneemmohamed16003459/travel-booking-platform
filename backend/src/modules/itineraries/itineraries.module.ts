import { Module } from '@nestjs/common';
import { MongooseModule } from '@nestjs/mongoose';
import { Itinerary, ItinerarySchema } from './schemas/itinerary.schema';

@Module({
  imports: [
    // Registers the "Itinerary" model so services can @InjectModel(Itinerary.name) in Phase 2.
    // Days/activities/budgets/transport costs are embedded, so they need NO separate registration.
    MongooseModule.forFeature([{ name: Itinerary.name, schema: ItinerarySchema }]),
  ],
  exports: [MongooseModule], // lets other modules (e.g. Blog's author page, BLG-12) use the model later
})
export class ItinerariesModule {}
