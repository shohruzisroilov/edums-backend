import { MigrationInterface, QueryRunner } from 'typeorm';

export class PaymentsAttendance1790347512385 implements MigrationInterface {
  name = 'PaymentsAttendance1790347512385';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."student_payments_method_enum" AS ENUM('cash', 'card', 'transfer', 'other')`,
    );
    await queryRunner.query(
      `CREATE TABLE "student_payments" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "education_id" uuid NOT NULL, "student_id" uuid NOT NULL, "group_id" uuid NOT NULL, "amount" numeric(12,2) NOT NULL, "method" "public"."student_payments_method_enum" NOT NULL DEFAULT 'cash', "paid_at" date NOT NULL, "note" text, "received_by_id" uuid, "created_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_e7505845c50977798312c4af0aa" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_a2486d7d89197a514a20b980f1" ON "student_payments" ("student_id", "group_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_fcbf101a2df19e272fe2b95316" ON "student_payments" ("education_id", "paid_at") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."attendance_status_enum" AS ENUM('present', 'absent', 'late', 'excused')`,
    );
    await queryRunner.query(
      `CREATE TABLE "attendance" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "education_id" uuid NOT NULL, "group_id" uuid NOT NULL, "student_id" uuid NOT NULL, "date" date NOT NULL, "status" "public"."attendance_status_enum" NOT NULL, "marked_by_id" uuid, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_3a07a2bbc114ac579f257b88694" UNIQUE ("group_id", "student_id", "date"), CONSTRAINT "PK_ee0ffe42c1f1a01e72b725c0cb2" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "student_payments" ADD CONSTRAINT "FK_cd2717d3f280d32022aaf7eb3be" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "student_payments" ADD CONSTRAINT "FK_7ffa45bfa773798667262db5eff" FOREIGN KEY ("group_id") REFERENCES "groups"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "student_payments" ADD CONSTRAINT "FK_5544d8c4ee03cbe8008ce497673" FOREIGN KEY ("received_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "attendance" ADD CONSTRAINT "FK_061cd28cb87473badbed29a8029" FOREIGN KEY ("group_id") REFERENCES "groups"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "attendance" ADD CONSTRAINT "FK_6200532f3ef99f639a27bdcae7f" FOREIGN KEY ("student_id") REFERENCES "students"("id") ON DELETE RESTRICT ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "attendance" ADD CONSTRAINT "FK_3e8b09efa782bb80fedd56ad8cd" FOREIGN KEY ("marked_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "attendance" DROP CONSTRAINT "FK_3e8b09efa782bb80fedd56ad8cd"`,
    );
    await queryRunner.query(
      `ALTER TABLE "attendance" DROP CONSTRAINT "FK_6200532f3ef99f639a27bdcae7f"`,
    );
    await queryRunner.query(
      `ALTER TABLE "attendance" DROP CONSTRAINT "FK_061cd28cb87473badbed29a8029"`,
    );
    await queryRunner.query(
      `ALTER TABLE "student_payments" DROP CONSTRAINT "FK_5544d8c4ee03cbe8008ce497673"`,
    );
    await queryRunner.query(
      `ALTER TABLE "student_payments" DROP CONSTRAINT "FK_7ffa45bfa773798667262db5eff"`,
    );
    await queryRunner.query(
      `ALTER TABLE "student_payments" DROP CONSTRAINT "FK_cd2717d3f280d32022aaf7eb3be"`,
    );
    await queryRunner.query(`DROP TABLE "attendance"`);
    await queryRunner.query(`DROP TYPE "public"."attendance_status_enum"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_fcbf101a2df19e272fe2b95316"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_a2486d7d89197a514a20b980f1"`);
    await queryRunner.query(`DROP TABLE "student_payments"`);
    await queryRunner.query(`DROP TYPE "public"."student_payments_method_enum"`);
  }
}
