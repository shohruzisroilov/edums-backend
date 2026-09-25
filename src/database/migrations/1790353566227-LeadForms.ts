import { MigrationInterface, QueryRunner } from 'typeorm';

export class LeadForms1790353566227 implements MigrationInterface {
  name = 'LeadForms1790353566227';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "lead_forms" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "education_id" uuid NOT NULL, "key" character varying(32) NOT NULL, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_f6133306993e6365a8a594becb7" UNIQUE ("key"), CONSTRAINT "REL_c6717516771dbc084ce2d4a018" UNIQUE ("education_id"), CONSTRAINT "PK_3419350e8b317de5df7cf937ffd" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "lead_forms" ADD CONSTRAINT "FK_c6717516771dbc084ce2d4a0182" FOREIGN KEY ("education_id") REFERENCES "educations"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "lead_forms" DROP CONSTRAINT "FK_c6717516771dbc084ce2d4a0182"`,
    );
    await queryRunner.query(`DROP TABLE "lead_forms"`);
  }
}
