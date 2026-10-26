import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddFirstMonthPriceToGroupStudents1791036000000
  implements MigrationInterface
{
  name = 'AddFirstMonthPriceToGroupStudents1791036000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "group_students" ADD "first_month_price" numeric(12,2) NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "group_students" DROP COLUMN "first_month_price"`,
    );
  }
}
