import { AppDataSource } from './database/data-source';

async function main() {
  await AppDataSource.initialize();

  const queryRunner = AppDataSource.createQueryRunner();
  await queryRunner.connect();

  try {
    await queryRunner.startTransaction();

    console.log("Finding roles named O'qituvchi...");
    const roles = await queryRunner.query(`SELECT id FROM roles WHERE name = 'O''qituvchi'`);
    console.log(`Found ${roles.length} O'qituvchi roles.`);

    for (const role of roles) {
      console.log(`Updating role: ${role.id}`);

      // Delete the .view permissions that are replaced by .view_own
      await queryRunner.query(
        `DELETE FROM role_permissions WHERE role_id = $1 AND key IN ('groups.view', 'students.view', 'attendance.view', 'attendance.mark')`,
        [role.id]
      );

      // Add the new *_own permissions
      const newPermissions = ['groups.view_own', 'students.view_own', 'attendance.view_own', 'attendance.mark_own'];
      for (const key of newPermissions) {
        // Check if exists
        const exists = await queryRunner.query(
          `SELECT 1 FROM role_permissions WHERE role_id = $1 AND key = $2`,
          [role.id, key]
        );
        if (exists.length === 0) {
          await queryRunner.query(
            `INSERT INTO role_permissions (role_id, key) VALUES ($1, $2)`,
            [role.id, key]
          );
        }
      }
    }

    await queryRunner.commitTransaction();
    console.log('Done successfully.');
  } catch (error) {
    await queryRunner.rollbackTransaction();
    console.error('Failed:', error);
  } finally {
    await queryRunner.release();
    await AppDataSource.destroy();
  }
}

main();
