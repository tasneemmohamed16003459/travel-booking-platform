import mongoose from 'mongoose';
import * as dotenv from 'dotenv';
import * as path from 'path';
dotenv.config({ path: path.resolve(process.cwd(), '.env') });

import { UserSchema, UserRole } from './modules/users/schemas/user.schema';
import { AirlineSchema } from './modules/airlines/schemas/airline.schema';
import { FlightSchema, FlightStatus } from './modules/flights/schemas/flight.schema';
import { CabinInventorySchema } from './modules/flights/schemas/cabin-inventory.schema';
import { HotelSchema } from './modules/hotel/schemas/hotel.schema';
import { RoomSchema } from './modules/hotel/schemas/room.schema';
import { FlightBookingSchema, FlightBookingStatus } from './modules/flights/schemas/flight-booking.schema';
import { HotelBookingSchema } from './modules/hotel/schemas/hotel-booking.schema';
import { PostSchema, PostStatus } from './modules/blog/schemas/post.schema';
import * as bcrypt from 'bcrypt';

const EVAL_DATE_STR = process.env.D || new Date().toISOString().split('T')[0];
const D = new Date(EVAL_DATE_STR);
const addDays = (date: Date, days: number) => {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
};

async function run() {
  console.log(`🌱 Starting Evaluation Seed for D=${EVAL_DATE_STR}...`);
  await mongoose.connect(process.env.MONGODB_URI as string);
  console.log('✅ Connected to MongoDB.');

  const UserModel = mongoose.models.User || mongoose.model('User', UserSchema);
  const AirlineModel = mongoose.models.Airline || mongoose.model('Airline', AirlineSchema);
  const FlightModel = mongoose.models.Flight || mongoose.model('Flight', FlightSchema);
  const CabinInventoryModel = mongoose.models.CabinInventory || mongoose.model('CabinInventory', CabinInventorySchema);
  const HotelModel = mongoose.models.Hotel || mongoose.model('Hotel', HotelSchema);
  const RoomModel = mongoose.models.Room || mongoose.model('Room', RoomSchema);
  const FlightBookingModel = mongoose.models.FlightBooking || mongoose.model('FlightBooking', FlightBookingSchema);
  const HotelBookingModel = mongoose.models.HotelBooking || mongoose.model('HotelBooking', HotelBookingSchema);
  const PostModel = mongoose.models.Post || mongoose.model('Post', PostSchema);

  await Promise.all([
    UserModel.deleteMany({ email: /@eval\.com$/ }),
    AirlineModel.deleteMany({ iataCode: /^EA/ }),
    HotelModel.deleteMany({ name: /^Eval/ }),
    FlightBookingModel.deleteMany({}),
    HotelBookingModel.deleteMany({}),
    PostModel.deleteMany({}),
  ]);
  console.log('🧹 Cleaned old eval data.');
  
  const passwordHash = await bcrypt.hash('Password123!', 10);

  // 1. ACCOUNTS
  await UserModel.create({ name: 'Eval Admin', email: 'admin@eval.com', password: passwordHash, role: UserRole.ADMIN });
  
  const createUser = async (name: string, email: string, role = UserRole.USER, isSuspended = false) => {
    return await UserModel.create({ name, email, password: passwordHash, role, isSuspended });
  };

  const U1 = await createUser('Traveler Main', 'u1@eval.com');
  const U2 = await createUser('Traveler Second', 'u2@eval.com');
  await createUser('Suspended User', 'u3@eval.com', UserRole.USER, true);
  await createUser('Locked User', 'u4@eval.com'); 
  await createUser('Suspension Target', 'u6@eval.com');

  // 2. PROVIDERS
  const AL1 = await AirlineModel.create({ 
    name: 'Eval Air 1', 
    code: 'EA1',
    iataCode: 'EA1',
    contactEmail: 'contact@evalair.com',
    status: 'active', 
    cancellationPolicy: { tiers: [{ daysBeforeDeparture: 7, refundPercent: 100 }, { daysBeforeDeparture: 3, refundPercent: 50 }], nonRefundable: false },
    baggagePolicy: { extraBagFee: 200, maxExtraBags: 2, carryOnPieces: 1, carryOnMaxKg: 7, freeCheckedPieces: 1, freeCheckedMaxKg: 23, overweightFeePerKg: 10 } 
  });
  
  const M1 = await createUser('Mod Airline', 'm1@eval.com', UserRole.AIRLINE_MODERATOR);
  M1.providerType = 'Airline';
  M1.providerId = AL1._id; await M1.save();
  AL1.moderatorId = M1._id; await AL1.save();

  const hotelCancellationPolicy = [{ daysBeforeCheckIn: 7, refundPercentage: 100 }];
  const H1 = await HotelModel.create({ 
    name: 'Eval Hotel Main', 
    cityId: 'cairo', 
    countryCode: 'EG', 
    starClass: 4, 
    address: '123 Eval Street, Cairo', 
    description: 'A lovely hotel for the evaluation.', 
    amenities: ['wifi', 'pool'], 
    photos: ['/uploads/test.jpg'], 
    checkInTime: '14:00', 
    checkOutTime: '12:00', 
    cancellationPolicy: hotelCancellationPolicy 
  });
  
  const M3 = await createUser('Mod Hotel', 'm3@eval.com', UserRole.HOTEL_MODERATOR);
  M3.providerType = 'Hotel';
  M3.providerId = H1._id; await M3.save();
  H1.moderatorId = M3._id; await H1.save();

  // 3. FLIGHTS & CABINS
  const createFlight = async (origin: string, dest: string, daysOffset: number) => {
    return await FlightModel.create({
      airline: AL1._id, 
      flightNumber: `EV${Math.floor(Math.random() * 1000)}`,
      origin: origin, 
      destination: dest, 
      departureTime: addDays(D, daysOffset), 
      arrivalTime: addDays(D, daysOffset + 2),
      status: FlightStatus.SCHEDULED,
      basePrice: 1000,
      currency: 'EGP', 
    });
  };

  const F4 = await createFlight('CAI', 'RUH', 5);

  const cabin = await CabinInventoryModel.create({ 
    flight: F4._id, 
    cabinClass: 'economy', 
    totalSeats: 100,
    availableSeats: 100, 
    adultPrice: 1000, 
    infantPrice: 100, 
    freeCheckedPieces: 1, 
    freeCheckedMaxKg: 23 
  });

  // 4. ROOMS
  const createRoom = async (num: string, price: number) => {
    return await RoomModel.create({ 
      hotelId: H1._id, 
      roomNumber: num, 
      type: 'Double', 
      beds: 2, 
      maxOccupancy: 2, 
      pricePerNight: price, 
      isActive: true,
      currency: 'EGP'
    });
  };
  const R7 = await createRoom('107', 2000);

  // 5. BOOKINGS
  const fakePaymentId = new mongoose.Types.ObjectId(); 
  const hotelBookingRef = 'HB-' + Math.random().toString(36).substring(7).toUpperCase();

  // Flight Booking
  await FlightBookingModel.create({
    user: U1._id, 
    flight: F4._id, 
    status: FlightBookingStatus.CONFIRMED, 
    bookingReference: 'FB-' + Math.random().toString(36).substring(7).toUpperCase(),
    paymentId: fakePaymentId,
    totalPrice: 1000, 
    currency: 'EGP', 
    seats: 1,
    cabinClass: 'economy',
    departureTime: F4.departureTime,
    arrivalTime: F4.arrivalTime,
    passengers: [{ name: 'Test Pax', type: 'adult', dateOfBirth: addDays(D, -10000), passportNumber: 'A123', extraBags: 0, extraBagWeights: [] }],
    segments: [{ 
      flight: F4._id, 
      airline: AL1._id, 
      cabin: cabin._id, 
      cabinClass: 'economy', 
      departureTime: F4.departureTime, 
      arrivalTime: F4.arrivalTime,
      airlineName: AL1.name,
      flightNumber: F4.flightNumber,
      origin: { iataCode: 'CAI', name: 'Cairo', timezone: 'Africa/Cairo' },
      destination: { iataCode: 'RUH', name: 'Riyadh', timezone: 'Asia/Riyadh' },
      adultPrice: 1000,
      infantPrice: 100,
      fareTotal: 1000,
      baggageTotal: 0,
      totalPrice: 1000,
      baggagePolicy: AL1.baggagePolicy,
      cancellationPolicy: AL1.cancellationPolicy
    }]
  });

  // Hotel Booking 
  await HotelBookingModel.create({
    userId: U1._id, 
    reference: hotelBookingRef, 
    user: U1._id, 
    hotelId: H1._id, 
    rooms: [{ roomId: R7._id, adults: 1, childrenAges: [], pricePerNight: R7.pricePerNight }],
    checkIn: addDays(D, -10), 
    checkOut: addDays(D, -8), 
    status: 'Completed', 
    bookingReference: hotelBookingRef,
    paymentId: fakePaymentId, 
    totalPrice: 4000, 
    currency: 'EGP', 
    guests: 1, 
    nights: 2,
    policySnapshot: { 
      checkInTime: H1.checkInTime,
      checkOutTime: H1.checkOutTime,
      cancellationPolicy: hotelCancellationPolicy
    }
  });

  // 6. BLOG
  await PostModel.create({ author: U1._id, title: 'Eval Draft', body: 'Draft', status: PostStatus.DRAFT });
  await PostModel.create({ author: U1._id, title: 'Nile Trip', body: 'Amazing', status: PostStatus.PUBLISHED, tags: ['egypt', 'nile'] });

  console.log('\n✅ SEEDING COMPLETE!');
  console.log('Admin: admin@eval.com | Password: Password123!');
  process.exit(0);
}

run().catch(err => { console.error(err); process.exit(1); });