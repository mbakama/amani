import { MigrationInterface, QueryRunner } from 'typeorm';

/** Verification du numero par code SMS. Sans effet sur une base deja synchronisee. */
export class PhoneVerification1798106400000 implements MigrationInterface {
  name = 'PhoneVerification1798106400000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "phoneVerifiedAt" timestamptz`);
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "phone_codes" (
      "phone" varchar(20) CONSTRAINT "PK_b01fc7f7bd0e514feefd1fddc5b" PRIMARY KEY,
      "codeHash" varchar(64) NOT NULL,
      "expiresAt" timestamptz NOT NULL,
      "attempts" integer NOT NULL DEFAULT 0,
      "sentAt" timestamptz NOT NULL,
      "sends" integer NOT NULL DEFAULT 1,
      "firstSentAt" timestamptz NOT NULL
    )`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "phone_codes"`);
    await queryRunner.query(`ALTER TABLE "users" DROP COLUMN "phoneVerifiedAt"`);
  }
}
