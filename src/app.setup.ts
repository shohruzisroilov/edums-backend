import { ValidationPipe } from '@nestjs/common';
import { NestExpressApplication } from '@nestjs/platform-express';
import { promises as fs } from 'fs';
import { AllExceptionsFilter } from './common/filters/all_exceptions.filter';
import { UPLOAD_URL_PREFIX, getUploadRoot } from './uploads/config/upload.config';

/**
 * Everything that shapes how requests are handled, shared by main.ts and the
 * e2e tests: a test app configured any other way would be testing a
 * different API from the one that ships.
 *
 * Returns the uploads directory, for the startup log.
 */
export async function configureApp(app: NestExpressApplication): Promise<string> {
  app.setGlobalPrefix('api');

  // Uploaded files are served from outside the API prefix, so a stored path of
  // /ab/cd/file.png is reachable at /uploads/ab/cd/file.png.
  const upload_root = getUploadRoot();
  await fs.mkdir(upload_root, { recursive: true });
  // dotfiles: 'deny' keeps the .tmp staging directory unreachable.
  app.useStaticAssets(upload_root, { prefix: UPLOAD_URL_PREFIX, dotfiles: 'deny' });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  app.useGlobalFilters(new AllExceptionsFilter());

  // `credentials: true` is invalid together with a wildcard origin — the
  // browser rejects the response — so only enable it for explicit origins.
  const corsOrigin = process.env.CORS_ORIGIN || '*';
  const allowAnyOrigin = corsOrigin.trim() === '*';
  app.enableCors({
    origin: allowAnyOrigin ? true : corsOrigin.split(',').map((o) => o.trim()),
    credentials: !allowAnyOrigin,
  });

  return upload_root;
}
