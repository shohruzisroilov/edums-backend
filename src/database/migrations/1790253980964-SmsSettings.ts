import { MigrationInterface, QueryRunner } from 'typeorm';

export class SmsSettings1790253980964 implements MigrationInterface {
  name = 'SmsSettings1790253980964';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "sms_settings" ("id" integer NOT NULL, "driver" character varying(10) NOT NULL DEFAULT 'console', "eskiz_email" character varying(255), "eskiz_password_encrypted" text, "eskiz_from" character varying(20) NOT NULL DEFAULT '4546', "template" character varying(500) NOT NULL, "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_e5605e84770b6192b0c4b69d186" PRIMARY KEY ("id"))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "sms_settings"`);
  }
}
