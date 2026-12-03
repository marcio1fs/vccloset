import 'dotenv/config';
import { initDatabase } from './db.ts';

async function run() {
  console.log('🚀 Iniciando verificação e migração do banco Neon PostgreSQL...');
  const status = await initDatabase();
  console.log('📊 Status do Banco:', JSON.stringify(status, null, 2));
  process.exit(status.connectedToNeon ? 0 : 1);
}

run().catch((err) => {
  console.error('Erro na migração:', err);
  process.exit(1);
});
