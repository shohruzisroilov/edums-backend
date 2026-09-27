import { MigrationInterface, QueryRunner } from 'typeorm';

export class Billing1790246767918 implements MigrationInterface {
  name = 'Billing1790246767918';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "tariffs" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying(100) NOT NULL, "description" text, "price" numeric(12,2) NOT NULL, "duration_days" integer NOT NULL, "max_users" integer, "is_active" boolean NOT NULL DEFAULT true, "sort_order" integer NOT NULL DEFAULT '0', "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_be1c9fe7d70795c7cd9162a504a" UNIQUE ("name"), CONSTRAINT "PK_7f32baf8d8b4bb0cf4d7ac97741" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."subscriptions_kind_enum" AS ENUM('trial', 'paid')`,
    );
    await queryRunner.query(
      `CREATE TABLE "subscriptions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "education_id" uuid NOT NULL, "kind" "public"."subscriptions_kind_enum" NOT NULL, "tariff_id" uuid, "tariff_name" character varying(100), "price" numeric(12,2) NOT NULL DEFAULT '0', "max_users" integer, "starts_at" TIMESTAMP WITH TIME ZONE NOT NULL, "ends_at" TIMESTAMP WITH TIME ZONE NOT NULL, "created_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_a87248d73155605cf782be9ee5e" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_5d67db48d66476dce406d6e436" ON "subscriptions" ("education_id", "ends_at") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."payment_requests_status_enum" AS ENUM('pending', 'approved', 'rejected', 'cancelled')`,
    );
    await queryRunner.query(
      `CREATE TABLE "payment_requests" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "education_id" uuid NOT NULL, "tariff_id" uuid, "tariff_name" character varying(100) NOT NULL, "price" numeric(12,2) NOT NULL, "duration_days" integer NOT NULL, "max_users" integer, "status" "public"."payment_requests_status_enum" NOT NULL DEFAULT 'pending', "requested_by_id" uuid, "note" text, "reviewed_at" TIMESTAMP WITH TIME ZONE, "created_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_9299e570c6d9babbe54752e16ec" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_e4c72402fad0387c7cfdaf20a8" ON "payment_requests" ("education_id", "status") `,
    );
    await queryRunner.query(
      `CREATE TABLE "sms_codes" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "phone_number" character varying(20) NOT NULL, "code_hash" character varying(64) NOT NULL, "attempts" integer NOT NULL DEFAULT '0', "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, "consumed_at" TIMESTAMP WITH TIME ZONE, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_0c00b68561d1f383939febd8648" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_26428f6e085e6a52625194ed3c" ON "sms_codes" ("phone_number", "created_at") `,
    );
    await queryRunner.query(
      `ALTER TABLE "subscriptions" ADD CONSTRAINT "FK_82dbd7e61f9353a3bd7a7c901b9" FOREIGN KEY ("education_id") REFERENCES "educations"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "subscriptions" ADD CONSTRAINT "FK_6d425c9181065f86315cb422ad6" FOREIGN KEY ("tariff_id") REFERENCES "tariffs"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "payment_requests" ADD CONSTRAINT "FK_4c506d44cfee828d837ad130cfa" FOREIGN KEY ("education_id") REFERENCES "educations"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "payment_requests" ADD CONSTRAINT "FK_1c81a7a24e08262145cec74a7d2" FOREIGN KEY ("tariff_id") REFERENCES "tariffs"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );

    // Educations that existed before billing get the same free trial a new
    // one starts with; without a period they would be locked out at once.
    await queryRunner.query(
      `INSERT INTO "subscriptions" ("education_id", "kind", "price", "starts_at", "ends_at")
       SELECT "id", 'trial', 0, now(), now() + interval '30 days'
       FROM "educations" WHERE "deleted_at" IS NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "payment_requests" DROP CONSTRAINT "FK_1c81a7a24e08262145cec74a7d2"`,
    );
    await queryRunner.query(
      `ALTER TABLE "payment_requests" DROP CONSTRAINT "FK_4c506d44cfee828d837ad130cfa"`,
    );
    await queryRunner.query(
      `ALTER TABLE "subscriptions" DROP CONSTRAINT "FK_6d425c9181065f86315cb422ad6"`,
    );
    await queryRunner.query(
      `ALTER TABLE "subscriptions" DROP CONSTRAINT "FK_82dbd7e61f9353a3bd7a7c901b9"`,
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_26428f6e085e6a52625194ed3c"`);
    await queryRunner.query(`DROP TABLE "sms_codes"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_e4c72402fad0387c7cfdaf20a8"`);
    await queryRunner.query(`DROP TABLE "payment_requests"`);
    await queryRunner.query(`DROP TYPE "public"."payment_requests_status_enum"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_5d67db48d66476dce406d6e436"`);
    await queryRunner.query(`DROP TABLE "subscriptions"`);
    await queryRunner.query(`DROP TYPE "public"."subscriptions_kind_enum"`);
    await queryRunner.query(`DROP TABLE "tariffs"`);
  }
}
