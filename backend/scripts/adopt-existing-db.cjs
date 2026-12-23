/**
 * Base creee avant les migrations (synchronize) : enregistre le schema initial comme deja
 * applique, puis execute les migrations suivantes. Faire une sauvegarde avant.
 */
const { MigrationExecutor } = require('typeorm');
const dataSource = require('../dist/data-source').default;

async function main() {
  await dataSource.initialize();
  try {
    const runner = dataSource.createQueryRunner();
    for (const table of ['users', 'works', 'events', 'activity_logs']) {
      if (!(await runner.hasTable(table))) {
        throw new Error(`Table « ${table} » absente. Pour une base vide, utiliser npm run migration:run.`);
      }
    }
    await runner.release();

    await dataSource.showMigrations(); // cree la table d'historique si besoin
    const executor = new MigrationExecutor(dataSource);
    const [initial] = await executor.getAllMigrations();
    const executed = await executor.getExecutedMigrations();
    if (!executed.some((migration) => migration.name === initial.name)) {
      await executor.insertMigration(initial);
    }
    const applied = await dataSource.runMigrations({ transaction: 'all' });
    console.log(
      applied.length ? `Applique : ${applied.map((m) => m.name).join(', ')}` : 'Base deja a jour.',
    );
  } finally {
    await dataSource.destroy();
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
