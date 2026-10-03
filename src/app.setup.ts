import { ValidationPipe } from '@nestjs/common';
import { CorsOptions } from '@nestjs/common/interfaces/external/cors-options.interface';
import { NestExpressApplication } from '@nestjs/platform-express';
import { Request } from 'express';
import { promises as fs } from 'fs';
import { AllExceptionsFilter } from './common/filters/all_exceptions.filter';
import { TimezoneInterceptor } from './common/interceptors/timezone.interceptor';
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
  // dotfiles: 'deny' keeps the .tmp staging directory unreachable; nosniff
  // stops a browser from reading a picture's bytes as anything but a picture.
  app.useStaticAssets(upload_root, {
    prefix: UPLOAD_URL_PREFIX,
    dotfiles: 'deny',
    setHeaders: (res) => res.setHeader('X-Content-Type-Options', 'nosniff'),
  });

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    }),
  );

  app.useGlobalFilters(new AllExceptionsFilter());
  app.useGlobalInterceptors(new TimezoneInterceptor());

  // Behind nginx or a load balancer every request comes from the proxy, and
  // the public lead form would rate-limit all visitors as one. TRUST_PROXY=1
  // makes req.ip the address the proxy saw (X-Forwarded-For).
  const trustProxy = parseTrustProxy(process.env.TRUST_PROXY);
  if (trustProxy !== undefined) app.set('trust proxy', trustProxy);

  // `credentials: true` is invalid together with a wildcard origin — the
  // browser rejects the response — so only enable it for explicit origins.
  const corsOrigin = process.env.CORS_ORIGIN || '*';
  const allowAnyOrigin = corsOrigin.trim() === '*';
  const appCors: CorsOptions = {
    origin: allowAnyOrigin ? true : corsOrigin.split(',').map((o) => o.trim()),
    credentials: !allowAnyOrigin,
  };
  // /api/public is called from educations' own websites, whatever their domain.
  const publicCors: CorsOptions = { origin: '*' };
  app.enableCors((req: Request, callback) =>
    callback(null, req.url.startsWith('/api/public/') ? publicCors : appCors),
  );

  return upload_root;
}

/** `1` (hops), `true`, or anything Express accepts, like `loopback`. */
function parseTrustProxy(value: string | undefined): boolean | number | string | undefined {
  if (!value?.trim()) return undefined;
  if (/^\d+$/.test(value)) return Number(value);
  if (value === 'true' || value === 'false') return value === 'true';

  return value;
}
