import { MigrationInterface, QueryRunner } from 'typeorm';

export class SoftDeletePayments1790600000000 implements MigrationInterface {
  name = 'SoftDeletePayments1790600000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "student_payments" ADD "deleted_at" TIMESTAMP`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "student_payments" DROP COLUMN "deleted_at"`);
  }
}
