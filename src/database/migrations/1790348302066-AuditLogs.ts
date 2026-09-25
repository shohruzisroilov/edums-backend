import { MigrationInterface, QueryRunner } from 'typeorm';

export class AuditLogs1790348302066 implements MigrationInterface {
  name = 'AuditLogs1790348302066';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "audit_logs" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "education_id" uuid, "actor_type" character varying(20) NOT NULL, "actor_id" uuid NOT NULL, "action" character varying(50) NOT NULL, "entity_type" character varying(30) NOT NULL, "entity_id" uuid, "summary" character varying(300) NOT NULL, "details" jsonb, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_1bb179d048bbc581caa3b013439" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_0cfe6dd4657a97d1024ab21c4c" ON "audit_logs" ("education_id", "created_at") `,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX "public"."IDX_0cfe6dd4657a97d1024ab21c4c"`);
    await queryRunner.query(`DROP TABLE "audit_logs"`);
  }
}
