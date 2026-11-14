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

  app.useGlobalPipes(new ValidationPipe({ whitelist: true, transform: true }));

  configureSwagger(app);

  await app.listen(3000);
}
void bootstrap();
