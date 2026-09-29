import { MigrationInterface, QueryRunner } from 'typeorm';

export class CleanDeletedEducations1790582000000 implements MigrationInterface {
  name = 'CleanDeletedEducations1790582000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DELETE FROM "users"
      WHERE "education_id" IN (SELECT "id" FROM "educations" WHERE "deleted_at" IS NOT NULL);

      DELETE FROM "educations"
      WHERE "deleted_at" IS NOT NULL;

      DELETE FROM "users" WHERE "phone_number" = '+998940080473';
      DELETE FROM "educations" WHERE "phone_number" = '+998940080473';
    `);
  }

  public async down(_queryRunner: QueryRunner): Promise<void> {
    // Ma'lumotlarni tozalash qaytarilmaydi
  }
}
