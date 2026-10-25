import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Update default tariff prices according to smart premium market positioning:
 * - Boshlang'ich: 190 000 -> 290 000 UZS
 * - Standart: 390 000 -> 590 000 UZS
 * - Pro: 690 000 -> 990 000 UZS
 */
export class UpdateTariffPrices1791034000000 implements MigrationInterface {
  name = 'UpdateTariffPrices1791034000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "tariffs" SET "price" = 290000 WHERE "name" = 'Boshlang''ich' AND "price" = 190000`,
    );
    await queryRunner.query(
      `UPDATE "tariffs" SET "price" = 590000 WHERE "name" = 'Standart' AND "price" = 390000`,
    );
    await queryRunner.query(
      `UPDATE "tariffs" SET "price" = 990000 WHERE "name" = 'Pro' AND "price" = 690000`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `UPDATE "tariffs" SET "price" = 190000 WHERE "name" = 'Boshlang''ich' AND "price" = 290000`,
    );
    await queryRunner.query(
      `UPDATE "tariffs" SET "price" = 390000 WHERE "name" = 'Standart' AND "price" = 590000`,
    );
    await queryRunner.query(
      `UPDATE "tariffs" SET "price" = 690000 WHERE "name" = 'Pro' AND "price" = 990000`,
    );
  }
}
