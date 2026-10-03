import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddLessonOrderToAttendance1790600100000 implements MigrationInterface {
  name = 'AddLessonOrderToAttendance1790600100000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "attendance" ADD "lesson_order" integer NOT NULL DEFAULT 1`);
    await queryRunner.query(`ALTER TABLE "attendance" DROP CONSTRAINT "UQ_3a07a2bbc114ac579f257b88694"`);
    await queryRunner.query(`ALTER TABLE "attendance" ADD CONSTRAINT "UQ_lesson_order_attendance" UNIQUE ("group_id", "student_id", "date", "lesson_order")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "attendance" DROP CONSTRAINT "UQ_lesson_order_attendance"`);
    await queryRunner.query(`ALTER TABLE "attendance" ADD CONSTRAINT "UQ_3a07a2bbc114ac579f257b88694" UNIQUE ("group_id", "student_id", "date")`);
    await queryRunner.query(`ALTER TABLE "attendance" DROP COLUMN "lesson_order"`);
  }
}
