import { MigrationInterface, QueryRunner } from 'typeorm';

export class UpdateTeacherPermissions1790600200000 implements MigrationInterface {
  name = 'UpdateTeacherPermissions1790600200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const roles: Array<{ id: string }> = await queryRunner.query(`
      SELECT DISTINCT r.id 
      FROM roles r
      JOIN role_permissions rp ON rp.role_id = r.id
      WHERE rp.key IN ('attendance.mark', 'attendance.mark_own')
      AND NOT EXISTS (
        SELECT 1 FROM role_permissions rp2 
        WHERE rp2.role_id = r.id AND rp2.key = 'settings.manage'
      )
    `);

    for (const role of roles) {
      await queryRunner.query(
        `DELETE FROM role_permissions WHERE role_id = $1 AND key IN ('courses.view', 'groups.view', 'students.view', 'attendance.view', 'attendance.mark', 'reports.view')`,
        [role.id],
      );

      const newPermissions = [
        'groups.view_own',
        'students.view_own',
        'attendance.view_own',
        'attendance.mark_own',
        'reports.view_own',
      ];
      for (const key of newPermissions) {
        const exists: Array<{ 1: number }> = await queryRunner.query(
          `SELECT 1 FROM role_permissions WHERE role_id = $1 AND key = $2`,
          [role.id, key],
        );
        if (exists.length === 0) {
          await queryRunner.query(
            `INSERT INTO role_permissions (role_id, key) VALUES ($1, $2)`,
            [role.id, key],
          );
        }
      }
    }
  }

  public async down(): Promise<void> {}
}
