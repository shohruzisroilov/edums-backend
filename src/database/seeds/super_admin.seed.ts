import * as bcrypt from 'bcrypt';
import { DataSource, QueryRunner } from 'typeorm';
import { EducationEntity } from '../../educations/entities/education.entity';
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

export async function purgeEducations(
  source: DataSource | QueryRunner,
  education_ids: string[],
): Promise<void> {
  if (!education_ids.length) return;

  const qr = 'createQueryRunner' in source ? source.createQueryRunner() : source;
  const is_new_qr = 'createQueryRunner' in source;

  if (is_new_qr) await qr.connect();

  try {
    const ids_str = education_ids.map((id) => `'${id}'`).join(',');

    await qr.query(`DELETE FROM "attendance" WHERE "education_id" IN (${ids_str})`);
    await qr.query(`DELETE FROM "group_students" WHERE "education_id" IN (${ids_str})`);
    await qr.query(`DELETE FROM "student_payments" WHERE "education_id" IN (${ids_str})`);
    await qr.query(`DELETE FROM "leads" WHERE "education_id" IN (${ids_str})`);
    await qr.query(`DELETE FROM "expenses" WHERE "education_id" IN (${ids_str})`);
    await qr.query(`DELETE FROM "salary_payouts" WHERE "education_id" IN (${ids_str})`);
    await qr.query(`DELETE FROM "salary_rates" WHERE "education_id" IN (${ids_str})`);
    await qr.query(`DELETE FROM "notifications" WHERE "education_id" IN (${ids_str})`);
    await qr.query(`DELETE FROM "groups" WHERE "education_id" IN (${ids_str})`);
    await qr.query(`DELETE FROM "rooms" WHERE "branch_id" IN (SELECT id FROM "branches" WHERE "education_id" IN (${ids_str}))`);
    await qr.query(`DELETE FROM "courses" WHERE "education_id" IN (${ids_str})`);
    await qr.query(`DELETE FROM "students" WHERE "education_id" IN (${ids_str})`);
    await qr.query(`DELETE FROM "user_roles" WHERE "user_id" IN (SELECT id FROM "users" WHERE "education_id" IN (${ids_str}))`);
    await qr.query(`DELETE FROM "users" WHERE "education_id" IN (${ids_str})`);
    await qr.query(`DELETE FROM "roles" WHERE "education_id" IN (${ids_str})`);
    await qr.query(`DELETE FROM "branches" WHERE "education_id" IN (${ids_str})`);
    await qr.query(`DELETE FROM "subscriptions" WHERE "education_id" IN (${ids_str})`);
    await qr.query(`DELETE FROM "payment_requests" WHERE "education_id" IN (${ids_str})`);
    await qr.query(`DELETE FROM "education_settings" WHERE "education_id" IN (${ids_str})`);
    await qr.query(`DELETE FROM "lead_forms" WHERE "education_id" IN (${ids_str})`);
    await qr.query(`DELETE FROM "educations" WHERE "id" IN (${ids_str})`);
  } catch (err) {
    console.error('purgeEducations notice:', err);
  } finally {
    if (is_new_qr) await qr.release();
  }
}

export async function seed_super_admin(data_source: DataSource): Promise<void> {
  const super_admin_repository = data_source.getRepository(SuperAdminEntity);
  const user_repository = data_source.getRepository(UserEntity);
  const education_repository = data_source.getRepository(EducationEntity);

  const raw_phone = process.env.SUPERADMIN_PHONE_NUMBER || '+998940080473';
  const phone_number = normalizePhone(raw_phone);
  const digits = raw_phone.replace(/\D/g, '');
  const phone_suffix = digits.length >= 9 ? digits.slice(-9) : digits;
  const password = process.env.SUPERADMIN_PASSWORD || 'shohruz2003dev';

  // 1. Find conflicting regular User accounts that share the super admin phone number
  const conflicting_users = (await user_repository.find()).filter(
    (u) =>
      u.phone_number === phone_number ||
      u.phone_number === raw_phone ||
      u.phone_number.endsWith(phone_suffix),
  );

  const education_ids_to_remove = new Set<string>();
  for (const u of conflicting_users) {
    if (u.education_id) education_ids_to_remove.add(u.education_id);
  }

  // 2. Find conflicting Educations with matching phone number
  const conflicting_educations = (await education_repository.find()).filter(
    (e) =>
      e.phone_number === phone_number ||
      e.phone_number === raw_phone ||
      e.phone_number.endsWith(phone_suffix) ||
      education_ids_to_remove.has(e.id),
  );

  for (const e of conflicting_educations) {
    education_ids_to_remove.add(e.id);
  }

  if (education_ids_to_remove.size > 0) {
    await purgeEducations(data_source, Array.from(education_ids_to_remove));
    console.log(`Cleaned up ${education_ids_to_remove.size} conflicting education(s) matching super admin phone.`);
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
