import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1788433029204 implements MigrationInterface {
  name = 'InitialSchema1788433029204';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "uploads" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "filename" character varying(100) NOT NULL, "original_name" character varying(255) NOT NULL, "path" character varying(255) NOT NULL, "hash" character varying(64) NOT NULL, "mime_type" character varying(150) NOT NULL, "size" bigint NOT NULL, "uploaded_by_id" uuid NOT NULL, "uploaded_by_type" character varying(20) NOT NULL, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP, CONSTRAINT "UQ_cc037f61b45a8189b059d79a76e" UNIQUE ("path"), CONSTRAINT "UQ_af4ed87e06d14e356cdd9ec3bf5" UNIQUE ("hash"), CONSTRAINT "PK_d1781d1eedd7459314f60f39bd3" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_cc037f61b45a8189b059d79a76" ON "uploads" ("path") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_af4ed87e06d14e356cdd9ec3bf" ON "uploads" ("hash") `,
    );
    await queryRunner.query(
      `CREATE TABLE "super_admins" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "phone_number" character varying(20) NOT NULL, "password" character varying(255) NOT NULL, "is_active" boolean NOT NULL DEFAULT true, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_886138f363edd3919ca805fd2d5" UNIQUE ("phone_number"), CONSTRAINT "PK_466d3b6370f0695b22d664e9dff" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."users_role_enum" AS ENUM('owner', 'administrator', 'manager', 'teacher')`,
    );
    await queryRunner.query(
      `CREATE TABLE "users" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "first_name" character varying(100) NOT NULL, "last_name" character varying(100) NOT NULL, "phone_number" character varying(20) NOT NULL, "password" character varying(255) NOT NULL, "role" "public"."users_role_enum" NOT NULL, "avatar_id" uuid, "education_id" uuid, "is_active" boolean NOT NULL DEFAULT true, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP, CONSTRAINT "UQ_17d1817f241f10a3dbafb169fd2" UNIQUE ("phone_number"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_17d1817f241f10a3dbafb169fd" ON "users" ("phone_number") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."education_centers_status_enum" AS ENUM('active', 'suspended', 'inactive')`,
    );
    await queryRunner.query(
      `CREATE TABLE "education_centers" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "education_id" uuid NOT NULL, "name" character varying(150) NOT NULL, "phone_number" character varying(20) NOT NULL, "address" character varying(255), "working_hours" character varying(100), "status" "public"."education_centers_status_enum" NOT NULL DEFAULT 'active', "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP, CONSTRAINT "PK_4f260dc73f2034e73b35d721fda" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_a28a7a351733a199249a7a103f" ON "education_centers" ("education_id", "phone_number") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."educations_status_enum" AS ENUM('active', 'suspended', 'inactive')`,
    );
    await queryRunner.query(
      `CREATE TABLE "educations" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying(150) NOT NULL, "phone_number" character varying(20) NOT NULL, "logo_id" uuid, "status" "public"."educations_status_enum" NOT NULL DEFAULT 'active', "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP, CONSTRAINT "UQ_4137ce6ea5d7d6be3ce2d12e7ef" UNIQUE ("phone_number"), CONSTRAINT "PK_09d2f29e7f6f31f5c01d79d2dbf" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_4137ce6ea5d7d6be3ce2d12e7e" ON "educations" ("phone_number") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."education_subscriptions_status_enum" AS ENUM('active', 'replaced', 'cancelled')`,
    );
    await queryRunner.query(
      `CREATE TABLE "education_subscriptions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "education_id" uuid NOT NULL, "tariff_id" uuid, "tariff_name" character varying(100) NOT NULL, "price" numeric(12,2) NOT NULL DEFAULT '0', "duration_days" integer NOT NULL, "max_students" integer, "max_teachers" integer, "starts_at" TIMESTAMP WITH TIME ZONE NOT NULL, "ends_at" TIMESTAMP WITH TIME ZONE NOT NULL, "status" "public"."education_subscriptions_status_enum" NOT NULL DEFAULT 'active', "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_cb5bc3363f9717032d1ea0bd7b0" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_dbfbf5711fe4be9eb1040b8d1c" ON "education_subscriptions" ("education_id", "status") `,
    );
    await queryRunner.query(
      `CREATE TABLE "tariffs" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "name" character varying(100) NOT NULL, "description" text, "price" numeric(12,2) NOT NULL DEFAULT '0', "duration_days" integer NOT NULL DEFAULT '30', "max_students" integer, "max_teachers" integer, "is_active" boolean NOT NULL DEFAULT true, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP, CONSTRAINT "UQ_be1c9fe7d70795c7cd9162a504a" UNIQUE ("name"), CONSTRAINT "PK_7f32baf8d8b4bb0cf4d7ac97741" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."courses_status_enum" AS ENUM('active', 'inactive')`,
    );
    await queryRunner.query(
      `CREATE TABLE "courses" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "education_id" uuid NOT NULL, "name" character varying(150) NOT NULL, "description" text, "duration_months" integer, "price" numeric(12,2) NOT NULL DEFAULT '0', "level" character varying(50), "status" "public"."courses_status_enum" NOT NULL DEFAULT 'active', "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP, CONSTRAINT "PK_3f70a487cc718ad8eda4e6d58c9" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_118186a0b8736f6b56765d664e" ON "courses" ("education_id", "name") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."students_status_enum" AS ENUM('active', 'frozen', 'graduated', 'left')`,
    );
    await queryRunner.query(
      `CREATE TABLE "students" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "first_name" character varying(100) NOT NULL, "last_name" character varying(100) NOT NULL, "phone_number" character varying(20) NOT NULL, "birth_date" date, "address" character varying(255), "parent_name" character varying(200), "parent_phone" character varying(20), "avatar_id" uuid, "status" "public"."students_status_enum" NOT NULL DEFAULT 'active', "group_id" uuid NOT NULL, "education_center_id" uuid NOT NULL, "created_by_id" uuid, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP, CONSTRAINT "PK_7d7f07271ad4ce999880713f05e" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_a84a3ad16bd32c47bde7b48d04" ON "students" ("education_center_id", "phone_number") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."groups_weekdays_enum" AS ENUM('mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."groups_status_enum" AS ENUM('active', 'finished', 'archived')`,
    );
    await queryRunner.query(
      `CREATE TABLE "groups" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "education_center_id" uuid NOT NULL, "course_id" uuid NOT NULL, "teacher_id" uuid, "name" character varying(150) NOT NULL, "weekdays" "public"."groups_weekdays_enum" array NOT NULL, "start_time" TIME NOT NULL, "end_time" TIME NOT NULL, "room" character varying(50), "status" "public"."groups_status_enum" NOT NULL DEFAULT 'active', "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP, CONSTRAINT "PK_659d1483316afb28afd3a90646e" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_900a1e0d85e68981b298639335" ON "groups" ("education_center_id", "name") `,
    );
    await queryRunner.query(
      `CREATE TABLE "user_education_centers" ("user_id" uuid NOT NULL, "education_center_id" uuid NOT NULL, CONSTRAINT "PK_4cc0f07a3ffe8a67be6c5fdd23b" PRIMARY KEY ("user_id", "education_center_id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_a448067c37a2c4fb9896f14e61" ON "user_education_centers" ("user_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_ca6b97baded23a5340009ab4ce" ON "user_education_centers" ("education_center_id") `,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ADD CONSTRAINT "FK_c3401836efedec3bec459c8f818" FOREIGN KEY ("avatar_id") REFERENCES "uploads"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ADD CONSTRAINT "FK_236af303f1c06a626a0f69e787a" FOREIGN KEY ("education_id") REFERENCES "educations"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "education_centers" ADD CONSTRAINT "FK_4132d39ac20076b9be6df1b988a" FOREIGN KEY ("education_id") REFERENCES "educations"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "educations" ADD CONSTRAINT "FK_62005d4a4b5c998488d6dd534fe" FOREIGN KEY ("logo_id") REFERENCES "uploads"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "education_subscriptions" ADD CONSTRAINT "FK_9be534059a15e48314ae31952ed" FOREIGN KEY ("education_id") REFERENCES "educations"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "education_subscriptions" ADD CONSTRAINT "FK_5fa9f6992da1947cfc8b58f3fcc" FOREIGN KEY ("tariff_id") REFERENCES "tariffs"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "courses" ADD CONSTRAINT "FK_4384a8432ed8f176e2b3423264d" FOREIGN KEY ("education_id") REFERENCES "educations"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "students" ADD CONSTRAINT "FK_2e821cd2e44c7e0b7e47e9cb2f1" FOREIGN KEY ("avatar_id") REFERENCES "uploads"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "students" ADD CONSTRAINT "FK_b9f6fcd8a397ee5b503191dd7c3" FOREIGN KEY ("group_id") REFERENCES "groups"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "students" ADD CONSTRAINT "FK_fdb119786d93428691bea91bb35" FOREIGN KEY ("education_center_id") REFERENCES "education_centers"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "groups" ADD CONSTRAINT "FK_6644560c8ef6504e49dee73c8e3" FOREIGN KEY ("education_center_id") REFERENCES "education_centers"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "groups" ADD CONSTRAINT "FK_b61a35e72ff621fcd717d74fce6" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "groups" ADD CONSTRAINT "FK_e9703f1aa2b5ae1000816cf385d" FOREIGN KEY ("teacher_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_education_centers" ADD CONSTRAINT "FK_a448067c37a2c4fb9896f14e612" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_education_centers" ADD CONSTRAINT "FK_ca6b97baded23a5340009ab4ce0" FOREIGN KEY ("education_center_id") REFERENCES "education_centers"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "user_education_centers" DROP CONSTRAINT "FK_ca6b97baded23a5340009ab4ce0"`,
    );
    await queryRunner.query(
      `ALTER TABLE "user_education_centers" DROP CONSTRAINT "FK_a448067c37a2c4fb9896f14e612"`,
    );
    await queryRunner.query(
      `ALTER TABLE "groups" DROP CONSTRAINT "FK_e9703f1aa2b5ae1000816cf385d"`,
    );
    await queryRunner.query(
      `ALTER TABLE "groups" DROP CONSTRAINT "FK_b61a35e72ff621fcd717d74fce6"`,
    );
    await queryRunner.query(
      `ALTER TABLE "groups" DROP CONSTRAINT "FK_6644560c8ef6504e49dee73c8e3"`,
    );
    await queryRunner.query(
      `ALTER TABLE "students" DROP CONSTRAINT "FK_fdb119786d93428691bea91bb35"`,
    );
    await queryRunner.query(
      `ALTER TABLE "students" DROP CONSTRAINT "FK_b9f6fcd8a397ee5b503191dd7c3"`,
    );
    await queryRunner.query(
      `ALTER TABLE "students" DROP CONSTRAINT "FK_2e821cd2e44c7e0b7e47e9cb2f1"`,
    );
    await queryRunner.query(
      `ALTER TABLE "courses" DROP CONSTRAINT "FK_4384a8432ed8f176e2b3423264d"`,
    );
    await queryRunner.query(
      `ALTER TABLE "education_subscriptions" DROP CONSTRAINT "FK_5fa9f6992da1947cfc8b58f3fcc"`,
    );
    await queryRunner.query(
      `ALTER TABLE "education_subscriptions" DROP CONSTRAINT "FK_9be534059a15e48314ae31952ed"`,
    );
    await queryRunner.query(
      `ALTER TABLE "educations" DROP CONSTRAINT "FK_62005d4a4b5c998488d6dd534fe"`,
    );
    await queryRunner.query(
      `ALTER TABLE "education_centers" DROP CONSTRAINT "FK_4132d39ac20076b9be6df1b988a"`,
    );
    await queryRunner.query(`ALTER TABLE "users" DROP CONSTRAINT "FK_236af303f1c06a626a0f69e787a"`);
    await queryRunner.query(`ALTER TABLE "users" DROP CONSTRAINT "FK_c3401836efedec3bec459c8f818"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_ca6b97baded23a5340009ab4ce"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_a448067c37a2c4fb9896f14e61"`);
    await queryRunner.query(`DROP TABLE "user_education_centers"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_900a1e0d85e68981b298639335"`);
    await queryRunner.query(`DROP TABLE "groups"`);
    await queryRunner.query(`DROP TYPE "public"."groups_status_enum"`);
    await queryRunner.query(`DROP TYPE "public"."groups_weekdays_enum"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_a84a3ad16bd32c47bde7b48d04"`);
    await queryRunner.query(`DROP TABLE "students"`);
    await queryRunner.query(`DROP TYPE "public"."students_status_enum"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_118186a0b8736f6b56765d664e"`);
    await queryRunner.query(`DROP TABLE "courses"`);
    await queryRunner.query(`DROP TYPE "public"."courses_status_enum"`);
    await queryRunner.query(`DROP TABLE "tariffs"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_dbfbf5711fe4be9eb1040b8d1c"`);
    await queryRunner.query(`DROP TABLE "education_subscriptions"`);
    await queryRunner.query(`DROP TYPE "public"."education_subscriptions_status_enum"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_4137ce6ea5d7d6be3ce2d12e7e"`);
    await queryRunner.query(`DROP TABLE "educations"`);
    await queryRunner.query(`DROP TYPE "public"."educations_status_enum"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_a28a7a351733a199249a7a103f"`);
    await queryRunner.query(`DROP TABLE "education_centers"`);
    await queryRunner.query(`DROP TYPE "public"."education_centers_status_enum"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_17d1817f241f10a3dbafb169fd"`);
    await queryRunner.query(`DROP TABLE "users"`);
    await queryRunner.query(`DROP TYPE "public"."users_role_enum"`);
    await queryRunner.query(`DROP TABLE "super_admins"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_af4ed87e06d14e356cdd9ec3bf"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_cc037f61b45a8189b059d79a76"`);
    await queryRunner.query(`DROP TABLE "uploads"`);
  }
}
