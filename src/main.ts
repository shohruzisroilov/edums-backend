// Must stay first: populates process.env before any module reads it.
import './load-env';

import { Logger, ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { promises as fs } from 'fs';
import { AppModule } from './app.module';
import { BEARER_AUTH_NAME } from './common/constants';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { getJwtSecret, getNodeEnv } from './config/env.config';
import { UPLOAD_URL_PREFIX, getUploadRoot } from './uploads/config/upload.config';

async function bootstrap() {
  const logger = new Logger('Bootstrap');

  // Fail fast on a misconfigured secret. Left until the first login it would
  // let the process boot "healthy" and answer 500s instead, which under a
  // process manager looks like a working deployment.
  getJwtSecret();

  const app = await NestFactory.create<NestExpressApplication>(AppModule, {
    logger:
      process.env.LOG_LEVEL === 'debug'
        ? ['log', 'error', 'warn', 'debug', 'verbose']
        : ['log', 'error', 'warn'],
  });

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

  const config = new DocumentBuilder()
    .setTitle('EDUMS API')
    .setDescription('Education Management System API')
    .setVersion('1.0.0')
    .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, BEARER_AUTH_NAME)
    // Tag order here is the order the groups appear in Swagger UI.
    .addTag('Health', 'Servis va baza holati')
    .addTag('Super Admin', 'Super admin autentifikatsiyasi')
    .addTag('Auth', 'Xodimlar logini (owner / administrator / teacher)')
    .addTag('Tariffs (Super Admin)', 'Tariflarni boshqarish')
    .addTag('Educations (Super Admin)', 'Ta’lim tashkilotlari, obunalar va ularning adminlari')
    .addTag('Education Centers', 'Tashkilot markazlari (filiallar) va ularning xodimlari')
    .addTag('Users (Super Admin)', 'Xodim hisoblarini boshqarish')
    .addTag('Staff', 'Tashkilot ichida xodim hisoblari: royxat, parol tiklash, ochirish')
    .addTag('Courses', 'Kurslar — tashkilot darajasida, barcha filiallar uchun umumiy')
    .addTag('Groups', 'Guruhlar — kurs, dars kunlari, vaqti va oqituvchisi')
    .addTag('Students', 'Oquvchilar — login qilmaydi, guruhga yoziladi')
    .addTag('Statistics (Super Admin)', 'Tizim statistikasi')
    .addTag('Uploads', 'Fayl yuklash va boshqarish')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api-docs', app, document, {
    // The token survives a page reload, which matters when every endpoint
    // behind the first one needs it.
    swaggerOptions: { persistAuthorization: true, tagsSorter: 'alpha', docExpansion: 'none' },
  });

  const port = parseInt(process.env.PORT || '3000', 10);
  const host = process.env.HOST || 'localhost';

  await app.listen(port, host);

  logger.log(`Server running on http://${host}:${port}/api`);
  logger.log(`Environment: ${getNodeEnv()}`);
  logger.log(`Swagger docs: http://${host}:${port}/api-docs`);
  logger.log(`Uploads dir: ${upload_root}`);
}

bootstrap().catch((err) => {
  Logger.error('Failed to start server', err instanceof Error ? err.stack : String(err));
  process.exit(1);
});
