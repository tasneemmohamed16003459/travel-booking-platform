import { INestApplication, ValidationPipe } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { getConnectionToken } from '@nestjs/mongoose';
import { Test } from '@nestjs/testing';
import cookieParser from 'cookie-parser';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { Connection } from 'mongoose';
import { FlightBookingsService } from '../../src/modules/flight-bookings/flight-bookings.service';
import { FlightStatusService } from '../../src/modules/flights/flight-status.service';
import { HotelHoldExpiryService } from '../../src/modules/hotel-bookings/hotel-hold-expiry.service';
import { User, UserRole } from '../../src/modules/users/schemas/user.schema';

const JWT_SECRET = 'bonus-integration-local-secret';

// The real app (HTTP, guards, validation) on a throwaway in-memory MongoDB.
// Shared by the bonus feature tests. Never connects to the team's database.
export async function startTestApp() {
  const repl = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  // Set before AppModule loads, so a local .env cannot replace them
  process.env.MONGODB_URI = repl.getUri('bonus_test');
  process.env.JWT_SECRET = JWT_SECRET;
  const { AppModule } = require('../../src/app.module') as typeof import('../../src/app.module');
  const module = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app: INestApplication = module.createNestApplication({ rawBody: true });
  app.use(cookieParser());
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  await app.init();
  const db = app.get<Connection>(getConnectionToken());
  await Promise.all(db.modelNames().map((name) => db.model(name).init()));
  // No background timers racing the fixtures
  app.get(FlightBookingsService).onModuleDestroy();
  app.get(FlightStatusService).onModuleDestroy();
  app.get(HotelHoldExpiryService).onModuleDestroy();

  return {
    app,
    db,
    // Creates an account and returns its id and login cookie
    async login(name: string, role: UserRole = UserRole.USER) {
      const user = await db.model<User>(User.name).create({
        name,
        email: `${name.toLowerCase().replace(/\W+/g, '.')}@example.test`,
        password: 'not-a-real-hash',
        role,
      });
      const id = user._id.toString();
      return { id, cookie: `access_token=${new JwtService({ secret: JWT_SECRET }).sign({ sub: id })}` };
    },
    async stop() {
      await app.close();
      await repl.stop();
    },
  };
}

export type TestApp = Awaited<ReturnType<typeof startTestApp>>;
