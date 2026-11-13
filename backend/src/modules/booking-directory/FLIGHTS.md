# Adding flight bookings to the booking directory (Valen)

ACC-12 (account deactivation) and ACC-17 (admin booking list) read bookings through this module.
Hotel reservations are already registered (`hotel-booking.source.ts`). Flight bookings appear
automatically once you register them:

1. Import `BookingDirectoryModule` into your flight bookings module.
2. Add a provider that implements `BookingSource` from `booking-directory.ts` and registers itself:

   ```ts
   @Injectable()
   export class FlightBookingSource implements BookingSource, OnModuleInit {
     constructor(
       @InjectModel(FlightBooking.name) private model: Model<FlightBookingDocument>,
       private readonly directory: BookingDirectory,
     ) {}

     onModuleInit() {
       this.directory.register(BookingType.FLIGHT, this);
     }

     // newest first; filter.from/to apply to the departure time
     async list(filter, skip, limit) { /* return { items, total } in the DirectoryBooking shape */ }

     // Confirmed bookings whose (last) flight has not departed yet
     countUpcomingConfirmed(userId) { /* return a count */ }
   }
   ```

3. Use the GEN-11 status names (`Pending Payment`, `Confirmed`, `Completed`, `Cancelled`, `Expired`)
   so the admin status filter works for both types.

`hotel-booking.source.ts` is a complete example.