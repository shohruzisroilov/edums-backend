import { MigrationInterface, QueryRunner } from 'typeorm';

export class PlatformSettings1790344806858 implements MigrationInterface {
  name = 'PlatformSettings1790344806858';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "platform_settings" ("id" integer NOT NULL, "trial_days" integer NOT NULL DEFAULT '30', "payment_instructions" text NOT NULL DEFAULT '', "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_2934aeb70ec285196dcab4a2e96" PRIMARY KEY ("id"))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "platform_settings"`);
  }
}
