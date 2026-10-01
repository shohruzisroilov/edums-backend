import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * password_changed_at ends the sessions opened before a password change; the
 * users' phone stays unique only among accounts that are not deleted, so a
 * deleted employee's number can be given to a new account.
 *
 * down() brings the full UNIQUE constraint back and fails if a number has been
 * reused in the meantime.
 */
export class AccountSessions1790819144567 implements MigrationInterface {
  name = 'AccountSessions1790819144567';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."IDX_17d1817f241f10a3dbafb169fd"`);
    await queryRunner.query(
      `ALTER TABLE "users" ADD "password_changed_at" TIMESTAMP WITH TIME ZONE`,
    );
    await queryRunner.query(
      `ALTER TABLE "super_admins" ADD "password_changed_at" TIMESTAMP WITH TIME ZONE`,
    );
    await queryRunner.query(`ALTER TABLE "users" DROP CONSTRAINT "UQ_17d1817f241f10a3dbafb169fd2"`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_e01470c883e815d72e3989917b" ON "users" ("phone_number") WHERE "deleted_at" IS NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."IDX_e01470c883e815d72e3989917b"`);
    await queryRunner.query(
      `ALTER TABLE "users" ADD CONSTRAINT "UQ_17d1817f241f10a3dbafb169fd2" UNIQUE ("phone_number")`,
    );
    await queryRunner.query(`ALTER TABLE "super_admins" DROP COLUMN "password_changed_at"`);
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "password_changed_at"`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX "IDX_17d1817f241f10a3dbafb169fd" ON "users" ("phone_number") `,
    );
  }
}
