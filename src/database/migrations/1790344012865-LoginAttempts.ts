import { MigrationInterface, QueryRunner } from 'typeorm';

export class LoginAttempts1790344012865 implements MigrationInterface {
  name = 'LoginAttempts1790344012865';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "login_attempts" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "scope" character varying(20) NOT NULL, "phone_number" character varying(20) NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_070e613c8f768b1a70742705c5b" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_89682612b4e9d13fbd1b829ad0" ON "login_attempts" ("scope", "phone_number", "created_at") `,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."IDX_89682612b4e9d13fbd1b829ad0"`);
    await queryRunner.query(`DROP TABLE "login_attempts"`);
  }
}
