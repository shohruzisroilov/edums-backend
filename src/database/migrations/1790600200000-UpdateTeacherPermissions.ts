import { MigrationInterface, QueryRunner } from 'typeorm';

/** What the default teacher role granted before teacher data scoping. */
const OLD_TEACHER_PERMISSIONS = [
  'courses.view',
  'groups.view',
  'students.view',
  'attendance.view',
  'attendance.mark',
];

/** What the default teacher role grants now (RolesService). */
const NEW_TEACHER_PERMISSIONS = [
  'groups.view_own',
  'students.view_own',
  'attendance.view_own',
  'attendance.mark_own',
  'reports.view_own',
];

const NEW_PERMISSION_MODULES: Record<string, string> = {
  'groups.view_own': 'groups',
  'students.view_own': 'students',
  'attendance.view_own': 'attendance',
  'attendance.mark_own': 'attendance',
  'reports.view_own': 'reports',
};

/**
 * Moves every education's default teacher role onto the *_own permissions: a
 * teacher sees and marks only the groups they teach.
 *
 * Only the default "O'qituvchi" role is touched, and only while it grants
 * nothing beyond that default — a role the education widened itself, and any
 * other role that marks attendance (Administrator, Menejer), keeps exactly
 * what it was given.
 */
export class UpdateTeacherPermissions1790600200000 implements MigrationInterface {
  name = 'UpdateTeacherPermissions1790600200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // role_permissions references permissions(key), and the catalog is synced
    // into that table only when the app boots — after the migrations.
    for (const [key, module] of Object.entries(NEW_PERMISSION_MODULES)) {
      await queryRunner.query(
        `INSERT INTO "permissions" ("key", "module") VALUES ($1, $2) ON CONFLICT ("key") DO NOTHING`,
        [key, module],
      );
    }

    const roles: Array<{ id: string }> = await queryRunner.query(
      `SELECT r."id" FROM "roles" r
       WHERE r."is_system" = false
         AND r."name" = $1
         AND EXISTS (SELECT 1 FROM "role_permissions" rp
                     WHERE rp."role_id" = r."id" AND rp."permission_key" = 'attendance.mark')
         AND NOT EXISTS (SELECT 1 FROM "role_permissions" rp
                         WHERE rp."role_id" = r."id" AND rp."permission_key" <> ALL($2))`,
      ["O'qituvchi", OLD_TEACHER_PERMISSIONS],
    );

    for (const { id } of roles) {
      await queryRunner.query(
        `DELETE FROM "role_permissions" WHERE "role_id" = $1 AND "permission_key" = ANY($2)`,
        [id, OLD_TEACHER_PERMISSIONS],
      );
      await queryRunner.query(
        `INSERT INTO "role_permissions" ("role_id", "permission_key")
         SELECT $1, unnest(CAST($2 AS varchar[]))
         ON CONFLICT DO NOTHING`,
        [id, NEW_TEACHER_PERMISSIONS],
      );
    }
  }

  public async down(): Promise<void> {
    // Data only: which roles were moved is not recorded, so there is nothing
    // to put back with certainty.
  }
}
