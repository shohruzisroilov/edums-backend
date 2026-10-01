import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Before this release a finished group and an archived student kept their
 * open stays, so they were billed every month that followed. The services now
 * close the stays at that moment; this closes the ones left over.
 *
 * The day is taken from the audit log entry that set the status (the last one,
 * if it was set more than once), and from the row's updated_at when the log has
 * none — at worst a later day, never an earlier one. A finished group's stays
 * end no later than its end_date. A stay never ends before it began.
 */
export class CloseLeftEnrollments1790819144568 implements MigrationInterface {
  name = 'CloseLeftEnrollments1790819144568';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      UPDATE "group_students" gs
      SET "left_at" = GREATEST(gs."joined_at", LEAST(COALESCE(g."end_date", f.on_day), f.on_day)),
          "updated_at" = now()
      FROM "groups" g
      CROSS JOIN LATERAL (
        SELECT COALESCE(
          (SELECT CAST((MAX(a."created_at") AT TIME ZONE 'Asia/Tashkent') AS date)
             FROM "audit_logs" a
            WHERE a."entity_id" = g."id" AND a."action" = 'group.update'
              AND a."details"->>'status' = 'finished'),
          CAST((CAST(g."updated_at" AS timestamptz) AT TIME ZONE 'Asia/Tashkent') AS date)
        ) AS on_day
      ) f
      WHERE gs."group_id" = g."id" AND g."status" = 'finished' AND gs."left_at" IS NULL
    `);

    await queryRunner.query(`
      UPDATE "group_students" gs
      SET "left_at" = GREATEST(gs."joined_at", f.on_day),
          "updated_at" = now()
      FROM "students" s
      CROSS JOIN LATERAL (
        SELECT COALESCE(
          (SELECT CAST((MAX(a."created_at") AT TIME ZONE 'Asia/Tashkent') AS date)
             FROM "audit_logs" a
            WHERE a."entity_id" = s."id" AND a."action" = 'student.update'
              AND a."details"->>'status' = 'archived'),
          CAST((CAST(s."updated_at" AS timestamptz) AT TIME ZONE 'Asia/Tashkent') AS date)
        ) AS on_day
      ) f
      WHERE gs."student_id" = s."id" AND s."status" = 'archived' AND gs."left_at" IS NULL
    `);
  }

  public async down(): Promise<void> {
    // Which stays were closed here is not recorded; they stay closed.
  }
}
