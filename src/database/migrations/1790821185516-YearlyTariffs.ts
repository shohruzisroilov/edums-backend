import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Yearly purchase: a tariff may be bought for a year at a discount
 * (tariffs.yearly_discount_percent; NULL — not sold by the year), and a
 * payment request records which period was asked for.
 *
 * The tariffs already on sale by the month get the yearly option with 15% off
 * — the same as freshly seeded ones; the super admin changes or removes it per
 * tariff.
 */
export class YearlyTariffs1790821185516 implements MigrationInterface {
  name = 'YearlyTariffs1790821185516';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "tariffs" ADD "yearly_discount_percent" integer`);
    await queryRunner.query(
      `CREATE TYPE "public"."payment_requests_period_enum" AS ENUM('month', 'year')`,
    );
    await queryRunner.query(
      `ALTER TABLE "payment_requests" ADD "period" "public"."payment_requests_period_enum" NOT NULL DEFAULT 'month'`,
    );
    await queryRunner.query(
      `UPDATE "tariffs" SET "yearly_discount_percent" = 15 WHERE "duration_days" BETWEEN 28 AND 31`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "payment_requests" DROP COLUMN "period"`);
    await queryRunner.query(`DROP TYPE "public"."payment_requests_period_enum"`);
    await queryRunner.query(`ALTER TABLE "tariffs" DROP COLUMN "yearly_discount_percent"`);
  }
}
