import { EntityManager } from 'typeorm';

export async function purgeEducationData(
  manager: EntityManager,
  education_id: string,
): Promise<void> {
  // 1. Attendance for this education's groups or students
  await manager.query(
    `DELETE FROM "attendance"
     WHERE "group_id" IN (SELECT "id" FROM "groups" WHERE "education_id" = $1)
        OR "student_id" IN (SELECT "id" FROM "students" WHERE "education_id" = $1)`,
    [education_id],
  );

  // 2. Student payments for this education's groups or students
  await manager.query(
    `DELETE FROM "student_payments"
     WHERE "group_id" IN (SELECT "id" FROM "groups" WHERE "education_id" = $1)
        OR "student_id" IN (SELECT "id" FROM "students" WHERE "education_id" = $1)`,
    [education_id],
  );

  // 3. Group students enrollments
  await manager.query(
    `DELETE FROM "group_students"
     WHERE "group_id" IN (SELECT "id" FROM "groups" WHERE "education_id" = $1)
        OR "student_id" IN (SELECT "id" FROM "students" WHERE "education_id" = $1)`,
    [education_id],
  );

  // 4. Leads
  await manager.query(`DELETE FROM "leads" WHERE "education_id" = $1`, [education_id]);

  // 5. Groups (must be deleted before rooms, courses, branches)
  await manager.query(`DELETE FROM "groups" WHERE "education_id" = $1`, [education_id]);

  // 6. Rooms (must be deleted before branches)
  await manager.query(
    `DELETE FROM "rooms" WHERE "branch_id" IN (SELECT "id" FROM "branches" WHERE "education_id" = $1)`,
    [education_id],
  );

  // 7. Students (must be deleted before branches)
  await manager.query(`DELETE FROM "students" WHERE "education_id" = $1`, [education_id]);

  // 8. Courses
  await manager.query(`DELETE FROM "courses" WHERE "education_id" = $1`, [education_id]);

  // 9. Expenses
  await manager.query(`DELETE FROM "expenses" WHERE "education_id" = $1`, [education_id]);

  // 10. Branches
  await manager.query(`DELETE FROM "branches" WHERE "education_id" = $1`, [education_id]);

  // 11. Salary payouts & rates for this education's users
  await manager.query(
    `DELETE FROM "salary_payouts" WHERE "user_id" IN (SELECT "id" FROM "users" WHERE "education_id" = $1)`,
    [education_id],
  );
  await manager.query(
    `DELETE FROM "salary_rates" WHERE "user_id" IN (SELECT "id" FROM "users" WHERE "education_id" = $1)`,
    [education_id],
  );

  // 12. User roles for this education's users or roles
  await manager.query(
    `DELETE FROM "user_roles"
     WHERE "user_id" IN (SELECT "id" FROM "users" WHERE "education_id" = $1)
        OR "role_id" IN (SELECT "id" FROM "roles" WHERE "education_id" = $1)`,
    [education_id],
  );

  // 13. Role permissions
  await manager.query(
    `DELETE FROM "role_permissions" WHERE "role_id" IN (SELECT "id" FROM "roles" WHERE "education_id" = $1)`,
    [education_id],
  );

  // 14. Roles
  await manager.query(`DELETE FROM "roles" WHERE "education_id" = $1`, [education_id]);

  // 15. Users
  await manager.query(`DELETE FROM "users" WHERE "education_id" = $1`, [education_id]);

  // 16. Tenant settings, forms, subscriptions, payment requests
  await manager.query(`DELETE FROM "lead_forms" WHERE "education_id" = $1`, [education_id]);
  await manager.query(`DELETE FROM "education_settings" WHERE "education_id" = $1`, [education_id]);
  await manager.query(`DELETE FROM "subscriptions" WHERE "education_id" = $1`, [education_id]);
  await manager.query(`DELETE FROM "payment_requests" WHERE "education_id" = $1`, [education_id]);

  // 17. Finally the education itself
  await manager.query(`DELETE FROM "educations" WHERE "id" = $1`, [education_id]);
}

/**
 * Frees a phone held by an account of a deleted (or vanished) education. An
 * account of a live education is never removed here, deleted or not: its
 * salary payouts are that education's history.
 */
export async function purgeUserByPhone(
  manager: EntityManager,
  phone_number: string,
): Promise<void> {
  const orphans = `SELECT "id" FROM "users"
     WHERE "phone_number" = $1
       AND "education_id" NOT IN (SELECT "id" FROM "educations" WHERE "deleted_at" IS NULL)`;

  await manager.query(`DELETE FROM "salary_payouts" WHERE "user_id" IN (${orphans})`, [
    phone_number,
  ]);
  await manager.query(`DELETE FROM "salary_rates" WHERE "user_id" IN (${orphans})`, [phone_number]);
  await manager.query(`DELETE FROM "user_roles" WHERE "user_id" IN (${orphans})`, [phone_number]);
  await manager.query(`DELETE FROM "users" WHERE "id" IN (${orphans})`, [phone_number]);
}
