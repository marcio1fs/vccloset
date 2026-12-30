import 'dotenv/config';
import { getDatabaseStatus, initDatabase, upsertAdminFromEnv } from './db';

// Manual admin seed / password rotation:
//   ADMIN_EMAIL=... ADMIN_PASSWORD=... npm run seed:admin
// Creates the admin if it does not exist, or resets its password hash if it
// does. Use this to rotate the old default admin password, then remove
// ADMIN_PASSWORD from the environment. The password is never printed.
async function run() {
  await initDatabase();
  const status = getDatabaseStatus();
  if (process.env.DATABASE_URL && !status.connectedToNeon) {
    console.error(
      'DATABASE_URL definida, mas o PostgreSQL não conectou; abortando para não alterar o banco errado (fallback local).'
    );
    process.exit(1);
  }
  const result = await upsertAdminFromEnv();
  console.log(
    `Admin ${result.email} criado/atualizado (engine: ${result.engine}). Remova ADMIN_PASSWORD do ambiente após a rotação.`
  );
  process.exit(0);
}

run().catch((err) => {
  console.error(
    'Erro no seed do admin:',
    err instanceof Error ? err.message : String(err)
  );
  process.exit(1);
});
