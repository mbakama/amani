import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Telephone comme identifiant, email facultatif. Sans effet si le schema est deja a jour
 * (base neuve, ou base synchronisee par une version precedente). Aucune donnee supprimee.
 */
export class AddUserPhone1798020000000 implements MigrationInterface {
  name = 'AddUserPhone1798020000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "phone" varchar(20)`);
    await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "email" DROP NOT NULL`);
    await queryRunner.query(`DO $$ BEGIN
      IF NOT EXISTS (
        SELECT 1 FROM pg_constraint
        WHERE conrelid = '"users"'::regclass AND conname = 'UQ_a000cca60bcf04454e727699490'
      ) THEN
        ALTER TABLE "users" ADD CONSTRAINT "UQ_a000cca60bcf04454e727699490" UNIQUE ("phone");
      END IF;
    END $$`);
  }

  /** Volontairement vide : retirer la colonne supprimerait l'identifiant des comptes. */
  async down(): Promise<void> {}
}
