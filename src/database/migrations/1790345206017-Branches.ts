import { MigrationInterface, QueryRunner } from 'typeorm';

export class Branches1790345206017 implements MigrationInterface {
  name = 'Branches1790345206017';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "branches" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "education_id" uuid NOT NULL, "name" character varying(150) NOT NULL, "address" character varying(255), "phone_number" character varying(20), "is_active" boolean NOT NULL DEFAULT true, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "UQ_afa9a705d3af41074b05df7c0fc" UNIQUE ("education_id", "name"), CONSTRAINT "PK_7f37d3b42defea97f1df0d19535" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `ALTER TABLE "branches" ADD CONSTRAINT "FK_9b23df7f80d63f019e452e34918" FOREIGN KEY ("education_id") REFERENCES "educations"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );

    // Every education already there gets the branch a new one starts with;
    // groups and students added later need one to belong to.
    await queryRunner.query(
      `INSERT INTO "branches" ("education_id", "name") SELECT "id", 'Asosiy filial' FROM "educations"`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "branches" DROP CONSTRAINT "FK_9b23df7f80d63f019e452e34918"`,
    );
    await queryRunner.query(`DROP TABLE "branches"`);
  }
}
