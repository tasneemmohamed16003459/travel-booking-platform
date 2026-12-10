import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module';
import { getModelToken } from '@nestjs/mongoose';
import { Model } from 'mongoose';
import { Country } from './modules/reference/schemas/country.schema';
import { City } from './modules/reference/schemas/city.schema';
import { Airport } from './modules/reference/schemas/airport.schema';
import { Attraction } from './modules/reference/schemas/attraction.schema';

async function bootstrap() {
  console.log('Starting Seed Process...');
  const app = await NestFactory.createApplicationContext(AppModule);

  const countryModel = app.get<Model<any>>(getModelToken(Country.name));
  const cityModel = app.get<Model<any>>(getModelToken(City.name));
  const airportModel = app.get<Model<any>>(getModelToken(Airport.name));
  const attractionModel = app.get<Model<any>>(getModelToken(Attraction.name));

  // Clear old data
  await countryModel.deleteMany({});
  await cityModel.deleteMany({});
  await airportModel.deleteMany({});
  await attractionModel.deleteMany({});

  const countries = [
    { code: 'EG', name: 'Egypt', currency: 'EGP' },
    { code: 'AE', name: 'United Arab Emirates', currency: 'AED' },
    { code: 'GB', name: 'United Kingdom', currency: 'GBP' },
    { code: 'US', name: 'United States', currency: 'USD' },
    { code: 'FR', name: 'France', currency: 'EUR' },
    { code: 'DE', name: 'Germany', currency: 'EUR' },
    { code: 'JP', name: 'Japan', currency: 'JPY' },
    { code: 'SA', name: 'Saudi Arabia', currency: 'SAR' },
  ];

  const cities = [
    { city_id: 'cairo', name: 'Cairo', country_code: 'EG' },
    { city_id: 'dubai', name: 'Dubai', country_code: 'AE' },
    { city_id: 'london', name: 'London', country_code: 'GB' },
    { city_id: 'new_york', name: 'New York', country_code: 'US' },
    { city_id: 'paris', name: 'Paris', country_code: 'FR' },
    { city_id: 'tokyo', name: 'Tokyo', country_code: 'JP' },
    { city_id: 'riyadh', name: 'Riyadh', country_code: 'SA' },
    { city_id: 'frankfurt', name: 'Frankfurt', country_code: 'DE' }, // Added Frankfurt
  ];

  const airports = [
    { iata_code: 'CAI', name: 'Cairo International Airport', city_id: 'cairo', country_code: 'EG', timezone: 'Africa/Cairo' },
    { iata_code: 'DXB', name: 'Dubai International Airport', city_id: 'dubai', country_code: 'AE', timezone: 'Asia/Dubai' },
    { iata_code: 'LHR', name: 'Heathrow Airport', city_id: 'london', country_code: 'GB', timezone: 'Europe/London' },
    { iata_code: 'JFK', name: 'John F. Kennedy International Airport', city_id: 'new_york', country_code: 'US', timezone: 'America/New_York' },
    { iata_code: 'CDG', name: 'Charles de Gaulle Airport', city_id: 'paris', country_code: 'FR', timezone: 'Europe/Paris' },
    { iata_code: 'HND', name: 'Haneda Airport', city_id: 'tokyo', country_code: 'JP', timezone: 'Asia/Tokyo' },
    { iata_code: 'RUH', name: 'King Khalid International Airport', city_id: 'riyadh', country_code: 'SA', timezone: 'Asia/Riyadh' },
    { iata_code: 'FRA', name: 'Frankfurt Airport', city_id: 'frankfurt', country_code: 'DE', timezone: 'Europe/Berlin' }, // Added Frankfurt
  ];

  const attractions = [
    { attraction_id: 'att-1', name: 'Giza Pyramids and Sphinx', city_id: 'cairo' },
    { attraction_id: 'att-2', name: 'Burj Khalifa Observation Deck', city_id: 'dubai' },
    { attraction_id: 'att-3', name: 'British Museum', city_id: 'london' },
    { attraction_id: 'att-4', name: 'Central Park', city_id: 'new_york' },
    { attraction_id: 'att-5', name: 'Louvre Museum', city_id: 'paris' },
    { attraction_id: 'att-6', name: 'Senso-ji Temple', city_id: 'tokyo' },
    { attraction_id: 'att-7', name: 'Kingdom Centre Tower (Sky Bridge)', city_id: 'riyadh' },
    { attraction_id: 'att-8', name: 'Römerberg', city_id: 'frankfurt' }, // Added Frankfurt
  ];

  await countryModel.insertMany(countries);
  await cityModel.insertMany(cities);
  await airportModel.insertMany(airports);
  await attractionModel.insertMany(attractions);

  // Seed Default Admin (ACC-18)
  const userModel = app.get<Model<any>>(getModelToken('User')); // Assuming 'User' is your model name
  const bcrypt = require('bcrypt');
  
  const adminExists = await userModel.findOne({ email: 'admin@travel.com' });
  if (!adminExists) {
    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash('Admin123!', salt);
    await new userModel({
      name: 'System Admin',
      email: 'admin@travel.com',
      password: hashedPassword,
      role: 'Admin',
    }).save();
    console.log('✅ Default Admin Seeded (admin@travel.com / Admin123!)');
  }

  console.log('✅ Database Seeded Successfully!');
  await app.close();
  process.exit(0);
}

// A failed seed prints the error and exits with code 1, instead of an unhandled rejection
bootstrap().catch((error: unknown) => {
  console.error('Seed failed:', error);
  process.exit(1);
});