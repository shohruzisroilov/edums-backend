import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddLeadNextCallDate1790576500000 implements MigrationInterface {
  name = 'AddLeadNextCallDate1790576500000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "leads" ADD COLUMN IF NOT EXISTS "next_call_date" date`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "leads" DROP COLUMN IF EXISTS "next_call_date"`,
    );
  }
}
