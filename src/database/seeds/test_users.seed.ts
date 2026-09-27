import * as bcrypt from 'bcrypt';
import { DataSource } from 'typeorm';
import { RoleEntity, OWNER_ROLE_NAME } from '../../roles/entities/role.entity';
import { UserEntity } from '../../users/entities/user.entity';

const SALT_ROUNDS = 10;

export interface TestAccountInfo {
  role: string;
  phone: string;
  name: string;
  pass: string;
}

export async function seed_test_users(data_source: DataSource): Promise<{
  ownerPhone: string;
  users: TestAccountInfo[];
}> {
  const user_repo = data_source.getRepository(UserEntity);
  const role_repo = data_source.getRepository(RoleEntity);

  // 1. Find test owner (+998000000000) or any existing user
  let owner = await user_repo.findOne({
    where: { phone_number: '+998000000000' },
  });

  if (!owner) {
    owner = await user_repo.findOne({
      where: {},
      order: { created_at: 'ASC' },
    });
  }

  if (!owner) {
    console.log('No user or education found to seed test users.');
    return { ownerPhone: '', users: [] };
  }

  const education_id = owner.education_id;

  // 2. Fetch all roles for this education
  const roles = await role_repo.find({
    where: { education_id },
  });

  const default_password_hash = await bcrypt.hash('password123', SALT_ROUNDS);
  const test_accounts: TestAccountInfo[] = [];

  const role_phone_map: Record<string, { phone: string; first_name: string; last_name: string }> = {
    [OWNER_ROLE_NAME]: { phone: '+998000000000', first_name: 'Test', last_name: 'Owner (Boshliq)' },
    'Administrator': { phone: '+998000000001', first_name: 'Test', last_name: 'Administrator' },
    'Menejer': { phone: '+998000000002', first_name: 'Test', last_name: 'Menejer' },
    "O'qituvchi": { phone: '+998000000003', first_name: 'Test', last_name: "O'qituvchi" },
  };

  let extra_idx = 4;

  for (const role of roles) {
    const preset = role_phone_map[role.name] || {
      phone: `+99800000000${extra_idx++}`,
      first_name: 'Test',
      last_name: role.name,
    };

    let user = await user_repo.findOne({
      where: { phone_number: preset.phone },
      relations: ['roles'],
    });

    if (!user) {
      user = user_repo.create({
        education_id,
        first_name: preset.first_name,
        last_name: preset.last_name,
        phone_number: preset.phone,
        password: default_password_hash,
        is_active: true,
        roles: [role],
      });
      await user_repo.save(user);
    } else {
      user.roles = [role];
      user.is_active = true;
      user.password = default_password_hash;
      await user_repo.save(user);
    }

    test_accounts.push({
      role: role.name,
      phone: preset.phone,
      name: `${preset.first_name} ${preset.last_name}`,
      pass: 'password123',
    });
  }

  return { ownerPhone: owner.phone_number, users: test_accounts };
}
