import { MigrationInterface, QueryRunner, TableColumn } from 'typeorm';

/** Base existante : colonne phone + email nullable (identifiant tel ou email). */
export class AddUserPhone1791244800001 implements MigrationInterface {
  name = 'AddUserPhone1791244800001';

  async up(queryRunner: QueryRunner): Promise<void> {
    if (!(await queryRunner.hasTable('users'))) return;

    const table = await queryRunner.getTable('users');
    if (!table?.findColumnByName('phone')) {
      await queryRunner.addColumn(
        'users',
        new TableColumn({
          name: 'phone',
          type: 'varchar',
          length: '20',
          isNullable: true,
          isUnique: true,
        }),
      );
    }

    const email = table?.findColumnByName('email');
    if (email && !email.isNullable) {
      await queryRunner.query(`ALTER TABLE "users" ALTER COLUMN "email" DROP NOT NULL`);
    }
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    if (!(await queryRunner.hasTable('users'))) return;
    const table = await queryRunner.getTable('users');
    if (table?.findColumnByName('phone')) {
      await queryRunner.dropColumn('users', 'phone');
    }
  }
}