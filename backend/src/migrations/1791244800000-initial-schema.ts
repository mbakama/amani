import { MigrationInterface, QueryRunner } from 'typeorm';

/** Baseline pour une base vide. Ne jamais appliquer sur une base existante. */
export class InitialSchema1791244800000 implements MigrationInterface {
  name = 'InitialSchema1791244800000';

  async up(queryRunner: QueryRunner): Promise<void> {
    for (const name of ['users', 'works', 'events', 'activity_logs']) {
      if (await queryRunner.hasTable(name)) {
        throw new Error('La baseline exige une base vide. Voir backend/README.md pour une base existante.');
      }
    }
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);
    await queryRunner.query(`CREATE TYPE "users_role_enum" AS ENUM ('visitor', 'artist', 'admin')`);
    await queryRunner.query(`CREATE TYPE "works_type_enum" AS ENUM ('music', 'slam', 'poem')`);
    await queryRunner.query(`CREATE TYPE "works_sourceType_enum" AS ENUM ('file', 'link', 'text')`);
    await queryRunner.query(`CREATE TYPE "events_kind_enum" AS ENUM ('online_live', 'in_person')`);
    await queryRunner.query(`CREATE TABLE "users" (
      "id" uuid CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY DEFAULT uuid_generate_v4(),
      "phone" varchar(20) CONSTRAINT "UQ_a000cca60bcf04454e727699490" UNIQUE,
      "email" varchar CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE,
      "passwordHash" varchar,
      "googleId" varchar CONSTRAINT "UQ_f382af58ab36057334fb262efd5" UNIQUE,
      "fullName" varchar NOT NULL,
      "role" "users_role_enum" NOT NULL DEFAULT 'visitor',
      "city" varchar, "discipline" varchar, "bio" text, "avatarUrl" varchar,
      "passwordResetToken" varchar(128), "passwordResetExpires" timestamptz,
      "verificationStatus" varchar(32) NOT NULL DEFAULT 'pending',
      "verificationReference" text,
      "createdAt" timestamp NOT NULL DEFAULT now()
    )`);
    await queryRunner.query(`CREATE TABLE "works" (
      "id" uuid CONSTRAINT "PK_a9ffbf516ba6e52604b29e5cce0" PRIMARY KEY DEFAULT uuid_generate_v4(),
      "type" "works_type_enum" NOT NULL DEFAULT 'music',
      "title" varchar NOT NULL, "style" varchar, "city" varchar,
      "sourceType" "works_sourceType_enum" NOT NULL,
      "fileUrl" varchar, "externalUrl" varchar, "textContent" text,
      "durationSeconds" integer, "playCount" integer NOT NULL DEFAULT 0,
      "isFeatured" boolean NOT NULL DEFAULT false,
      "moderationStatus" varchar(32) NOT NULL DEFAULT 'published',
      "createdAt" timestamp NOT NULL DEFAULT now(),
      "artistId" uuid CONSTRAINT "FK_8b60740687b181aa841f728b853" REFERENCES "users"("id") ON DELETE CASCADE
    )`);
    await queryRunner.query(`CREATE TABLE "events" (
      "id" uuid CONSTRAINT "PK_40731c7151fe4be3116e45ddf73" PRIMARY KEY DEFAULT uuid_generate_v4(),
      "title" varchar NOT NULL, "kind" "events_kind_enum" NOT NULL,
      "city" varchar NOT NULL, "startsAt" timestamp NOT NULL,
      "streamUrl" varchar, "venueAddress" varchar,
      "isLiveNow" boolean NOT NULL DEFAULT false,
      "createdAt" timestamp NOT NULL DEFAULT now(),
      "organizerId" uuid CONSTRAINT "FK_1024d476207981d1c72232cf3ca" REFERENCES "users"("id") ON DELETE CASCADE
    )`);
    await queryRunner.query(`CREATE TABLE "activity_logs" (
      "id" uuid CONSTRAINT "PK_f25287b6140c5ba18d38776a796" PRIMARY KEY DEFAULT uuid_generate_v4(),
      "type" varchar(64) NOT NULL, "message" text NOT NULL,
      "actorId" uuid, "actorLabel" varchar(255),
      "subjectUserId" uuid, "subjectLabel" varchar(255), "meta" jsonb,
      "createdAt" timestamp NOT NULL DEFAULT now()
    )`);
    await queryRunner.query(`CREATE INDEX "IDX_e0ce6dc62364ddff528cd816a3" ON "activity_logs" ("type")`);
    await queryRunner.query(`CREATE INDEX "IDX_95355d75c728050aae956cf016" ON "activity_logs" ("createdAt")`);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "activity_logs", "events", "works", "users"`);
    await queryRunner.query(`DROP TYPE "events_kind_enum", "works_sourceType_enum", "works_type_enum", "users_role_enum"`);
  }
}
