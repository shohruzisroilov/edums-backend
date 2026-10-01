import * as bcrypt from 'bcrypt';
import { DataSource } from 'typeorm';
import { isProduction } from '../../config/env.config';
import { SuperAdminEntity } from '../../super_admin/entities/super_admin.entity';

const SALT_ROUNDS = 10;

/** Development fallbacks only — the same ones .env.example and the README give. */
const DEV_PHONE_NUMBER = '+998901234567';
const DEV_PASSWORD = 'SuperAdmin@123';

/**
 * Creates the super admin when there is none. An existing one is left exactly
 * as it is — phone, password, open sessions — whatever the environment says:
 * the seed runs on every deploy and must never change how the owner signs in.
 *
 * SUPERADMIN_RESET=true is the one deliberate way to change it: that run makes
 * the database match SUPERADMIN_PHONE_NUMBER / SUPERADMIN_PASSWORD (one account
 * with that phone and that password; a new password ends the open sessions).
 * Turn it off again afterwards, or every deploy repeats it.
 *
 * In production both variables are required to create or reset — a password
 * taken from this repository would be anyone's. In development the README's
 * defaults stand in.
 */
export async function seed_super_admin(data_source: DataSource): Promise<void> {
  const super_admin_repository = data_source.getRepository(SuperAdminEntity);
  const reset = process.env.SUPERADMIN_RESET === 'true';

  if (!reset && (await super_admin_repository.count()) > 0) {
    console.log('Super admin already exists — left unchanged.');
    return;
  }

  const env_phone = process.env.SUPERADMIN_PHONE_NUMBER?.trim();
  const env_password = process.env.SUPERADMIN_PASSWORD;

  if (isProduction() && (!env_phone || !env_password)) {
    throw new Error(
      'SUPERADMIN_PHONE_NUMBER and SUPERADMIN_PASSWORD must be set to create or reset the super admin',
    );
  }

  const phone_number = env_phone || DEV_PHONE_NUMBER;
  const password = env_password || DEV_PASSWORD;

  const other_admins = await super_admin_repository
    .createQueryBuilder('admin')
    .where('admin.phone_number != :phone_number', { phone_number })
    .getMany();

  if (other_admins.length > 0) {
    await super_admin_repository.remove(other_admins);
    console.log(`Removed ${other_admins.length} super admin account(s) with another phone.`);
  }

  const existing = await super_admin_repository.findOneBy({ phone_number });

  if (existing) {
    // Only a new password ends the open sessions.
    if (!(await bcrypt.compare(password, existing.password))) {
      existing.password = await bcrypt.hash(password, SALT_ROUNDS);
      existing.password_changed_at = new Date();
    }
    existing.is_active = true;
    await super_admin_repository.save(existing);
    console.log(`Super admin reset with phone: ${phone_number}`);
    return;
  }

  await super_admin_repository.save(
    super_admin_repository.create({
      phone_number,
      password: await bcrypt.hash(password, SALT_ROUNDS),
      is_active: true,
    }),
  );

  console.log(`Super admin created with phone: ${phone_number}`);
}
