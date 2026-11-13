import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { SwaggerModule, DocumentBuilder } from '@nestjs/swagger';
import { AppModule } from './app.module';
import cookieParser from 'cookie-parser';
import { join } from 'path';
import * as express from 'express';

async function bootstrap() {
  const app = await NestFactory.create(AppModule, { rawBody: true });

  app.use(cookieParser());

  app.use(
  '/uploads',
  express.static(join(process.cwd(), 'uploads')),
);
  
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, transform: true }),
  );

  const config = new DocumentBuilder()
    .setTitle('Travel Booking Platform API')
    .setDescription('Milestone 1 Backend API')
    .setVersion('1.0')
    .build();
  const document = SwaggerModule.createDocument(app, config);
       // Route ids use ParseObjectIdPipe, so Swagger documents them as an "ObjectId" object and
     // Swagger UI then refuses plain ids ("must be valid JSON"). Describe them as strings instead.
     if (document.components?.schemas?.ObjectId) {
       document.components.schemas.ObjectId = { type: 'string', example: '665f1c2a9b1e8a0012345678' };
     }
  SwaggerModule.setup('api', app, document);

  await app.listen(3000);
}
bootstrap();