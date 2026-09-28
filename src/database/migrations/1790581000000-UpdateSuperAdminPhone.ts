import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateSuperAdminPhone1790581000000 implements MigrationInterface {
  name = 'UpdateSuperAdminPhone1790581000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DELETE FROM "super_admins"
      WHERE "phone_number" = '+998940080473'
        AND EXISTS (SELECT 1 FROM "super_admins" WHERE "phone_number" = '+998901234567');

      UPDATE "super_admins"
      SET "phone_number" = '+998901234567'
      WHERE "phone_number" = '+998940080473';
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "super_admins"
      SET "phone_number" = '+998940080473'
      WHERE "phone_number" = '+998901234567';
    `);
  }
}
