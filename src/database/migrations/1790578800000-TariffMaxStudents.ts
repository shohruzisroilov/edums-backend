import { MigrationInterface, QueryRunner } from 'typeorm';

export class TariffMaxStudents1790578800000 implements MigrationInterface {
  name = 'TariffMaxStudents1790578800000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'tariffs' AND column_name = 'max_users') THEN
          ALTER TABLE "tariffs" RENAME COLUMN "max_users" TO "max_students";
        ELSIF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'tariffs' AND column_name = 'max_students') THEN
          ALTER TABLE "tariffs" ADD COLUMN "max_students" integer;
        END IF;

        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'subscriptions' AND column_name = 'max_users') THEN
          ALTER TABLE "subscriptions" RENAME COLUMN "max_users" TO "max_students";
        ELSIF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'subscriptions' AND column_name = 'max_students') THEN
          ALTER TABLE "subscriptions" ADD COLUMN "max_students" integer;
        END IF;

        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'payment_requests' AND column_name = 'max_users') THEN
          ALTER TABLE "payment_requests" RENAME COLUMN "max_users" TO "max_students";
        ELSIF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'payment_requests' AND column_name = 'max_students') THEN
          ALTER TABLE "payment_requests" ADD COLUMN "max_students" integer;
        END IF;
      END $$;
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$
      BEGIN
        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'tariffs' AND column_name = 'max_students') THEN
          ALTER TABLE "tariffs" RENAME COLUMN "max_students" TO "max_users";
        END IF;

        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'subscriptions' AND column_name = 'max_students') THEN
          ALTER TABLE "subscriptions" RENAME COLUMN "max_students" TO "max_users";
        END IF;

        IF EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'payment_requests' AND column_name = 'max_students') THEN
          ALTER TABLE "payment_requests" RENAME COLUMN "max_students" TO "max_users";
        END IF;
      END $$;
    `);
  }
}
