import * as bcrypt from 'bcrypt';
import { DataSource } from 'typeorm';
import { SuperAdminEntity } from '../../super_admin/entities/super_admin.entity';

const SALT_ROUNDS = 10;

export async function seed_super_admin(data_source: DataSource): Promise<void> {
  const super_admin_repository = data_source.getRepository(SuperAdminEntity);

  const phone_number = process.env.SUPERADMIN_PHONE_NUMBER || '+998901234567';
  const password = process.env.SUPERADMIN_PASSWORD || 'shohruz2003dev';

  const existing = await super_admin_repository.findOne({ where: { phone_number } });

  if (existing) {
    existing.password = await bcrypt.hash(password, SALT_ROUNDS);
    existing.is_active = true;
    await super_admin_repository.save(existing);
    console.log(`Super admin password updated for phone: ${phone_number}`);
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
