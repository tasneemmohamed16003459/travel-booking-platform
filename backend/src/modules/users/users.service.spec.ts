import { getModelToken } from '@nestjs/mongoose';
import { Test, TestingModule } from '@nestjs/testing';
import { Post } from '../blog/schemas/post.schema';
import { BookingDirectory } from '../booking-directory/booking-directory';
import { Itinerary } from '../itineraries/schemas/itinerary.schema';
import { Country } from '../reference/schemas/country.schema';
import { User } from './schemas/user.schema';
import { UsersService } from './users.service';

describe('UsersService', () => {
  let service: UsersService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      // The service's dependencies, mocked: this only checks that it can be created
      providers: [
        UsersService,
        ...[User, Country, Post, Itinerary].map((schema) => ({ provide: getModelToken(schema.name), useValue: {} })),
        { provide: BookingDirectory, useValue: {} },
      ],
    }).compile();

    service = module.get<UsersService>(UsersService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
