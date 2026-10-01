// Must stay first: populates process.env before any module reads it.
import './load-env';

import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { NestExpressApplication } from '@nestjs/platform-express';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { configureApp } from './app.setup';
import { BEARER_AUTH_NAME } from './common/constants';
import { getJwtSecret, getNodeEnv } from './config/env.config';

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

  const upload_root = await configureApp(app);

  const config = new DocumentBuilder()
    .setTitle('EDUMS API')
    .setDescription('Education Management System API')
    .setVersion('1.0.0')
    .addBearerAuth({ type: 'http', scheme: 'bearer', bearerFormat: 'JWT' }, BEARER_AUTH_NAME)
    // Tag order here is the order the groups appear in Swagger UI.
    .addTag('Health', 'Servis va baza holati')
    .addTag('Super Admin', 'Super admin autentifikatsiyasi')
    .addTag('Educations (Super Admin)', 'Oquv markazlar va ularning ownerlari')
    .addTag('Auth', 'Royxatdan otish, login va profil')
    .addTag('Permissions', 'Ruxsatlar katalogi')
    .addTag('Roles', 'Markaz rollari — dinamik, ruxsatlar toplami')
    .addTag('Users', 'Markaz foydalanuvchilari va ularning rollari')
    .addTag('Uploads', 'Fayl yuklash va boshqarish')
    .addTag('Tariffs', 'Pulli tariflar — ochiq royxat va super admin boshqaruvi')
    .addTag('Billing', 'Markaz obunasi va tarif tanlash (tolov sorovlari)')
    .addTag('Payment requests (Super Admin)', 'Tolovlarni tasdiqlash yoki rad etish')
    .addTag('SMS settings', 'Eskiz ulanishi (super admin)')
    .addTag('Platform settings', 'Sinov muddati va tolov korsatmasi (super admin)')
    .addTag('Branches', 'Markaz filiallari')
    .addTag('Rooms', 'Filial xonalari')
    .addTag('Courses', 'Kurslar')
    .addTag('Groups', 'Guruhlar va dars jadvali')
    .addTag('Students', 'Oquvchilar')
    .addTag('Enrollments', 'Oquvchilarning guruhlardagi davrlari')
    .addTag('Leads', 'Lidlar — potensial oquvchilar voronkasi')
    .addTag('Lead form', 'Markaz saytidagi forma — kalitni boshqarish')
    .addTag('Public lead form', 'Saytdan lid qabul qilish — login talab qilinmaydi')
    .addTag('Student payments', 'Oquvchi tolovlari, balans va qarzdorlar')
    .addTag('Attendance', 'Davomat')
    .addTag('Audit log', 'Harakatlar tarixi')
    .addTag('Education settings', 'Markaz sozlamalari — ota-onalarga SMS')
    .addTag('Reports', 'Dashboard va platforma korsatkichlari')
    .addTag('Expenses', 'Xarajatlar')
    .addTag('Salaries', 'Oylik stavkalari, varaqa va tolovlar')
    .build();

  const document = SwaggerModule.createDocument(app, config);
  SwaggerModule.setup('api-docs', app, document, {
    // The token survives a page reload, which matters when every endpoint
    // behind the first one needs it.
    swaggerOptions: { persistAuthorization: true, tagsSorter: 'alpha', docExpansion: 'none' },
  });

  const port = parseInt(process.env.PORT || '4000', 10);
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
