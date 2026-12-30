// Admin bootstrap credentials come ONLY from the environment.
// There is intentionally no default admin e-mail/password anywhere in the
// codebase: if ADMIN_EMAIL/ADMIN_PASSWORD are not set, no admin account is
// created automatically (an existing account in the database keeps working).
export interface AdminSeed {
  name: string;
  email: string;
  password: string;
}

export function readAdminSeedFromEnv(): AdminSeed | null {
  const email = (process.env.ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || '';
  if (!email && !password) return null;
  if (!email || !password) {
    throw new Error(
      'ADMIN_EMAIL e ADMIN_PASSWORD devem ser definidos juntos (ou nenhum dos dois).'
    );
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error('ADMIN_EMAIL inválido.');
  }
  if (password.length < 12) {
    throw new Error('ADMIN_PASSWORD deve ter pelo menos 12 caracteres.');
  }
  return {
    name: (process.env.ADMIN_NAME || '').trim() || 'Administradora',
    email,
    password,
  };
}
