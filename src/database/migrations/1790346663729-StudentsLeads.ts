import { MigrationInterface, QueryRunner } from 'typeorm';

export class StudentsLeads1790346663729 implements MigrationInterface {
  name = 'StudentsLeads1790346663729';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."students_status_enum" AS ENUM('active', 'archived')`,
    );
    await queryRunner.query(
      `CREATE TABLE "students" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "education_id" uuid NOT NULL, "branch_id" uuid NOT NULL, "first_name" character varying(100) NOT NULL, "last_name" character varying(100) NOT NULL, "phone_number" character varying(20), "parent_name" character varying(150), "parent_phone" character varying(20), "birth_date" date, "note" text, "status" "public"."students_status_enum" NOT NULL DEFAULT 'active', "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_7d7f07271ad4ce999880713f05e" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_02d1c32f85b53453132c4a6d35" ON "students" ("education_id", "status") `,
    );
    await queryRunner.query(
      `CREATE TABLE "group_students" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "education_id" uuid NOT NULL, "group_id" uuid NOT NULL, "student_id" uuid NOT NULL, "joined_at" date NOT NULL, "left_at" date, "monthly_price" numeric(12,2) NOT NULL, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_cd596d1c8176853f748dc44af4b" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_86ac11b05c01e9981dd4e4ba39" ON "group_students" ("student_id") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_5173fcc2ea1d49035cde13615d" ON "group_students" ("group_id", "student_id") WHERE "left_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."leads_source_enum" AS ENUM('instagram', 'telegram', 'facebook', 'website', 'referral', 'walk_in', 'call', 'other')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."leads_status_enum" AS ENUM('new', 'contacted', 'trial', 'won', 'lost')`,
    );
    await queryRunner.query(
      `CREATE TABLE "leads" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "education_id" uuid NOT NULL, "branch_id" uuid, "course_id" uuid, "first_name" character varying(100) NOT NULL, "last_name" character varying(100), "phone_number" character varying(20) NOT NULL, "source" "public"."leads_source_enum" NOT NULL DEFAULT 'other', "status" "public"."leads_status_enum" NOT NULL DEFAULT 'new', "next_call_date" date, "note" text, "student_id" uuid, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_cd102ed7a9a4ca7d4d8bfeba406" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_0ff38fc0813c91ed9dee064bc3" ON "leads" ("education_id", "status") `,
    );
    await queryRunner.query(
      `ALTER TABLE "students" ADD CONSTRAINT "FK_aeee9ced9fa26b42eca836c54e3" FOREIGN KEY ("education_id") REFERENCES "educations"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "students" ADD CONSTRAINT "FK_e2b424d1d926ec268413c32de59" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "group_students" ADD CONSTRAINT "FK_8b5b7bb7e2c2f1a8e4319ae3394" FOREIGN KEY ("group_id") REFERENCES "groups"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "group_students" ADD CONSTRAINT "FK_86ac11b05c01e9981dd4e4ba39e" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "leads" ADD CONSTRAINT "FK_2325bb81a2d14709780feb19d73" FOREIGN KEY ("education_id") REFERENCES "educations"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "leads" ADD CONSTRAINT "FK_1f077fc1a37d0ef752e0b8285fb" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "leads" ADD CONSTRAINT "FK_2445eb0e7908078200edd2a9293" FOREIGN KEY ("course_id") REFERENCES "courses"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "leads" ADD CONSTRAINT "FK_21cc23a7da6383080034abe295b" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "leads" DROP CONSTRAINT "FK_21cc23a7da6383080034abe295b"`);
    await queryRunner.query(`ALTER TABLE "leads" DROP CONSTRAINT "FK_2445eb0e7908078200edd2a9293"`);
    await queryRunner.query(`ALTER TABLE "leads" DROP CONSTRAINT "FK_1f077fc1a37d0ef752e0b8285fb"`);
    await queryRunner.query(`ALTER TABLE "leads" DROP CONSTRAINT "FK_2325bb81a2d14709780feb19d73"`);
    await queryRunner.query(
      `ALTER TABLE "group_students" DROP CONSTRAINT "FK_86ac11b05c01e9981dd4e4ba39e"`,
    );
    await queryRunner.query(
      `ALTER TABLE "group_students" DROP CONSTRAINT "FK_8b5b7bb7e2c2f1a8e4319ae3394"`,
    );
    await queryRunner.query(
      `ALTER TABLE "students" DROP CONSTRAINT "FK_e2b424d1d926ec268413c32de59"`,
    );
    await queryRunner.query(
      `ALTER TABLE "students" DROP CONSTRAINT "FK_aeee9ced9fa26b42eca836c54e3"`,
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_0ff38fc0813c91ed9dee064bc3"`);
    await queryRunner.query(`DROP TABLE "leads"`);
    await queryRunner.query(`DROP TYPE "public"."leads_status_enum"`);
    await queryRunner.query(`DROP TYPE "public"."leads_source_enum"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_5173fcc2ea1d49035cde13615d"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_86ac11b05c01e9981dd4e4ba39"`);
    await queryRunner.query(`DROP TABLE "group_students"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_02d1c32f85b53453132c4a6d35"`);
    await queryRunner.query(`DROP TABLE "students"`);
    await queryRunner.query(`DROP TYPE "public"."students_status_enum"`);
  }
}
