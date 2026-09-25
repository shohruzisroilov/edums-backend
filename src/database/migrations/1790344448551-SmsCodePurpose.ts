import { MigrationInterface, QueryRunner } from 'typeorm';

export class SmsCodePurpose1790344448551 implements MigrationInterface {
  name = 'SmsCodePurpose1790344448551';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "sms_codes" ADD "purpose" character varying(20) NOT NULL DEFAULT 'register'`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "sms_codes" DROP COLUMN "purpose"`);
  }
}
