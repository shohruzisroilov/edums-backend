import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Add "Korporativ" tariff for 5000+ and unlimited students:
 * - Name: Korporativ
 * - Description: 5000+ o'quvchisi bor yirik tarmoqli markazlar uchun: cheksiz o'quvchilar va barcha modullar.
 * - Price: 1 890 000 UZS / oy
 * - Duration: 30 days
 * - Max students: null (Unlimited)
 * - Yearly discount: 15%
 * - Sort order: 4
 * - Active: true
 */
export class AddCorporateTariff1791035000000 implements MigrationInterface {
  name = 'AddCorporateTariff1791035000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      INSERT INTO "tariffs" (
        "id",
        "name",
        "description",
        "price",
        "duration_days",
        "max_students",
        "yearly_discount_percent",
        "is_active",
        "sort_order",
        "created_at",
        "updated_at"
      )
      SELECT
        uuid_generate_v4(),
        'Korporativ',
        '5000+ o''quvchisi bor yirik tarmoqli markazlar uchun: cheksiz o''quvchilar va barcha modullar.',
        1890000,
        30,
        NULL,
        15,
        true,
        4,
        NOW(),
        NOW()
      WHERE EXISTS (SELECT 1 FROM "tariffs")
        AND NOT EXISTS (SELECT 1 FROM "tariffs" WHERE "name" = 'Korporativ');
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DELETE FROM "tariffs" WHERE "name" = 'Korporativ';`);
  }
}
