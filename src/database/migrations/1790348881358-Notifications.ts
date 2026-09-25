import { MigrationInterface, QueryRunner } from 'typeorm';

export class Notifications1790348881358 implements MigrationInterface {
  name = 'Notifications1790348881358';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "notifications" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "education_id" uuid, "kind" character varying(20) NOT NULL, "key" character varying(200) NOT NULL, "phone_number" character varying(20) NOT NULL, "message" text NOT NULL, "status" character varying(10) NOT NULL DEFAULT 'pending', "error" text, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "sent_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_6a72c3c0f683f6462415e653c3a" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_d51d565cc502858700f2107167" ON "notifications" ("key") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_f34caba1f32499402c69834645" ON "notifications" ("education_id", "created_at") `,
    );
    await queryRunner.query(
      `CREATE TABLE "education_settings" ("education_id" uuid NOT NULL, "notify_absence" boolean NOT NULL DEFAULT false, "notify_debtors" boolean NOT NULL DEFAULT false, "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_40dc5507c4b6895a99e3e72eaaf" PRIMARY KEY ("education_id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "sms_settings" ADD "notifications_enabled" boolean NOT NULL DEFAULT true`,
    );
    await queryRunner.query(
      `ALTER TABLE "sms_settings" ADD "subscription_template" character varying(500)`,
    );
    await queryRunner.query(
      `ALTER TABLE "sms_settings" ADD "debt_template" character varying(500)`,
    );
    await queryRunner.query(
      `ALTER TABLE "sms_settings" ADD "absence_template" character varying(500)`,
    );
    await queryRunner.query(
      `ALTER TABLE "education_settings" ADD CONSTRAINT "FK_40dc5507c4b6895a99e3e72eaaf" FOREIGN KEY ("education_id") REFERENCES "educations"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "education_settings" DROP CONSTRAINT "FK_40dc5507c4b6895a99e3e72eaaf"`,
    );
    await queryRunner.query(`ALTER TABLE "sms_settings" DROP COLUMN "absence_template"`);
    await queryRunner.query(`ALTER TABLE "sms_settings" DROP COLUMN "debt_template"`);
    await queryRunner.query(`ALTER TABLE "sms_settings" DROP COLUMN "subscription_template"`);
    await queryRunner.query(`ALTER TABLE "sms_settings" DROP COLUMN "notifications_enabled"`);
    await queryRunner.query(`DROP TABLE "education_settings"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_f34caba1f32499402c69834645"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_d51d565cc502858700f2107167"`);
    await queryRunner.query(`DROP TABLE "notifications"`);
  }
}
