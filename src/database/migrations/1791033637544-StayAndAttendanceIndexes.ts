import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Lookups that scanned whole tables shared by every education: a student's
 * attendance for a month (and the FK check when a student is deleted), and
 * a group's stays including the closed ones (registers, history) — the
 * partial unique index only covers the open ones.
 */
export class StayAndAttendanceIndexes1791033637544 implements MigrationInterface {
  name = 'StayAndAttendanceIndexes1791033637544';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE INDEX "IDX_8b5b7bb7e2c2f1a8e4319ae339" ON "group_students" ("group_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_ca727371ba6376f1acdec2a6db" ON "attendance" ("student_id", "date") `,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."IDX_ca727371ba6376f1acdec2a6db"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_8b5b7bb7e2c2f1a8e4319ae339"`);
  }
}
