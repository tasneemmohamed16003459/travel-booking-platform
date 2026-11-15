import type { INestApplication } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';

// Shared by the running server and HTTP integration tests.
export function configureSwagger(app: INestApplication) {
  const config = new DocumentBuilder()
    .setTitle('Travel Booking Platform API')
    .setDescription('Milestone 1 Backend API')
    .setVersion('1.0')
    .addCookieAuth(
      'access_token',
      { type: 'apiKey', in: 'cookie' },
      'access_token',
    )
    .build();
  const document = SwaggerModule.createDocument(app, config);
  // ParseObjectIdPipe parameters accept ordinary strings, not JSON objects.
  if (document.components?.schemas?.ObjectId) {
    document.components.schemas.ObjectId = {
      type: 'string',
      example: '665f1c2a9b1e8a0012345678',
    };
  }
  SwaggerModule.setup('api', app, document);
  return document;
}
