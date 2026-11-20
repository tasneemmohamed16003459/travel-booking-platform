import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { configureSwagger } from './swagger';
import { AppModule } from './app.module';
import cookieParser from 'cookie-parser';
import { join } from 'path';
import * as express from 'express';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { rawBody: true });

  app.use(cookieParser());

  app.use('/uploads', express.static(join(process.cwd(), 'uploads')));

  // GEN-13: Global validation ensures all incoming requests are validated
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,            // Strips out unknown properties
      forbidNonWhitelisted: true, // Throws an error if unknown properties are sent
      transform: true,            // Transforms payloads to DTO class types
    }),
  );

  app.enableCors({
  origin: process.env.FRONTEND_ORIGIN ?? 'http://localhost:3001',
  credentials: true, // needed for httpOnly cookies in M2
  });

  configureSwagger(app);

  await app.listen(3000);
}
void bootstrap();
