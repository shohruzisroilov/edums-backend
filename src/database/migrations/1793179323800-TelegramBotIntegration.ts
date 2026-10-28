import { MigrationInterface, QueryRunner } from 'typeorm';

export class TelegramBotIntegration1793179323800 implements MigrationInterface {
  name = 'TelegramBotIntegration1793179323800';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "sms_settings"
      ADD COLUMN IF NOT EXISTS "telegram_bot_token_encrypted" text,
      ADD COLUMN IF NOT EXISTS "telegram_bot_username" character varying(100),
      ADD COLUMN IF NOT EXISTS "telegram_enabled" boolean NOT NULL DEFAULT false,
      ADD COLUMN IF NOT EXISTS "notification_channel" character varying(20) NOT NULL DEFAULT 'telegram_first';
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "telegram_users" (
        "id" uuid NOT NULL DEFAULT gen_random_uuid(),
        "phone_number" character varying(20) NOT NULL,
        "chat_id" character varying(50) NOT NULL,
        "first_name" character varying(100),
        "last_name" character varying(100),
        "username" character varying(100),
        "is_active" boolean NOT NULL DEFAULT true,
        "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_telegram_users_id" PRIMARY KEY ("id")
      );
    `);

    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "IDX_404a29a3e571b6b9008c3f4e8e" ON "telegram_users" ("phone_number");
    `);

    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_33654510b0caa15dba4ccb8284" ON "telegram_users" ("chat_id");
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "public"."IDX_33654510b0caa15dba4ccb8284";`);
    await queryRunner.query(`DROP INDEX IF EXISTS "public"."IDX_404a29a3e571b6b9008c3f4e8e";`);
    await queryRunner.query(`DROP TABLE IF EXISTS "telegram_users";`);
    await queryRunner.query(`
      ALTER TABLE "sms_settings"
      DROP COLUMN IF EXISTS "telegram_bot_token_encrypted",
      DROP COLUMN IF EXISTS "telegram_bot_username",
      DROP COLUMN IF EXISTS "telegram_enabled",
      DROP COLUMN IF EXISTS "notification_channel";
    `);
  }
}
