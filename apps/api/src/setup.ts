import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ApiErrorFilter } from './common/error.filter';

export function configureApp(app: INestApplication) {
  // transform: query strings arrive as text; this turns ?limit=20 into the number the DTO says
  app.useGlobalPipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }));
  app.useGlobalFilters(new ApiErrorFilter());
  app.enableCors({ origin: process.env.WEB_ORIGIN ?? 'http://localhost:3000' });
}
