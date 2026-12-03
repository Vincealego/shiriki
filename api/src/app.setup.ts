import { INestApplication, ValidationPipe } from '@nestjs/common';

/**
 * Shared bootstrap config, used by main.ts AND the e2e tests,
 * so tests exercise exactly the same pipes/CORS as production.
 */
export function configureApp(app: INestApplication) {
  const origins = (process.env.CORS_ORIGIN ?? 'http://localhost:5173')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  app.enableCors({ origin: origins, credentials: true });
  app.useGlobalPipes(
    new ValidationPipe({ whitelist: true, forbidNonWhitelisted: true, transform: true }),
  );
}
