import { MigrationInterface, QueryRunner } from 'typeorm';

export class DevSmsSupport1790580000000 implements MigrationInterface {
  name = 'DevSmsSupport1790580000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "sms_settings"
      ADD COLUMN IF NOT EXISTS "devsms_token_encrypted" text,
      ADD COLUMN IF NOT EXISTS "devsms_from" character varying(20) NOT NULL DEFAULT '4546';
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "sms_settings"
      DROP COLUMN IF EXISTS "devsms_token_encrypted",
      DROP COLUMN IF EXISTS "devsms_from";
    `);
  }
}
