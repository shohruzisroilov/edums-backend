import { MigrationInterface, QueryRunner } from 'typeorm';

export class CleanDeletedEducations1790582000000 implements MigrationInterface {
  name = 'CleanDeletedEducations1790582000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    const targetEduSubquery = `SELECT "id" FROM "educations" WHERE "deleted_at" IS NOT NULL OR "phone_number" = '+998940080473'`;

    await queryRunner.query(`
      DELETE FROM "attendance"
      WHERE "group_id" IN (SELECT "id" FROM "groups" WHERE "education_id" IN (${targetEduSubquery}))
         OR "student_id" IN (SELECT "id" FROM "students" WHERE "education_id" IN (${targetEduSubquery}));

      DELETE FROM "student_payments"
      WHERE "group_id" IN (SELECT "id" FROM "groups" WHERE "education_id" IN (${targetEduSubquery}))
         OR "student_id" IN (SELECT "id" FROM "students" WHERE "education_id" IN (${targetEduSubquery}));

      DELETE FROM "group_students"
      WHERE "group_id" IN (SELECT "id" FROM "groups" WHERE "education_id" IN (${targetEduSubquery}))
         OR "student_id" IN (SELECT "id" FROM "students" WHERE "education_id" IN (${targetEduSubquery}));

      DELETE FROM "leads" WHERE "education_id" IN (${targetEduSubquery});

      DELETE FROM "groups" WHERE "education_id" IN (${targetEduSubquery});

      DELETE FROM "rooms" WHERE "branch_id" IN (SELECT "id" FROM "branches" WHERE "education_id" IN (${targetEduSubquery}));

      DELETE FROM "students" WHERE "education_id" IN (${targetEduSubquery});

      DELETE FROM "courses" WHERE "education_id" IN (${targetEduSubquery});

      DELETE FROM "expenses" WHERE "education_id" IN (${targetEduSubquery});

      DELETE FROM "branches" WHERE "education_id" IN (${targetEduSubquery});

      DELETE FROM "salary_payouts"
      WHERE "user_id" IN (SELECT "id" FROM "users" WHERE "education_id" IN (${targetEduSubquery}) OR "phone_number" = '+998940080473');

      DELETE FROM "salary_rates"
      WHERE "user_id" IN (SELECT "id" FROM "users" WHERE "education_id" IN (${targetEduSubquery}) OR "phone_number" = '+998940080473');

      DELETE FROM "user_roles"
      WHERE "user_id" IN (SELECT "id" FROM "users" WHERE "education_id" IN (${targetEduSubquery}) OR "phone_number" = '+998940080473')
         OR "role_id" IN (SELECT "id" FROM "roles" WHERE "education_id" IN (${targetEduSubquery}));

      DELETE FROM "role_permissions"
      WHERE "role_id" IN (SELECT "id" FROM "roles" WHERE "education_id" IN (${targetEduSubquery}));

      DELETE FROM "roles" WHERE "education_id" IN (${targetEduSubquery});

      DELETE FROM "users"
      WHERE "education_id" IN (${targetEduSubquery}) OR "phone_number" = '+998940080473';

      DELETE FROM "lead_forms" WHERE "education_id" IN (${targetEduSubquery});
      DELETE FROM "education_settings" WHERE "education_id" IN (${targetEduSubquery});
      DELETE FROM "subscriptions" WHERE "education_id" IN (${targetEduSubquery});
      DELETE FROM "payment_requests" WHERE "education_id" IN (${targetEduSubquery});

      DELETE FROM "educations" WHERE "deleted_at" IS NOT NULL OR "phone_number" = '+998940080473';
    `);
  }

  public async down(_queryRunner: QueryRunner): Promise<void> {
    // Ma'lumotlarni tozalash qaytarilmaydi
  }
}
