import * as bcrypt from 'bcrypt';
import { DataSource } from 'typeorm';
import { SuperAdminEntity } from '../../super_admin/entities/super_admin.entity';

import { UserEntity } from '../../users/entities/user.entity';

const SALT_ROUNDS = 10;

function normalizePhone(raw: string): string {
  const cleaned = raw.trim();
  if (cleaned.startsWith('+')) return cleaned;
  const digits = cleaned.replace(/\D/g, '');
  if (digits.length === 9) return `+998${digits}`;
  if (digits.length === 12 && digits.startsWith('998')) return `+${digits}`;
  return `+${digits}`;
}

export async function seed_super_admin(data_source: DataSource): Promise<void> {
  const super_admin_repository = data_source.getRepository(SuperAdminEntity);
  const user_repository = data_source.getRepository(UserEntity);

  const raw_phone = process.env.SUPERADMIN_PHONE_NUMBER || '+998940080473';
  const phone_number = normalizePhone(raw_phone);
  const password = process.env.SUPERADMIN_PASSWORD || 'shohruz2003dev';

  // Remove any conflicting regular User accounts that share the super admin phone number
  const conflicting_users = await user_repository.find({
    where: [{ phone_number }, { phone_number: raw_phone }],
  });
  if (conflicting_users.length > 0) {
    await user_repository.remove(conflicting_users);
    console.log(`Cleaned up ${conflicting_users.length} conflicting user account(s) matching super admin phone.`);
  }

  const all_admins = await super_admin_repository.find();

  // Clean up any other super admin accounts that do not match target phone number
  const other_admins = all_admins.filter(
    (a) =>
      a.phone_number !== phone_number &&
      a.phone_number !== raw_phone &&
      !a.phone_number.endsWith(raw_phone.replace(/\D/g, '')),
  );
  if (other_admins.length > 0) {
    await super_admin_repository.remove(other_admins);
    console.log(`Cleaned up ${other_admins.length} old super admin account(s).`);
  }

  const existing = all_admins.find(
    (a) =>
      a.phone_number === phone_number ||
      a.phone_number === raw_phone ||
      a.phone_number.endsWith(raw_phone.replace(/\D/g, '')),
  );

  if (existing) {
    existing.phone_number = phone_number;
    existing.password = await bcrypt.hash(password, SALT_ROUNDS);
    existing.is_active = true;
    await super_admin_repository.save(existing);
    console.log(`Super admin updated with phone: ${phone_number}`);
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
