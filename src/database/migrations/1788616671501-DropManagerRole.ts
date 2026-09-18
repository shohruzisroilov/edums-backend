import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Drops the `manager` role. The branch head is now the administrator: they
 * staff their own branches and manage the teacher accounts in them, so the
 * two roles collapsed into one.
 *
 * Existing managers become administrators — that is the role they were
 * already doing — which also keeps the column valid before the enum loses the
 * value.
 */
export class DropManagerRole1788616671501 implements MigrationInterface {
  name = 'DropManagerRole1788616671501';

  public async up(queryRunner: QueryRunner): Promise<void> {
    // `synchronize` is on outside production, so a database the app has
    // already booted against may have lost the value on its own. Comparing a
    // role column to a label the type no longer has is a hard error, so check
    // before touching anything.
    if (!(await hasManagerLabel(queryRunner))) {
      return;
    }

    await queryRunner.query(`UPDATE "users" SET "role" = 'administrator' WHERE "role" = 'manager'`);
    await queryRunner.query(
      `ALTER TYPE "public"."users_role_enum" RENAME TO "users_role_enum_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."users_role_enum" AS ENUM('owner', 'administrator', 'teacher')`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ALTER COLUMN "role" TYPE "public"."users_role_enum" USING "role"::"text"::"public"."users_role_enum"`,
    );
    await queryRunner.query(`DROP TYPE "public"."users_role_enum_old"`);
  }

  /**
   * Puts the value back, but not the accounts: which administrators used to
   * be managers is not recorded anywhere, so the merge cannot be undone.
   */
  public async down(queryRunner: QueryRunner): Promise<void> {
    if (await hasManagerLabel(queryRunner)) {
      return;
    }

    await queryRunner.query(
      `ALTER TYPE "public"."users_role_enum" RENAME TO "users_role_enum_old"`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."users_role_enum" AS ENUM('owner', 'administrator', 'manager', 'teacher')`,
    );
    await queryRunner.query(
      `ALTER TABLE "users" ALTER COLUMN "role" TYPE "public"."users_role_enum" USING "role"::"text"::"public"."users_role_enum"`,
    );
    await queryRunner.query(`DROP TYPE "public"."users_role_enum_old"`);
  }
}

/** Whether `users_role_enum` still carries the `manager` label. */
async function hasManagerLabel(queryRunner: QueryRunner): Promise<boolean> {
  const rows: Array<{ present: boolean }> = await queryRunner.query(
    `SELECT EXISTS (
       SELECT 1 FROM pg_enum e
       JOIN pg_type t ON t.oid = e.enumtypid
       WHERE t.typname = 'users_role_enum' AND e.enumlabel = 'manager'
     ) AS present`,
  );

  return rows[0]?.present === true;
}
