import { MigrationInterface } from 'typeorm';

/**
 * Used to move the super admin to a hard-coded phone number. The super admin
 * is now defined by SUPERADMIN_PHONE_NUMBER / SUPERADMIN_PASSWORD and set up by
 * the seed (database/seeds/super_admin.seed.ts), so this does nothing. It stays
 * so that databases where it already ran keep a consistent migration history.
 */
export class UpdateSuperAdminPhone1790581000000 implements MigrationInterface {
  name = 'UpdateSuperAdminPhone1790581000000';

  public async up(): Promise<void> {
    // Intentionally empty.
  }

  public async down(): Promise<void> {
    // Intentionally empty.
  }
}
