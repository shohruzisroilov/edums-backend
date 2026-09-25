import { MigrationInterface, QueryRunner } from 'typeorm';

export class ExpensesSalaries1790350120981 implements MigrationInterface {
  name = 'ExpensesSalaries1790350120981';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "public"."salary_rates_type_enum" AS ENUM('fixed', 'percent', 'per_student')`,
    );
    await queryRunner.query(
      `CREATE TABLE "salary_rates" ("user_id" uuid NOT NULL, "education_id" uuid NOT NULL, "type" "public"."salary_rates_type_enum" NOT NULL, "value" numeric(12,2) NOT NULL, "updated_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_d0e9d98fcd8bb0650f1bee8fe1f" PRIMARY KEY ("user_id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "salary_payouts" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "education_id" uuid NOT NULL, "user_id" uuid NOT NULL, "month" character varying(7) NOT NULL, "amount" numeric(12,2) NOT NULL, "paid_at" date NOT NULL, "note" text, "created_by_id" uuid, "created_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_93775b8645f43d162e6ade6153e" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_50375ebe288f97c2d13063c490" ON "salary_payouts" ("education_id", "month") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."expenses_category_enum" AS ENUM('rent', 'salary', 'utilities', 'marketing', 'supplies', 'tax', 'other')`,
    );
    await queryRunner.query(
      `CREATE TABLE "expenses" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "education_id" uuid NOT NULL, "branch_id" uuid, "category" "public"."expenses_category_enum" NOT NULL, "amount" numeric(12,2) NOT NULL, "spent_at" date NOT NULL, "note" text, "salary_payout_id" uuid, "created_by_id" uuid, "created_at" TIMESTAMP NOT NULL DEFAULT now(), CONSTRAINT "PK_94c3ceb17e3140abc9282c20610" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_4fe130dfadba5a41820bbb2656" ON "expenses" ("education_id", "spent_at") `,
    );
    await queryRunner.query(
      `ALTER TABLE "salary_rates" ADD CONSTRAINT "FK_d0e9d98fcd8bb0650f1bee8fe1f" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "salary_payouts" ADD CONSTRAINT "FK_5cc3b9ff3f55cd47cde183242f7" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "salary_payouts" ADD CONSTRAINT "FK_016d31fe968e138b1f52cd38c4a" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "expenses" ADD CONSTRAINT "FK_96da2ae9f69c722087b2b46f21f" FOREIGN KEY ("education_id") REFERENCES "educations"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "expenses" ADD CONSTRAINT "FK_866a3b82ff438efc19c2398cda6" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "expenses" ADD CONSTRAINT "FK_cb8a9ecdb628ea1befdbaf6e078" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "expenses" DROP CONSTRAINT "FK_cb8a9ecdb628ea1befdbaf6e078"`,
    );
    await queryRunner.query(
      `ALTER TABLE "expenses" DROP CONSTRAINT "FK_866a3b82ff438efc19c2398cda6"`,
    );
    await queryRunner.query(
      `ALTER TABLE "expenses" DROP CONSTRAINT "FK_96da2ae9f69c722087b2b46f21f"`,
    );
    await queryRunner.query(
      `ALTER TABLE "salary_payouts" DROP CONSTRAINT "FK_016d31fe968e138b1f52cd38c4a"`,
    );
    await queryRunner.query(
      `ALTER TABLE "salary_payouts" DROP CONSTRAINT "FK_5cc3b9ff3f55cd47cde183242f7"`,
    );
    await queryRunner.query(
      `ALTER TABLE "salary_rates" DROP CONSTRAINT "FK_d0e9d98fcd8bb0650f1bee8fe1f"`,
    );
    await queryRunner.query(`DROP INDEX "public"."IDX_4fe130dfadba5a41820bbb2656"`);
    await queryRunner.query(`DROP TABLE "expenses"`);
    await queryRunner.query(`DROP TYPE "public"."expenses_category_enum"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_50375ebe288f97c2d13063c490"`);
    await queryRunner.query(`DROP TABLE "salary_payouts"`);
    await queryRunner.query(`DROP TABLE "salary_rates"`);
    await queryRunner.query(`DROP TYPE "public"."salary_rates_type_enum"`);
  }
}
