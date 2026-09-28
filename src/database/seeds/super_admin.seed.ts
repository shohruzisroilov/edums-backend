import * as bcrypt from 'bcrypt';
import { DataSource } from 'typeorm';
import { SuperAdminEntity } from '../../super_admin/entities/super_admin.entity';

const SALT_ROUNDS = 10;

export async function seed_super_admin(data_source: DataSource): Promise<void> {
  const super_admin_repository = data_source.getRepository(SuperAdminEntity);

  const phone_number = '+998901234567';
  const password = process.env.SUPERADMIN_PASSWORD || 'shohruz2003dev';

  // +998940080473 va boshqa barcha eski super adminlarni tozalash
  const other_admins = await super_admin_repository
    .createQueryBuilder('admin')
    .where('admin.phone_number != :phone_number', { phone_number })
    .getMany();

  if (other_admins.length > 0) {
    await super_admin_repository.remove(other_admins);
    console.log(`Cleaned up ${other_admins.length} old super admin account(s).`);
  }

  const existing = await super_admin_repository.findOneBy({ phone_number });
  const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

  if (existing) {
    existing.password = hashedPassword;
    existing.is_active = true;
    await super_admin_repository.save(existing);
    console.log(`Super admin updated with phone: ${phone_number}`);
    return;
  }

  await super_admin_repository.save(
    super_admin_repository.create({
      phone_number,
      password: hashedPassword,
      is_active: true,
    }),
  );

  console.log(`Super admin created with phone: ${phone_number}`);
}
