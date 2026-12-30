import 'dotenv/config';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import pg from 'pg';
import bcrypt from 'bcryptjs';
import {
  CATEGORY_LABELS,
  INITIAL_STOCK_BY_PRODUCT,
  PRODUCTS,
} from '../src/data/catalog';
import {
  ALL_SIZES,
  CategorySlug,
  CloudStorageProvider,
  ColorVariant,
  CouponItem,
  ExchangeRequestDTO,
  MediaAssetDTO,
  OrderDTO,
  OrderItemDTO,
  OrderStatus,
  PaymentGatewayProvider,
  PaymentTransactionDTO,
  PaymentTransactionStatus,
  Product,
  RestockRequestDTO,
  SizeCode,
  TrackingStepDTO,
  WebhookEventDTO,
} from '../src/types/shop';
import { NEON_SCHEMA_SQL } from './schema-sql';
import { readAdminSeedFromEnv } from './admin-seed';
import { memStore } from './memory-store';

const { Pool } = pg;

interface SqliteStatementLike {
  run: (...params: unknown[]) => unknown;
  get: (...params: unknown[]) => unknown;
  all: (...params: unknown[]) => unknown[];
}

interface SqliteDbLike {
  exec: (sql: string) => void;
  prepare: (sql: string) => SqliteStatementLike;
}

export interface DatabaseStatusInfo {
  configuredProvider: 'neon-postgresql' | 'sqlite-local';
  activeEngine: 'postgresql' | 'sqlite-fallback';
  host: string | null;
  database: string | null;
  user: string | null;
  sslEnabled: boolean;
  channelBinding: boolean;
  connectedToNeon: boolean;
  fallbackReason: string | null;
  lastCheckedAt: string;
}

let pgPool: pg.Pool | null = null;
let sqliteDb: SqliteDbLike | null = null;
let activeEngine: 'postgresql' | 'sqlite-fallback' = 'sqlite-fallback';
let backendDriver: 'postgresql' | 'sqlite' | 'memory' = 'memory';
let fallbackReason: string | null = null;
let lastCheckedAt = new Date().toISOString();

function resolveDatabaseUrl(): string | undefined {
  const candidate =
    process.env.DATABASE_URL ||
    process.env.POSTGRES_URL ||
    process.env.NEON_DATABASE_URL ||
    process.env.DATABASE_URL_UNPOOLED;
  if (!candidate) return undefined;

  // Clean common copy-paste artifacts from Neon / Vercel dashboards (e.g. `psql 'postgresql://...'` or quotes)
  let cleaned = candidate.trim();
  if (/^psql\s+/i.test(cleaned)) {
    cleaned = cleaned.replace(/^psql\s+/i, '').trim();
  }
  if (
    (cleaned.startsWith("'") && cleaned.endsWith("'")) ||
    (cleaned.startsWith('"') && cleaned.endsWith('"'))
  ) {
    cleaned = cleaned.slice(1, -1).trim();
  }
  return cleaned || undefined;
}

function parseSafePgMeta(rawUrl?: string) {
  if (!rawUrl || !/^postgres(ql)?:\/\//i.test(rawUrl)) {
    return null;
  }
  try {
    const u = new URL(rawUrl);
    return {
      host: u.hostname,
      database: u.pathname.replace(/^\//, '') || 'neondb',
      user: decodeURIComponent(u.username || ''),
      sslEnabled:
        u.searchParams.get('sslmode') !== 'disable' &&
        u.searchParams.get('ssl') !== '0',
      channelBinding: u.searchParams.get('channel_binding') === 'require',
    };
  } catch {
    return null;
  }
}

function buildNeonPool(
  rawUrl: string,
  mode: 'strict' | 'compat' = 'strict'
): pg.Pool {
  const isServerless = Boolean(
    process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
  );

  if (mode === 'compat') {
    // Compatibility TLS handshake: strip sslmode/channel_binding query overrides so node-postgres TLS works across all OpenSSL builds
    let compatUrl = rawUrl;
    try {
      const parsed = new URL(rawUrl);
      parsed.searchParams.delete('channel_binding');
      parsed.searchParams.delete('sslmode');
      compatUrl = parsed.toString();
    } catch {
      compatUrl = rawUrl
        .replace(/([?&])channel_binding=[^&]*&?/gi, '$1')
        .replace(/([?&])sslmode=[^&]*&?/gi, '$1')
        .replace(/[?&]$/, '');
    }
    return new Pool({
      connectionString: compatUrl,
      ssl: { rejectUnauthorized: false },
      max: isServerless ? 3 : 10,
      idleTimeoutMillis: isServerless ? 10000 : 30000,
      connectionTimeoutMillis: 9000,
    });
  }

  const normalizedUrl = rawUrl.replace(
    /sslmode=require\b/i,
    'sslmode=verify-full'
  );
  const useChannelBinding = /channel_binding=require/i.test(rawUrl);

  return new Pool({
    connectionString: normalizedUrl,
    ssl: { rejectUnauthorized: true },
    // Required by node-postgres (`pg`) when Neon enforces channel_binding=require (SCRAM-SHA-256-PLUS)
    ...({ enableChannelBinding: useChannelBinding } as Record<string, unknown>),
    max: isServerless ? 3 : 10,
    idleTimeoutMillis: isServerless ? 10000 : 30000,
    connectionTimeoutMillis: 8000,
  });
}

export function getNeonSchemaSql(): string {
  try {
    const sqlPath = path.resolve(process.cwd(), 'db/neon-schema.sql');
    if (fs.existsSync(sqlPath)) {
      const diskSql = fs.readFileSync(sqlPath, 'utf-8');
      if (diskSql.trim()) return diskSql;
    }
  } catch {
    // Ignore filesystem errors in read-only / bundled serverless environments
  }
  return NEON_SCHEMA_SQL;
}

export function getDatabaseStatus(): DatabaseStatusInfo {
  const rawUrl = resolveDatabaseUrl();
  const meta = parseSafePgMeta(rawUrl);
  return {
    configuredProvider: meta ? 'neon-postgresql' : 'sqlite-local',
    activeEngine,
    host: meta?.host ?? null,
    database:
      meta?.database ??
      (backendDriver === 'memory' ? 'memory-serverless' : 'vccloset.sqlite'),
    user: meta?.user ?? null,
    sslEnabled: meta?.sslEnabled ?? false,
    channelBinding: meta?.channelBinding ?? false,
    connectedToNeon: activeEngine === 'postgresql',
    fallbackReason,
    lastCheckedAt,
  };
}

export async function initDatabase(): Promise<DatabaseStatusInfo> {
  const rawUrl = resolveDatabaseUrl();
  lastCheckedAt = new Date().toISOString();

  if (rawUrl && /^postgres(ql)?:\/\//i.test(rawUrl)) {
    try {
      if (pgPool) {
        await pgPool.end().catch(() => {});
        pgPool = null;
      }
      try {
        pgPool = buildNeonPool(rawUrl, 'strict');
        await pgPool.query('SELECT 1');
      } catch (strictErr) {
        // Retry once with standard TLS compatibility mode (handles OpenSSL / channel_binding nuances on serverless runtimes)
        if (pgPool) {
          await pgPool.end().catch(() => {});
          pgPool = null;
        }
        console.warn(
          '⚠️ Handshake estrito falhou, tentando modo TLS compatível com Neon:',
          strictErr instanceof Error ? strictErr.message : String(strictErr)
        );
        pgPool = buildNeonPool(rawUrl, 'compat');
        await pgPool.query('SELECT 1');
      }

      await initPostgresSchemaAndSeed(pgPool);
      activeEngine = 'postgresql';
      backendDriver = 'postgresql';
      fallbackReason = null;
      console.log('🐘 Conectado ao banco Neon PostgreSQL com sucesso!');
      return getDatabaseStatus();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      fallbackReason = `Conexão PostgreSQL indisponível (${msg}). Fallback local ativado automaticamente para manter a loja online; verifique DATABASE_URL nas variáveis de ambiente.`;
      console.warn('⚠️ Neon PostgreSQL indisponível neste ambiente:', msg);
      if (pgPool) {
        await pgPool.end().catch(() => {});
        pgPool = null;
      }
    }
  } else {
    fallbackReason =
      'DATABASE_URL PostgreSQL não definida neste ambiente; usando armazenamento local de contingência.';
  }

  await initSqliteFallback();
  activeEngine = 'sqlite-fallback';
  return getDatabaseStatus();
}

export async function retryNeonConnection(): Promise<DatabaseStatusInfo> {
  return initDatabase();
}

// =============================================================================
// POSTGRESQL (NEON) SCHEMA & INITIAL SEED
// =============================================================================

async function initPostgresSchemaAndSeed(pool: pg.Pool): Promise<void> {
  const schemaSql = getNeonSchemaSql();
  if (schemaSql) {
    await pool.query(schemaSql);
  }

  // Seed initial catalog if products table is empty
  const countRes = await pool.query<{ c: string }>(
    'SELECT COUNT(*)::text AS c FROM products'
  );
  if (Number(countRes.rows[0]?.c || 0) === 0) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      for (const p of PRODUCTS) {
        const slugClean = p.slug.replace(/\s+/g, '-').toLowerCase();
        await client.query(
          `INSERT INTO products (
            id, slug, name, subtitle, category, category_label,
            price, original_price, image, colors_json,
            fabric, fit_notes, model_info, care_json,
            rating, review_count, is_new, is_best_seller, is_limited, is_active
          ) VALUES (
            $1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11,$12,$13,$14::jsonb,$15,$16,$17,$18,$19,TRUE
          ) ON CONFLICT (id) DO NOTHING`,
          [
            p.id,
            slugClean,
            p.name,
            p.subtitle,
            p.category,
            CATEGORY_LABELS[p.category] || p.categoryLabel,
            p.price,
            p.originalPrice ?? null,
            p.image,
            JSON.stringify(p.colors),
            p.fabric,
            p.fitNotes,
            p.modelInfo,
            JSON.stringify(p.careInstructions),
            p.rating,
            p.reviewCount,
            Boolean(p.isNew),
            Boolean(p.isBestSeller),
            Boolean(p.isLimited),
          ]
        );

        const stockMap = INITIAL_STOCK_BY_PRODUCT[p.id] || {
          PP: 3,
          P: 6,
          M: 8,
          G: 5,
          GG: 2,
        };
        for (const sz of ALL_SIZES) {
          await client.query(
            `INSERT INTO product_inventory (product_id, size, stock)
             VALUES ($1, $2, $3)
             ON CONFLICT (product_id, size) DO NOTHING`,
            [p.id, sz, stockMap[sz] ?? 0]
          );
        }
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  // Admin bootstrap: ONLY from ADMIN_EMAIL/ADMIN_PASSWORD env, and only when
  // the admins table is empty. No default credential is ever created.
  const admRes = await pool.query<{ c: string }>(
    'SELECT COUNT(*)::text AS c FROM admins'
  );
  if (Number(admRes.rows[0]?.c || 0) === 0) {
    const seed = readAdminSeedFromEnv();
    if (seed) {
      await pool.query(
        `INSERT INTO admins (name, email, password_hash, role)
         VALUES ($1, $2, $3, $4) ON CONFLICT (email) DO NOTHING`,
        [seed.name, seed.email, bcrypt.hashSync(seed.password, 10), 'administradora']
      );
    } else {
      console.warn(
        '⚠️ Nenhum admin cadastrado e ADMIN_EMAIL/ADMIN_PASSWORD não definidos: painel sem acesso até rodar o seed (npm run seed:admin).'
      );
    }
  }

  // Seed initial sample orders if empty so customer tracking & admin are populated out of the box
  const ordRes = await pool.query<{ c: string }>(
    'SELECT COUNT(*)::text AS c FROM orders'
  );
  if (
    process.env.SEED_SAMPLE_DATA === '1' &&
    Number(ordRes.rows[0]?.c || 0) === 0 &&
    PRODUCTS.length >= 2
  ) {
    const p1 = PRODUCTS[0];
    const p2 = PRODUCTS[1];
    await pool.query(
      `INSERT INTO orders (
        id, customer_name, customer_phone, customer_email, customer_cpf,
        customer_cep, customer_address, payment_method, shipping_method,
        shipping_cost, subtotal, discount_amount, coupon_code, total,
        status, tracking_code, notes, created_at, updated_at
      ) VALUES
        ('VC-8421', 'Mariana Alves', '(77) 99912-3456', 'mariana.alves@email.com', '12345678900',
         '45700-000', 'Av. Cinquentenário, 410, Centro — Itapetinga/BA', 'pix', 'SEDEX Expresso com Seguro',
         0, $1, 0, NULL, $2, 'enviado', 'BR849201735BR', 'Embalagem presenteável com aroma exclusivo VC Closet.', NOW() - INTERVAL '2 days', NOW() - INTERVAL '6 hours'),
        ('VC-7910', 'Mariana Alves', '(77) 99912-3456', 'mariana.alves@email.com', '12345678900',
         '45700-000', 'Av. Cinquentenário, 410, Centro — Itapetinga/BA', 'cartao', 'Entrega Padrão (Frete Grátis)',
         0, $3, 0, 'BEMVINDA10', $4, 'entregue', 'BR712049812BR', NULL, NOW() - INTERVAL '18 days', NOW() - INTERVAL '12 days')
      ON CONFLICT (id) DO NOTHING`,
      [
        p1.price,
        Number((p1.price * 0.95).toFixed(2)),
        p2.price,
        Number((p2.price * 0.9).toFixed(2)),
      ]
    );
    await pool.query(
      `INSERT INTO order_items (order_id, product_id, product_name, product_image, size, color_name, unit_price, quantity)
       VALUES
         ('VC-8421', $1, $2, $3, 'M', $4, $5, 1),
         ('VC-7910', $6, $7, $8, 'P', $9, $10, 1)`,
      [
        p1.id,
        p1.name,
        p1.image,
        p1.colors[0]?.name || 'Padrão',
        p1.price,
        p2.id,
        p2.name,
        p2.image,
        p2.colors[0]?.name || 'Padrão',
        p2.price,
      ]
    );
  }
}

// =============================================================================
// SQLITE LOCAL MIRROR INITIALIZATION (FALLBACK FOR ISOLATED PREVIEW SANDBOX)
// =============================================================================

function getSqlite(): SqliteDbLike {
  if (!sqliteDb) {
    throw new Error('SQLite engine not initialized');
  }
  return sqliteDb;
}

function resolveWritableSqlitePath(): string {
  const isServerless = Boolean(
    process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
  );
  if (isServerless) {
    return path.join(os.tmpdir(), 'vccloset.sqlite');
  }
  try {
    const dataDir = path.resolve(process.cwd(), 'data');
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    fs.accessSync(dataDir, fs.constants.W_OK);
    return path.join(dataDir, 'vccloset.sqlite');
  } catch {
    return path.join(os.tmpdir(), 'vccloset.sqlite');
  }
}

async function initSqliteFallback(): Promise<void> {
  if (sqliteDb) {
    backendDriver = 'sqlite';
    return;
  }

  try {
    // Dynamic import avoids top-level ERR_UNKNOWN_BUILTIN_MODULE on Node < 22.5 (e.g. Vercel Node 20.x)
    const sqliteModuleName = 'node' + ':sqlite';
    const sqliteMod = (await import(sqliteModuleName)) as {
      DatabaseSync: new (filename: string) => SqliteDbLike;
    };
    const dbFilePath = resolveWritableSqlitePath();
    sqliteDb = new sqliteMod.DatabaseSync(dbFilePath);
    backendDriver = 'sqlite';
  } catch (err) {
    console.warn(
      'ℹ️ node:sqlite indisponível neste runtime Node; ativando memStore em memória:',
      err instanceof Error ? err.message : String(err)
    );
    sqliteDb = null;
    backendDriver = 'memory';
    return;
  }
  sqliteDb.exec('PRAGMA journal_mode = WAL;');
  sqliteDb.exec('PRAGMA foreign_keys = ON;');

  sqliteDb.exec(`
    CREATE TABLE IF NOT EXISTS admins (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'gerente',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS products (
      id TEXT PRIMARY KEY,
      slug TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      subtitle TEXT NOT NULL,
      category TEXT NOT NULL,
      category_label TEXT NOT NULL,
      price REAL NOT NULL,
      original_price REAL,
      image TEXT NOT NULL,
      colors_json TEXT NOT NULL,
      fabric TEXT NOT NULL,
      fit_notes TEXT NOT NULL,
      model_info TEXT NOT NULL,
      care_json TEXT NOT NULL,
      rating REAL NOT NULL DEFAULT 5.0,
      review_count INTEGER NOT NULL DEFAULT 1,
      is_new INTEGER NOT NULL DEFAULT 0,
      is_best_seller INTEGER NOT NULL DEFAULT 0,
      is_limited INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS product_inventory (
      product_id TEXT NOT NULL,
      size TEXT NOT NULL,
      stock INTEGER NOT NULL DEFAULT 0,
      PRIMARY KEY (product_id, size),
      FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS coupons (
      code TEXT PRIMARY KEY,
      discount_percent INTEGER NOT NULL,
      min_subtotal REAL NOT NULL DEFAULT 0,
      description TEXT NOT NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      usage_count INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS orders (
      id TEXT PRIMARY KEY,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      customer_email TEXT,
      customer_cep TEXT NOT NULL,
      customer_address TEXT NOT NULL,
      payment_method TEXT NOT NULL,
      shipping_method TEXT NOT NULL,
      shipping_cost REAL NOT NULL DEFAULT 0,
      subtotal REAL NOT NULL,
      discount_amount REAL NOT NULL DEFAULT 0,
      coupon_code TEXT,
      total REAL NOT NULL,
      status TEXT NOT NULL,
      tracking_code TEXT,
      notes TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS order_items (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_id TEXT NOT NULL,
      product_id TEXT NOT NULL,
      product_name TEXT NOT NULL,
      product_image TEXT NOT NULL,
      size TEXT NOT NULL,
      color_name TEXT NOT NULL,
      unit_price REAL NOT NULL,
      quantity INTEGER NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS restock_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id TEXT NOT NULL,
      product_name TEXT NOT NULL,
      size TEXT NOT NULL,
      customer_contact TEXT NOT NULL,
      notified INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS media_assets (
      id TEXT PRIMARY KEY,
      filename TEXT NOT NULL,
      mime_type TEXT NOT NULL,
      size_bytes INTEGER NOT NULL,
      width INTEGER,
      height INTEGER,
      provider TEXT NOT NULL DEFAULT 'neon-vault',
      public_url TEXT NOT NULL,
      binary_base64 TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS storage_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS exchange_requests (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL,
      customer_name TEXT NOT NULL,
      customer_contact TEXT NOT NULL,
      product_name TEXT NOT NULL,
      current_size TEXT NOT NULL,
      desired_size TEXT,
      request_type TEXT NOT NULL DEFAULT 'troca_tamanho',
      reason TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'solicitado',
      reverse_postage_code TEXT NOT NULL,
      created_at TEXT NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS payment_transactions (
      id TEXT PRIMARY KEY,
      order_id TEXT NOT NULL,
      gateway TEXT NOT NULL DEFAULT 'atelier-pix',
      external_id TEXT,
      method TEXT NOT NULL,
      amount REAL NOT NULL,
      installments INTEGER NOT NULL DEFAULT 1,
      status TEXT NOT NULL DEFAULT 'pending',
      pix_qr_base64 TEXT,
      pix_copy_paste TEXT,
      pix_expires_at TEXT,
      card_brand TEXT,
      card_last4 TEXT,
      auth_code TEXT,
      is_sandbox INTEGER NOT NULL DEFAULT 1,
      paid_at TEXT,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL,
      FOREIGN KEY (order_id) REFERENCES orders(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS webhook_events (
      id TEXT PRIMARY KEY,
      gateway TEXT NOT NULL,
      event_type TEXT NOT NULL,
      external_id TEXT,
      order_id TEXT,
      signature_valid INTEGER NOT NULL DEFAULT 1,
      processed_status TEXT NOT NULL,
      payload_json TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS payment_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );
  `);

  try {
    sqliteDb.exec(
      "ALTER TABLE products ADD COLUMN gallery_json TEXT NOT NULL DEFAULT '[]';"
    );
  } catch {
    // column already exists
  }

  try {
    sqliteDb.exec('ALTER TABLE orders ADD COLUMN customer_cpf TEXT;');
  } catch {
    // column already exists
  }

  const now = new Date().toISOString();
  const adminCount = sqliteDb
    .prepare('SELECT COUNT(*) as c FROM admins')
    .get() as { c: number };
  if (adminCount.c === 0) {
    const seed = readAdminSeedFromEnv();
    if (seed) {
      sqliteDb
        .prepare(
          `INSERT INTO admins (name, email, password_hash, role, created_at)
           VALUES (?, ?, ?, ?, ?)`
        )
        .run(
          seed.name,
          seed.email,
          bcrypt.hashSync(seed.password, 10),
          'administradora',
          now
        );
    } else {
      console.warn(
        '⚠️ Nenhum admin cadastrado e ADMIN_EMAIL/ADMIN_PASSWORD não definidos: painel sem acesso até rodar o seed (npm run seed:admin).'
      );
    }
  }

  const prodCount = sqliteDb
    .prepare('SELECT COUNT(*) as c FROM products')
    .get() as { c: number };
  if (prodCount.c === 0) {
    const insP = sqliteDb.prepare(`
      INSERT INTO products (
        id, slug, name, subtitle, category, category_label,
        price, original_price, image, colors_json,
        fabric, fit_notes, model_info, care_json,
        rating, review_count, is_new, is_best_seller, is_limited, is_active,
        created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    `);
    const insS = sqliteDb.prepare(
      'INSERT INTO product_inventory (product_id, size, stock) VALUES (?, ?, ?)'
    );
    sqliteDb.exec('BEGIN');
    for (const p of PRODUCTS) {
      insP.run(
        p.id,
        p.slug.replace(/\s+/g, '-').toLowerCase(),
        p.name,
        p.subtitle,
        p.category,
        CATEGORY_LABELS[p.category] || p.categoryLabel,
        p.price,
        p.originalPrice ?? null,
        p.image,
        JSON.stringify(p.colors),
        p.fabric,
        p.fitNotes,
        p.modelInfo,
        JSON.stringify(p.careInstructions),
        p.rating,
        p.reviewCount,
        p.isNew ? 1 : 0,
        p.isBestSeller ? 1 : 0,
        p.isLimited ? 1 : 0,
        now,
        now
      );
      const stockMap = INITIAL_STOCK_BY_PRODUCT[p.id] || {
        PP: 3,
        P: 6,
        M: 8,
        G: 5,
        GG: 2,
      };
      for (const sz of ALL_SIZES) {
        insS.run(p.id, sz, stockMap[sz] ?? 0);
      }
    }
    sqliteDb.exec('COMMIT');
  }

  const coupCount = sqliteDb
    .prepare('SELECT COUNT(*) as c FROM coupons')
    .get() as { c: number };
  if (coupCount.c === 0) {
    const insC = sqliteDb.prepare(`
      INSERT INTO coupons (code, discount_percent, min_subtotal, description, is_active, usage_count, created_at)
      VALUES (?, ?, ?, ?, 1, ?, ?)
    `);
    insC.run('BEMVINDA10', 10, 0, '10% OFF de boas-vindas na primeira compra', 18, now);
    insC.run('ATELIER15', 15, 600, '15% OFF em compras acima de R$ 600', 9, now);
    insC.run('SOLARE20', 20, 950, '20% OFF VIP na Coleção Cápsula acima de R$ 950', 4, now);
  }

  // Ensure sample VIP customer orders exist so customer tracking works out-of-the-box
  const sampleCheck = sqliteDb
    .prepare("SELECT COUNT(*) as c FROM orders WHERE id = 'VC-8421'")
    .get() as { c: number };
  if (
    process.env.SEED_SAMPLE_DATA === '1' &&
    sampleCheck.c === 0 &&
    PRODUCTS.length >= 2
  ) {
    const p1 = PRODUCTS[0];
    const p2 = PRODUCTS[1];
    const twoDaysAgo = new Date(Date.now() - 2 * 86400 * 1000).toISOString();
    const sixHoursAgo = new Date(Date.now() - 6 * 3600 * 1000).toISOString();
    const eighteenDaysAgo = new Date(Date.now() - 18 * 86400 * 1000).toISOString();
    const twelveDaysAgo = new Date(Date.now() - 12 * 86400 * 1000).toISOString();

    const insO = sqliteDb.prepare(`
      INSERT OR IGNORE INTO orders (
        id, customer_name, customer_phone, customer_email, customer_cpf,
        customer_cep, customer_address, payment_method, shipping_method,
        shipping_cost, subtotal, discount_amount, coupon_code, total,
        status, tracking_code, notes, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);
    const insOI = sqliteDb.prepare(`
      INSERT INTO order_items (
        order_id, product_id, product_name, product_image, size, color_name, unit_price, quantity
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);

    insO.run(
      'VC-8421',
      'Mariana Alves',
      '(77) 99912-3456',
      'mariana.alves@email.com',
      '12345678900',
      '45700-000',
      'Av. Cinquentenário, 410, Centro — Itapetinga/BA',
      'pix',
      'SEDEX Expresso com Seguro',
      0,
      p1.price,
      0,
      null,
      Number((p1.price * 0.95).toFixed(2)),
      'enviado',
      'BR849201735BR',
      'Embalagem presenteável com aroma exclusivo VC Closet.',
      twoDaysAgo,
      sixHoursAgo
    );
    insOI.run(
      'VC-8421',
      p1.id,
      p1.name,
      p1.image,
      'M',
      p1.colors[0]?.name || 'Padrão',
      p1.price,
      1
    );

    insO.run(
      'VC-7910',
      'Mariana Alves',
      '(77) 99912-3456',
      'mariana.alves@email.com',
      '12345678900',
      '45700-000',
      'Av. Cinquentenário, 410, Centro — Itapetinga/BA',
      'cartao',
      'Entrega Padrão (Frete Grátis)',
      0,
      p2.price,
      Number((p2.price * 0.1).toFixed(2)),
      'BEMVINDA10',
      Number((p2.price * 0.9).toFixed(2)),
      'entregue',
      'BR712049812BR',
      null,
      eighteenDaysAgo,
      twelveDaysAgo
    );
    insOI.run(
      'VC-7910',
      p2.id,
      p2.name,
      p2.image,
      'P',
      p2.colors[0]?.name || 'Padrão',
      p2.price,
      1
    );
  }
}

// =============================================================================
// UNIFIED ASYNC REPOSITORY METHODS (POSTGRESQL PRIMARY + SQLITE FALLBACK)
// =============================================================================

export async function findAdminByEmail(email: string): Promise<{
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: string;
} | null> {
  if (activeEngine === 'postgresql' && pgPool) {
    const res = await pgPool.query(
      'SELECT id, name, email, password_hash, role FROM admins WHERE LOWER(email) = LOWER($1) LIMIT 1',
      [email.trim()]
    );
    return res.rows[0] || null;
  }
  if (backendDriver === 'memory' || !sqliteDb) {
    return memStore.findAdmin(email);
  }

  const row = getSqlite()
    .prepare(
      'SELECT id, name, email, password_hash, role FROM admins WHERE LOWER(email) = LOWER(?)'
    )
    .get(email.trim()) as
    | {
        id: number;
        name: string;
        email: string;
        password_hash: string;
        role: string;
      }
    | undefined;
  return row || null;
}

// Manual admin seed / password rotation (npm run seed:admin).
// Creates the ADMIN_EMAIL admin or resets its password hash. Never prints
// the password. Existing admins with other e-mails are left untouched:
// delete the old default account in the database if it still exists.
export async function upsertAdminFromEnv(): Promise<{
  email: string;
  engine: string;
}> {
  const seed = readAdminSeedFromEnv();
  if (!seed) {
    throw new Error(
      'Defina ADMIN_EMAIL e ADMIN_PASSWORD no ambiente para criar/rotacionar o admin.'
    );
  }
  const passwordHash = bcrypt.hashSync(seed.password, 10);
  if (activeEngine === 'postgresql' && pgPool) {
    await pgPool.query(
      `INSERT INTO admins (name, email, password_hash, role)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (email) DO UPDATE
         SET name = EXCLUDED.name,
             password_hash = EXCLUDED.password_hash,
             role = EXCLUDED.role`,
      [seed.name, seed.email, passwordHash, 'administradora']
    );
    return { email: seed.email, engine: 'postgresql' };
  }
  if (backendDriver === 'memory' || !sqliteDb) {
    memStore.upsertAdmin(seed);
    return { email: seed.email, engine: 'memory' };
  }
  getSqlite()
    .prepare(
      `INSERT INTO admins (name, email, password_hash, role, created_at)
       VALUES (?, ?, ?, ?, ?)
       ON CONFLICT(email) DO UPDATE SET
         name = excluded.name,
         password_hash = excluded.password_hash,
         role = excluded.role`
    )
    .run(
      seed.name,
      seed.email,
      passwordHash,
      'administradora',
      new Date().toISOString()
    );
  return { email: seed.email, engine: 'sqlite' };
}

function mapProductRecord(
  row: {
    id: string;
    slug: string;
    name: string;
    subtitle: string;
    category: Exclude<CategorySlug, 'todos'>;
    category_label: string;
    price: number | string;
    original_price: number | string | null;
    image: string;
    gallery_json?: string | string[] | null;
    colors_json: string | ColorVariant[];
    fabric: string;
    fit_notes: string;
    model_info: string;
    care_json: string | string[];
    rating: number | string;
    review_count: number;
    is_new: boolean | number;
    is_best_seller: boolean | number;
    is_limited: boolean | number;
    is_active: boolean | number;
  },
  stockBySize: Record<SizeCode, number>
): Product {
  const colors: ColorVariant[] =
    typeof row.colors_json === 'string'
      ? JSON.parse(row.colors_json || '[]')
      : row.colors_json || [];
  const care: string[] =
    typeof row.care_json === 'string'
      ? JSON.parse(row.care_json || '[]')
      : row.care_json || [];
  const rawGallery: string[] =
    typeof row.gallery_json === 'string'
      ? JSON.parse(row.gallery_json || '[]')
      : Array.isArray(row.gallery_json)
      ? row.gallery_json
      : [];
  const gallery = Array.from(new Set([row.image, ...rawGallery].filter(Boolean)));

  const outOfStockSizes = ALL_SIZES.filter((sz) => (stockBySize[sz] ?? 0) <= 0);
  const totalStock = ALL_SIZES.reduce(
    (sum, sz) => sum + Math.max(0, stockBySize[sz] ?? 0),
    0
  );

  return {
    id: row.id,
    slug: row.slug,
    name: row.name,
    subtitle: row.subtitle,
    category: row.category,
    categoryLabel: row.category_label,
    price: Number(row.price),
    originalPrice:
      row.original_price !== null && row.original_price !== undefined
        ? Number(row.original_price)
        : undefined,
    image: row.image,
    gallery,
    colors,
    sizes: ALL_SIZES,
    outOfStockSizes,
    stockBySize,
    totalStock,
    fabric: row.fabric,
    fitNotes: row.fit_notes,
    modelInfo: row.model_info,
    careInstructions: care,
    rating: Number(row.rating),
    reviewCount: Number(row.review_count),
    isNew: Boolean(row.is_new),
    isBestSeller: Boolean(row.is_best_seller),
    isLimited: Boolean(row.is_limited),
    isActive: Boolean(row.is_active),
  };
}

export async function getAllProducts(onlyActive = false): Promise<Product[]> {
  if (activeEngine === 'postgresql' && pgPool) {
    const sql = onlyActive
      ? 'SELECT * FROM products WHERE is_active = TRUE ORDER BY created_at DESC, id ASC'
      : 'SELECT * FROM products ORDER BY created_at DESC, id ASC';
    const [prodRes, invRes] = await Promise.all([
      pgPool.query(sql),
      pgPool.query<{ product_id: string; size: SizeCode; stock: number }>(
        'SELECT product_id, size, stock FROM product_inventory'
      ),
    ]);

    const invMap = new Map<string, Record<SizeCode, number>>();
    for (const inv of invRes.rows) {
      const curr = invMap.get(inv.product_id) || {
        PP: 0,
        P: 0,
        M: 0,
        G: 0,
        GG: 0,
      };
      curr[inv.size] = Number(inv.stock);
      invMap.set(inv.product_id, curr);
    }

    return prodRes.rows.map((r) =>
      mapProductRecord(
        r,
        invMap.get(r.id) || { PP: 0, P: 0, M: 0, G: 0, GG: 0 }
      )
    );
  }
  if (backendDriver === 'memory' || !sqliteDb) {
    return memStore.getProducts(onlyActive);
  }

  const db = getSqlite();
  const query = onlyActive
    ? 'SELECT * FROM products WHERE is_active = 1 ORDER BY created_at DESC, id ASC'
    : 'SELECT * FROM products ORDER BY created_at DESC, id ASC';
  const rows = db.prepare(query).all() as unknown as Parameters<
    typeof mapProductRecord
  >[0][];
  const invRows = db
    .prepare('SELECT product_id, size, stock FROM product_inventory')
    .all() as unknown as { product_id: string; size: SizeCode; stock: number }[];

  const invMap = new Map<string, Record<SizeCode, number>>();
  for (const inv of invRows) {
    const curr = invMap.get(inv.product_id) || {
      PP: 0,
      P: 0,
      M: 0,
      G: 0,
      GG: 0,
    };
    curr[inv.size] = inv.stock;
    invMap.set(inv.product_id, curr);
  }

  return rows.map((r) =>
    mapProductRecord(
      r,
      invMap.get(r.id) || { PP: 0, P: 0, M: 0, G: 0, GG: 0 }
    )
  );
}

export async function createProductRecord(input: {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  category: Exclude<CategorySlug, 'todos'>;
  categoryLabel: string;
  price: number;
  originalPrice: number | null;
  image: string;
  gallery?: string[];
  colors: ColorVariant[];
  fabric: string;
  fitNotes: string;
  modelInfo: string;
  careInstructions: string[];
  isNew: boolean;
  isBestSeller: boolean;
  isLimited: boolean;
  isActive: boolean;
  stockBySize: Record<SizeCode, number>;
}): Promise<Product | undefined> {
  const now = new Date().toISOString();
  const gallery = Array.from(
    new Set([input.image, ...(input.gallery || [])].filter(Boolean))
  );

  if (activeEngine === 'postgresql' && pgPool) {
    const client = await pgPool.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        `INSERT INTO products (
          id, slug, name, subtitle, category, category_label,
          price, original_price, image, gallery_json, colors_json,
          fabric, fit_notes, model_info, care_json,
          rating, review_count, is_new, is_best_seller, is_limited, is_active,
          created_at, updated_at
        ) VALUES (
          $1,$2,$3,$4,$5,$6,$7,$8,$9,$10::jsonb,$11::jsonb,$12,$13,$14,$15::jsonb,5.0,1,$16,$17,$18,$19,NOW(),NOW()
        )`,
        [
          input.id,
          input.slug,
          input.name,
          input.subtitle,
          input.category,
          input.categoryLabel,
          input.price,
          input.originalPrice,
          input.image,
          JSON.stringify(gallery),
          JSON.stringify(input.colors),
          input.fabric,
          input.fitNotes,
          input.modelInfo,
          JSON.stringify(input.careInstructions),
          input.isNew,
          input.isBestSeller,
          input.isLimited,
          input.isActive,
        ]
      );

      for (const sz of ALL_SIZES) {
        await client.query(
          'INSERT INTO product_inventory (product_id, size, stock) VALUES ($1, $2, $3)',
          [input.id, sz, Math.max(0, Number(input.stockBySize[sz] ?? 0))]
        );
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } else if (backendDriver === 'memory' || !sqliteDb) {
    return memStore.createProduct(input);
  } else {
    const db = getSqlite();
    db.exec('BEGIN');
    try {
      db.prepare(`
        INSERT INTO products (
          id, slug, name, subtitle, category, category_label,
          price, original_price, image, gallery_json, colors_json,
          fabric, fit_notes, model_info, care_json,
          rating, review_count, is_new, is_best_seller, is_limited, is_active,
          created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 5.0, 1, ?, ?, ?, ?, ?, ?)
      `).run(
        input.id,
        input.slug,
        input.name,
        input.subtitle,
        input.category,
        input.categoryLabel,
        input.price,
        input.originalPrice,
        input.image,
        JSON.stringify(gallery),
        JSON.stringify(input.colors),
        input.fabric,
        input.fitNotes,
        input.modelInfo,
        JSON.stringify(input.careInstructions),
        input.isNew ? 1 : 0,
        input.isBestSeller ? 1 : 0,
        input.isLimited ? 1 : 0,
        input.isActive ? 1 : 0,
        now,
        now
      );

      const ins = db.prepare(
        'INSERT INTO product_inventory (product_id, size, stock) VALUES (?, ?, ?)'
      );
      for (const sz of ALL_SIZES) {
        ins.run(input.id, sz, Math.max(0, Number(input.stockBySize[sz] ?? 0)));
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  const all = await getAllProducts(false);
  return all.find((p) => p.id === input.id);
}

export async function updateProductRecord(
  id: string,
  input: {
    name: string;
    subtitle: string;
    category: Exclude<CategorySlug, 'todos'>;
    categoryLabel: string;
    price: number;
    originalPrice: number | null;
    image: string;
    gallery?: string[];
    colors: ColorVariant[];
    fabric: string;
    fitNotes: string;
    modelInfo: string;
    isNew: boolean;
    isBestSeller: boolean;
    isLimited: boolean;
    isActive: boolean;
    stockBySize?: Record<SizeCode, number>;
  }
): Promise<Product | undefined> {
  const gallery = Array.from(
    new Set([input.image, ...(input.gallery || [])].filter(Boolean))
  );

  if (activeEngine === 'postgresql' && pgPool) {
    const client = await pgPool.connect();
    try {
      await client.query('BEGIN');
      await client.query(
        `UPDATE products SET
          name = $1, subtitle = $2, category = $3, category_label = $4,
          price = $5, original_price = $6, image = $7, gallery_json = $8::jsonb, colors_json = $9::jsonb,
          fabric = $10, fit_notes = $11, model_info = $12,
          is_new = $13, is_best_seller = $14, is_limited = $15, is_active = $16,
          updated_at = NOW()
        WHERE id = $17`,
        [
          input.name,
          input.subtitle,
          input.category,
          input.categoryLabel,
          input.price,
          input.originalPrice,
          input.image,
          JSON.stringify(gallery),
          JSON.stringify(input.colors),
          input.fabric,
          input.fitNotes,
          input.modelInfo,
          input.isNew,
          input.isBestSeller,
          input.isLimited,
          input.isActive,
          id,
        ]
      );

      if (input.stockBySize) {
        for (const sz of ALL_SIZES) {
          await client.query(
            `INSERT INTO product_inventory (product_id, size, stock)
             VALUES ($1, $2, $3)
             ON CONFLICT (product_id, size) DO UPDATE SET stock = EXCLUDED.stock`,
            [id, sz, Math.max(0, Number(input.stockBySize[sz] ?? 0))]
          );
        }
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } else if (backendDriver === 'memory' || !sqliteDb) {
    return memStore.updateProduct(id, input);
  } else {
    const db = getSqlite();
    db.exec('BEGIN');
    try {
      db.prepare(`
        UPDATE products SET
          name = ?, subtitle = ?, category = ?, category_label = ?,
          price = ?, original_price = ?, image = ?, gallery_json = ?, colors_json = ?,
          fabric = ?, fit_notes = ?, model_info = ?,
          is_new = ?, is_best_seller = ?, is_limited = ?, is_active = ?,
          updated_at = ?
        WHERE id = ?
      `).run(
        input.name,
        input.subtitle,
        input.category,
        input.categoryLabel,
        input.price,
        input.originalPrice,
        input.image,
        JSON.stringify(gallery),
        JSON.stringify(input.colors),
        input.fabric,
        input.fitNotes,
        input.modelInfo,
        input.isNew ? 1 : 0,
        input.isBestSeller ? 1 : 0,
        input.isLimited ? 1 : 0,
        input.isActive ? 1 : 0,
        new Date().toISOString(),
        id
      );

      if (input.stockBySize) {
        const up = db.prepare(`
          INSERT INTO product_inventory (product_id, size, stock)
          VALUES (?, ?, ?)
          ON CONFLICT(product_id, size) DO UPDATE SET stock = excluded.stock
        `);
        for (const sz of ALL_SIZES) {
          up.run(id, sz, Math.max(0, Number(input.stockBySize[sz] ?? 0)));
        }
      }
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  const all = await getAllProducts(false);
  return all.find((p) => p.id === id);
}

export async function updateProductInventoryRecord(
  id: string,
  stockBySize: Record<SizeCode, number>
): Promise<Product | undefined> {
  if (activeEngine === 'postgresql' && pgPool) {
    const client = await pgPool.connect();
    try {
      await client.query('BEGIN');
      for (const sz of ALL_SIZES) {
        await client.query(
          `INSERT INTO product_inventory (product_id, size, stock)
           VALUES ($1, $2, $3)
           ON CONFLICT (product_id, size) DO UPDATE SET stock = EXCLUDED.stock`,
          [id, sz, Math.max(0, Number(stockBySize[sz] ?? 0))]
        );
      }
      await client.query(
        'UPDATE products SET updated_at = NOW() WHERE id = $1',
        [id]
      );
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } else if (backendDriver === 'memory' || !sqliteDb) {
    return memStore.updateInventory(id, stockBySize);
  } else {
    const db = getSqlite();
    db.exec('BEGIN');
    try {
      const up = db.prepare(`
        INSERT INTO product_inventory (product_id, size, stock)
        VALUES (?, ?, ?)
        ON CONFLICT(product_id, size) DO UPDATE SET stock = excluded.stock
      `);
      for (const sz of ALL_SIZES) {
        up.run(id, sz, Math.max(0, Number(stockBySize[sz] ?? 0)));
      }
      db.prepare('UPDATE products SET updated_at = ? WHERE id = ?').run(
        new Date().toISOString(),
        id
      );
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  const all = await getAllProducts(false);
  return all.find((p) => p.id === id);
}

export async function toggleProductActiveRecord(
  id: string
): Promise<Product | undefined> {
  if (activeEngine === 'postgresql' && pgPool) {
    await pgPool.query(
      'UPDATE products SET is_active = NOT is_active, updated_at = NOW() WHERE id = $1',
      [id]
    );
  } else if (backendDriver === 'memory' || !sqliteDb) {
    return memStore.toggleProductActive(id);
  } else {
    getSqlite()
      .prepare(
        'UPDATE products SET is_active = CASE WHEN is_active = 1 THEN 0 ELSE 1 END, updated_at = ? WHERE id = ?'
      )
      .run(new Date().toISOString(), id);
  }
  const all = await getAllProducts(false);
  return all.find((p) => p.id === id);
}

export async function deleteProductRecord(id: string): Promise<void> {
  if (activeEngine === 'postgresql' && pgPool) {
    await pgPool.query('DELETE FROM products WHERE id = $1', [id]);
  } else if (backendDriver === 'memory' || !sqliteDb) {
    memStore.deleteProduct(id);
  } else {
    getSqlite().prepare('DELETE FROM products WHERE id = ?').run(id);
  }
}

export async function getCoupons(onlyActive = false): Promise<CouponItem[]> {
  if (activeEngine === 'postgresql' && pgPool) {
    const sql = onlyActive
      ? 'SELECT * FROM coupons WHERE is_active = TRUE ORDER BY created_at DESC'
      : 'SELECT * FROM coupons ORDER BY created_at DESC';
    const res = await pgPool.query(sql);
    return res.rows.map((r) => ({
      code: r.code,
      discountPercent: Number(r.discount_percent),
      minSubtotal: Number(r.min_subtotal),
      description: r.description,
      isActive: Boolean(r.is_active),
      usageCount: Number(r.usage_count),
      createdAt:
        r.created_at instanceof Date
          ? r.created_at.toISOString()
          : String(r.created_at),
    }));
  }
  if (backendDriver === 'memory' || !sqliteDb) {
    return memStore.getCoupons(onlyActive);
  }

  const sql = onlyActive
    ? 'SELECT * FROM coupons WHERE is_active = 1 ORDER BY created_at DESC'
    : 'SELECT * FROM coupons ORDER BY created_at DESC';
  const rows = getSqlite().prepare(sql).all() as unknown as {
    code: string;
    discount_percent: number;
    min_subtotal: number;
    description: string;
    is_active: number;
    usage_count: number;
    created_at: string;
  }[];
  return rows.map((r) => ({
    code: r.code,
    discountPercent: r.discount_percent,
    minSubtotal: r.min_subtotal,
    description: r.description,
    isActive: Boolean(r.is_active),
    usageCount: r.usage_count,
    createdAt: r.created_at,
  }));
}

export async function createCouponRecord(input: {
  code: string;
  discountPercent: number;
  minSubtotal: number;
  description: string;
}): Promise<CouponItem[]> {
  if (activeEngine === 'postgresql' && pgPool) {
    await pgPool.query(
      `INSERT INTO coupons (code, discount_percent, min_subtotal, description, is_active, usage_count, created_at)
       VALUES ($1, $2, $3, $4, TRUE, 0, NOW())`,
      [input.code, input.discountPercent, input.minSubtotal, input.description]
    );
  } else if (backendDriver === 'memory' || !sqliteDb) {
    return memStore.createCoupon(input);
  } else {
    getSqlite()
      .prepare(`
        INSERT INTO coupons (code, discount_percent, min_subtotal, description, is_active, usage_count, created_at)
        VALUES (?, ?, ?, ?, 1, 0, ?)
      `)
      .run(
        input.code,
        input.discountPercent,
        input.minSubtotal,
        input.description,
        new Date().toISOString()
      );
  }
  return getCoupons(false);
}

export async function toggleCouponRecord(code: string): Promise<CouponItem[]> {
  if (activeEngine === 'postgresql' && pgPool) {
    await pgPool.query(
      'UPDATE coupons SET is_active = NOT is_active WHERE code = $1',
      [code.toUpperCase()]
    );
  } else if (backendDriver === 'memory' || !sqliteDb) {
    return memStore.toggleCoupon(code);
  } else {
    getSqlite()
      .prepare(
        'UPDATE coupons SET is_active = CASE WHEN is_active = 1 THEN 0 ELSE 1 END WHERE code = ?'
      )
      .run(code.toUpperCase());
  }
  return getCoupons(false);
}

export async function deleteCouponRecord(code: string): Promise<CouponItem[]> {
  if (activeEngine === 'postgresql' && pgPool) {
    await pgPool.query('DELETE FROM coupons WHERE code = $1', [
      code.toUpperCase(),
    ]);
  } else if (backendDriver === 'memory' || !sqliteDb) {
    return memStore.deleteCoupon(code);
  } else {
    getSqlite()
      .prepare('DELETE FROM coupons WHERE code = ?')
      .run(code.toUpperCase());
  }
  return getCoupons(false);
}

function buildTrackingEnrichment(order: {
  status: OrderStatus;
  paymentMethod: 'pix' | 'cartao';
  shippingMethod: string;
  trackingCode?: string | null;
  customerAddress: string;
  createdAt: string;
  updatedAt: string;
}): { trackingSteps: TrackingStepDTO[]; estimatedDelivery: string } {
  const createdMs = Date.parse(order.createdAt) || Date.now();
  const updatedMs = Date.parse(order.updatedAt) || createdMs;

  const isExpress = order.shippingMethod.toLowerCase().includes('sedex');
  const etaDays = isExpress ? 3 : 6;
  const etaDate = new Date(createdMs + etaDays * 86400 * 1000);
  const estimatedDelivery = etaDate.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  const fmtTime = (ms: number) =>
    new Date(ms).toLocaleString('pt-BR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });

  if (order.status === 'cancelado') {
    return {
      estimatedDelivery: 'Pedido cancelado',
      trackingSteps: [
        {
          key: 'recebido',
          title: 'Pedido Recebido',
          description: 'Registro inicial efetuado na plataforma.',
          location: 'Atelier VC Closet • Itapetinga/BA',
          timestamp: fmtTime(createdMs),
          state: 'completed',
        },
        {
          key: 'pagamento',
          title: 'Pedido Cancelado / Estornado',
          description:
            'As peças retornaram automaticamente ao estoque disponível.',
          location: 'Central Financeira VC Closet',
          timestamp: fmtTime(updatedMs),
          state: 'cancelled',
        },
      ],
    };
  }

  const rankMap: Record<Exclude<OrderStatus, 'cancelado'>, number> = {
    pendente: 0,
    pago: 1,
    separacao: 2,
    enviado: 3,
    entregue: 4,
  };
  const rank = rankMap[order.status];

  const stepState = (stepIdx: number): TrackingStepDTO['state'] => {
    if (rank > stepIdx) return 'completed';
    if (rank === stepIdx) return rank === 4 ? 'completed' : 'current';
    return 'upcoming';
  };

  const steps: TrackingStepDTO[] = [
    {
      key: 'recebido',
      title: 'Pedido Recebido',
      description: 'Reserva imediata da sua numeração no estoque.',
      location: 'Loja Oficial VC Closet',
      timestamp: fmtTime(createdMs),
      state: stepState(0),
    },
    {
      key: 'pagamento',
      title:
        order.paymentMethod === 'pix'
          ? 'Pagamento PIX Confirmado'
          : 'Confirmação de Pagamento',
      description:
        rank >= 1
          ? 'Pagamento aprovado com sucesso.'
          : 'Aguardando compensação do pagamento.',
      location: 'Gateway Seguro VC Closet',
      timestamp:
        rank >= 1 ? fmtTime(createdMs + 4 * 60 * 1000) : undefined,
      state: stepState(1),
    },
    {
      key: 'separacao',
      title: 'Curadoria & Embalagem no Atelier',
      description:
        'Conferência de acabamento, vaporização e caixa perfumada.',
      location: 'Centro de Distribuição • Itapetinga/BA',
      timestamp:
        rank >= 2 ? fmtTime(createdMs + 3 * 3600 * 1000) : undefined,
      state: stepState(2),
    },
    {
      key: 'transito',
      title: 'Em Trânsito para Você',
      description: order.trackingCode
        ? `${order.shippingMethod} • Objeto ${order.trackingCode} em rota.`
        : `Envio via ${order.shippingMethod}.`,
      location:
        rank >= 3 ? 'Unidade Logística Correios / Transportadora' : undefined,
      timestamp: rank >= 3 ? fmtTime(updatedMs) : undefined,
      state: stepState(3),
    },
    {
      key: 'entregue',
      title: 'Pedido Entregue',
      description: 'Entregue no endereço cadastrado. Aproveite sua peça!',
      location: order.customerAddress,
      timestamp: rank >= 4 ? fmtTime(updatedMs) : undefined,
      state: stepState(4),
    },
  ];

  return { trackingSteps: steps, estimatedDelivery };
}

function mapPaymentRow(r: Record<string, unknown>): PaymentTransactionDTO {
  const toIso = (val: unknown): string | null => {
    if (!val) return null;
    if (val instanceof Date) return val.toISOString();
    return String(val);
  };

  return {
    id: String(r.id),
    orderId: String(r.order_id),
    gateway: String(r.gateway || 'atelier-pix') as PaymentGatewayProvider,
    externalId: r.external_id ? String(r.external_id) : null,
    method: String(r.method) as 'pix' | 'cartao',
    amount: Number(r.amount),
    installments: Number(r.installments || 1),
    status: String(r.status || 'pending') as PaymentTransactionStatus,
    pixQrCodeBase64: r.pix_qr_base64 ? String(r.pix_qr_base64) : null,
    pixCopyPaste: r.pix_copy_paste ? String(r.pix_copy_paste) : null,
    pixExpiresAt: toIso(r.pix_expires_at),
    cardBrand: r.card_brand ? String(r.card_brand) : null,
    cardLast4: r.card_last4 ? String(r.card_last4) : null,
    authorizationCode: r.auth_code ? String(r.auth_code) : null,
    isSandbox: Boolean(r.is_sandbox),
    paidAt: toIso(r.paid_at),
    createdAt: toIso(r.created_at) || new Date().toISOString(),
  };
}

export async function getOrders(): Promise<OrderDTO[]> {
  if (activeEngine === 'postgresql' && pgPool) {
    const [ordRes, itemRes, exRes, payRes] = await Promise.all([
      pgPool.query('SELECT * FROM orders ORDER BY created_at DESC'),
      pgPool.query('SELECT * FROM order_items ORDER BY id ASC'),
      pgPool.query('SELECT * FROM exchange_requests ORDER BY created_at DESC'),
      pgPool.query(
        'SELECT * FROM payment_transactions ORDER BY created_at DESC'
      ),
    ]);

    const itemsMap = new Map<string, OrderItemDTO[]>();
    for (const i of itemRes.rows) {
      const list = itemsMap.get(i.order_id) || [];
      list.push({
        id: Number(i.id),
        productId: i.product_id,
        productName: i.product_name,
        productImage: i.product_image,
        size: i.size as SizeCode,
        colorName: i.color_name,
        unitPrice: Number(i.unit_price),
        quantity: Number(i.quantity),
      });
      itemsMap.set(i.order_id, list);
    }

    const exMap = new Map<string, ExchangeRequestDTO[]>();
    for (const ex of exRes.rows) {
      const list = exMap.get(ex.order_id) || [];
      list.push({
        id: ex.id,
        orderId: ex.order_id,
        customerName: ex.customer_name,
        customerContact: ex.customer_contact,
        productName: ex.product_name,
        currentSize: ex.current_size as SizeCode,
        desiredSize: (ex.desired_size as SizeCode) || null,
        requestType: ex.request_type as 'troca_tamanho' | 'devolucao',
        reason: ex.reason,
        status: ex.status as 'solicitado' | 'aprovado' | 'concluido',
        reversePostageCode: ex.reverse_postage_code,
        createdAt:
          ex.created_at instanceof Date
            ? ex.created_at.toISOString()
            : String(ex.created_at),
      });
      exMap.set(ex.order_id, list);
    }

    const payMap = new Map<string, PaymentTransactionDTO>();
    for (const p of payRes.rows) {
      const oid = String(p.order_id);
      if (!payMap.has(oid)) {
        payMap.set(oid, mapPaymentRow(p as Record<string, unknown>));
      }
    }

    return ordRes.rows.map((o) => {
      const createdAt =
        o.created_at instanceof Date
          ? o.created_at.toISOString()
          : String(o.created_at);
      const updatedAt =
        o.updated_at instanceof Date
          ? o.updated_at.toISOString()
          : String(o.updated_at);
      const enrichment = buildTrackingEnrichment({
        status: o.status as OrderStatus,
        paymentMethod: o.payment_method,
        shippingMethod: o.shipping_method,
        trackingCode: o.tracking_code,
        customerAddress: o.customer_address,
        createdAt,
        updatedAt,
      });

      return {
        id: o.id,
        customerName: o.customer_name,
        customerPhone: o.customer_phone,
        customerEmail: o.customer_email ?? undefined,
        customerCpf: o.customer_cpf ?? undefined,
        customerCep: o.customer_cep,
        customerAddress: o.customer_address,
        paymentMethod: o.payment_method,
        shippingMethod: o.shipping_method,
        shippingCost: Number(o.shipping_cost),
        subtotal: Number(o.subtotal),
        discountAmount: Number(o.discount_amount),
        couponCode: o.coupon_code,
        total: Number(o.total),
        status: o.status as OrderStatus,
        trackingCode: o.tracking_code,
        notes: o.notes,
        createdAt,
        updatedAt,
        items: itemsMap.get(o.id) || [],
        exchangeRequests: exMap.get(o.id) || [],
        payment: payMap.get(o.id) || null,
        ...enrichment,
      };
    });
  }
  if (backendDriver === 'memory' || !sqliteDb) {
    return memStore.getRawOrders().map((o) => ({
      ...o,
      ...buildTrackingEnrichment({
        status: o.status,
        paymentMethod: o.paymentMethod,
        shippingMethod: o.shippingMethod,
        trackingCode: o.trackingCode,
        customerAddress: o.customerAddress,
        createdAt: o.createdAt,
        updatedAt: o.updatedAt,
      }),
    }));
  }

  const db = getSqlite();
  const orderRows = db
    .prepare('SELECT * FROM orders ORDER BY created_at DESC')
    .all() as unknown as Record<string, unknown>[];
  const itemRows = db
    .prepare('SELECT * FROM order_items ORDER BY id ASC')
    .all() as unknown as Record<string, unknown>[];
  const exRows = db
    .prepare('SELECT * FROM exchange_requests ORDER BY created_at DESC')
    .all() as unknown as Record<string, unknown>[];
  const payRows = db
    .prepare('SELECT * FROM payment_transactions ORDER BY created_at DESC')
    .all() as unknown as Record<string, unknown>[];

  const itemsMap = new Map<string, OrderItemDTO[]>();
  for (const i of itemRows) {
    const oid = String(i.order_id);
    const list = itemsMap.get(oid) || [];
    list.push({
      id: Number(i.id),
      productId: String(i.product_id),
      productName: String(i.product_name),
      productImage: String(i.product_image),
      size: String(i.size) as SizeCode,
      colorName: String(i.color_name),
      unitPrice: Number(i.unit_price),
      quantity: Number(i.quantity),
    });
    itemsMap.set(oid, list);
  }

  const exMap = new Map<string, ExchangeRequestDTO[]>();
  for (const ex of exRows) {
    const oid = String(ex.order_id);
    const list = exMap.get(oid) || [];
    list.push({
      id: String(ex.id),
      orderId: oid,
      customerName: String(ex.customer_name),
      customerContact: String(ex.customer_contact),
      productName: String(ex.product_name),
      currentSize: String(ex.current_size) as SizeCode,
      desiredSize: ex.desired_size ? (String(ex.desired_size) as SizeCode) : null,
      requestType: String(ex.request_type) as 'troca_tamanho' | 'devolucao',
      reason: String(ex.reason),
      status: String(ex.status) as 'solicitado' | 'aprovado' | 'concluido',
      reversePostageCode: String(ex.reverse_postage_code),
      createdAt: String(ex.created_at),
    });
    exMap.set(oid, list);
  }

  const payMap = new Map<string, PaymentTransactionDTO>();
  for (const p of payRows) {
    const oid = String(p.order_id);
    if (!payMap.has(oid)) {
      payMap.set(oid, mapPaymentRow(p));
    }
  }

  return orderRows.map((o) => {
    const createdAt = String(o.created_at);
    const updatedAt = String(o.updated_at);
    const status = String(o.status) as OrderStatus;
    const paymentMethod = String(o.payment_method) as 'pix' | 'cartao';
    const shippingMethod = String(o.shipping_method);
    const trackingCode = o.tracking_code ? String(o.tracking_code) : null;
    const customerAddress = String(o.customer_address);
    const enrichment = buildTrackingEnrichment({
      status,
      paymentMethod,
      shippingMethod,
      trackingCode,
      customerAddress,
      createdAt,
      updatedAt,
    });

    return {
      id: String(o.id),
      customerName: String(o.customer_name),
      customerPhone: String(o.customer_phone),
      customerEmail: o.customer_email ? String(o.customer_email) : undefined,
      customerCpf: o.customer_cpf ? String(o.customer_cpf) : undefined,
      customerCep: String(o.customer_cep),
      customerAddress,
      paymentMethod,
      shippingMethod,
      shippingCost: Number(o.shipping_cost),
      subtotal: Number(o.subtotal),
      discountAmount: Number(o.discount_amount),
      couponCode: o.coupon_code ? String(o.coupon_code) : null,
      total: Number(o.total),
      status,
      trackingCode,
      notes: o.notes ? String(o.notes) : null,
      createdAt,
      updatedAt,
      items: itemsMap.get(String(o.id)) || [],
      exchangeRequests: exMap.get(String(o.id)) || [],
      payment: payMap.get(String(o.id)) || null,
      ...enrichment,
    };
  });
}

export async function createOrderAtomic(payload: {
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  customerCpf?: string;
  customerCep: string;
  customerAddress: string;
  paymentMethod: 'pix' | 'cartao';
  shippingMethod: string;
  shippingCost: number;
  couponCode?: string | null;
  initialStatus?: OrderStatus;
  items: {
    productId: string;
    size: SizeCode;
    colorName: string;
    quantity: number;
  }[];
}): Promise<
  | { ok: true; order: OrderDTO }
  | { ok: false; status: number; error: string }
> {
  const orderId = `VC-${Math.floor(1000 + Math.random() * 9000)}`;
  const initialStatus: OrderStatus = payload.initialStatus || 'pendente';
  const cleanCpf = payload.customerCpf
    ? payload.customerCpf.replace(/\D/g, '').slice(0, 11) || null
    : null;

  if (activeEngine === 'postgresql' && pgPool) {
    const client = await pgPool.connect();
    try {
      await client.query('BEGIN');
      let subtotal = 0;
      const verified: OrderItemDTO[] = [];

      for (const item of payload.items) {
        const prodRes = await client.query(
          'SELECT id, name, image, price, is_active FROM products WHERE id = $1',
          [item.productId]
        );
        const prod = prodRes.rows[0];
        if (!prod || !prod.is_active) {
          await client.query('ROLLBACK');
          return {
            ok: false,
            status: 400,
            error: 'Uma das peças não está mais ativa.',
          };
        }

        const invRes = await client.query(
          'SELECT stock FROM product_inventory WHERE product_id = $1 AND size = $2 FOR UPDATE',
          [item.productId, item.size]
        );
        const currentStock = Number(invRes.rows[0]?.stock ?? 0);
        if (currentStock < item.quantity) {
          await client.query('ROLLBACK');
          return {
            ok: false,
            status: 409,
            error:
              currentStock === 0
                ? `Ops! "${prod.name}" no tamanho ${item.size} acabou de esgotar.`
                : `Restam apenas ${currentStock} un. de "${prod.name}" no tamanho ${item.size}.`,
          };
        }

        await client.query(
          'UPDATE product_inventory SET stock = stock - $1 WHERE product_id = $2 AND size = $3',
          [item.quantity, item.productId, item.size]
        );

        const unitPrice = Number(prod.price);
        subtotal += unitPrice * item.quantity;
        verified.push({
          productId: prod.id,
          productName: prod.name,
          productImage: prod.image,
          size: item.size,
          colorName: item.colorName || 'Padrão',
          unitPrice,
          quantity: item.quantity,
        });
      }

      subtotal = Number(subtotal.toFixed(2));
      let discountAmount = 0;
      let validCoupon: string | null = null;

      if (payload.couponCode) {
        const cRes = await client.query(
          'SELECT code, discount_percent, min_subtotal, is_active FROM coupons WHERE code = $1',
          [payload.couponCode.trim().toUpperCase()]
        );
        const c = cRes.rows[0];
        if (c && c.is_active && subtotal >= Number(c.min_subtotal)) {
          discountAmount = Number(
            ((subtotal * Number(c.discount_percent)) / 100).toFixed(2)
          );
          validCoupon = c.code;
          await client.query(
            'UPDATE coupons SET usage_count = usage_count + 1 WHERE code = $1',
            [c.code]
          );
        }
      }

      const afterCoupon = Math.max(0, subtotal - discountAmount);
      const safeShipping = Number((payload.shippingCost || 0).toFixed(2));
      const merchandiseFinal =
        payload.paymentMethod === 'pix'
          ? Number((afterCoupon * 0.95).toFixed(2))
          : Number(afterCoupon.toFixed(2));
      const total = Number((merchandiseFinal + safeShipping).toFixed(2));

      await client.query(
        `INSERT INTO orders (
          id, customer_name, customer_phone, customer_email, customer_cpf, customer_cep, customer_address,
          payment_method, shipping_method, shipping_cost, subtotal, discount_amount, coupon_code,
          total, status, created_at, updated_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,NOW(),NOW())`,
        [
          orderId,
          payload.customerName.trim(),
          payload.customerPhone.trim(),
          payload.customerEmail?.trim() || null,
          cleanCpf,
          payload.customerCep.trim(),
          payload.customerAddress.trim(),
          payload.paymentMethod,
          payload.shippingMethod,
          safeShipping,
          subtotal,
          discountAmount,
          validCoupon,
          total,
          initialStatus,
        ]
      );

      for (const vi of verified) {
        await client.query(
          `INSERT INTO order_items (
            order_id, product_id, product_name, product_image, size, color_name, unit_price, quantity
          ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
          [
            orderId,
            vi.productId,
            vi.productName,
            vi.productImage,
            vi.size,
            vi.colorName,
            vi.unitPrice,
            vi.quantity,
          ]
        );
      }

      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } else if (backendDriver === 'memory' || !sqliteDb) {
    const res = memStore.createOrder({
      orderId,
      customerName: payload.customerName,
      customerPhone: payload.customerPhone,
      customerEmail: payload.customerEmail,
      cleanCpf,
      customerCep: payload.customerCep,
      customerAddress: payload.customerAddress,
      paymentMethod: payload.paymentMethod,
      shippingMethod: payload.shippingMethod,
      shippingCost: payload.shippingCost,
      couponCode: payload.couponCode,
      initialStatus,
      items: payload.items,
    });
    if (!res.ok) return res;
    const allOrders = await getOrders();
    return { ok: true, order: allOrders.find((o) => o.id === orderId) || res.order };
  } else {
    const db = getSqlite();
    db.exec('BEGIN IMMEDIATE');
    try {
      let subtotal = 0;
      const verified: OrderItemDTO[] = [];

      for (const item of payload.items) {
        const prod = db
          .prepare(
            'SELECT id, name, image, price, is_active FROM products WHERE id = ?'
          )
          .get(item.productId) as
          | {
              id: string;
              name: string;
              image: string;
              price: number;
              is_active: number;
            }
          | undefined;

        if (!prod || !prod.is_active) {
          db.exec('ROLLBACK');
          return {
            ok: false,
            status: 400,
            error: 'Uma das peças não está mais ativa.',
          };
        }

        const inv = db
          .prepare(
            'SELECT stock FROM product_inventory WHERE product_id = ? AND size = ?'
          )
          .get(item.productId, item.size) as { stock: number } | undefined;

        const currentStock = inv?.stock ?? 0;
        if (currentStock < item.quantity) {
          db.exec('ROLLBACK');
          return {
            ok: false,
            status: 409,
            error:
              currentStock === 0
                ? `Ops! "${prod.name}" no tamanho ${item.size} acabou de esgotar.`
                : `Restam apenas ${currentStock} un. de "${prod.name}" no tamanho ${item.size}.`,
          };
        }

        db.prepare(
          'UPDATE product_inventory SET stock = stock - ? WHERE product_id = ? AND size = ?'
        ).run(item.quantity, item.productId, item.size);

        subtotal += prod.price * item.quantity;
        verified.push({
          productId: prod.id,
          productName: prod.name,
          productImage: prod.image,
          size: item.size,
          colorName: item.colorName || 'Padrão',
          unitPrice: prod.price,
          quantity: item.quantity,
        });
      }

      subtotal = Number(subtotal.toFixed(2));
      let discountAmount = 0;
      let validCoupon: string | null = null;

      if (payload.couponCode) {
        const coupon = db
          .prepare(
            'SELECT code, discount_percent, min_subtotal, is_active FROM coupons WHERE code = ?'
          )
          .get(payload.couponCode.trim().toUpperCase()) as
          | {
              code: string;
              discount_percent: number;
              min_subtotal: number;
              is_active: number;
            }
          | undefined;

        if (coupon && coupon.is_active && subtotal >= coupon.min_subtotal) {
          discountAmount = Number(
            ((subtotal * coupon.discount_percent) / 100).toFixed(2)
          );
          validCoupon = coupon.code;
          db.prepare(
            'UPDATE coupons SET usage_count = usage_count + 1 WHERE code = ?'
          ).run(coupon.code);
        }
      }

      const afterCoupon = Math.max(0, subtotal - discountAmount);
      const safeShipping = Number((payload.shippingCost || 0).toFixed(2));
      const merchandiseFinal =
        payload.paymentMethod === 'pix'
          ? Number((afterCoupon * 0.95).toFixed(2))
          : Number(afterCoupon.toFixed(2));
      const total = Number((merchandiseFinal + safeShipping).toFixed(2));
      const now = new Date().toISOString();

      db.prepare(`
        INSERT INTO orders (
          id, customer_name, customer_phone, customer_email, customer_cpf, customer_cep, customer_address,
          payment_method, shipping_method, shipping_cost, subtotal, discount_amount, coupon_code,
          total, status, tracking_code, notes, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL, ?, ?)
      `).run(
        orderId,
        payload.customerName.trim(),
        payload.customerPhone.trim(),
        payload.customerEmail?.trim() || null,
        cleanCpf,
        payload.customerCep.trim(),
        payload.customerAddress.trim(),
        payload.paymentMethod,
        payload.shippingMethod,
        safeShipping,
        subtotal,
        discountAmount,
        validCoupon,
        total,
        initialStatus,
        now,
        now
      );

      const insItem = db.prepare(`
        INSERT INTO order_items (
          order_id, product_id, product_name, product_image, size, color_name, unit_price, quantity
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)
      `);
      for (const vi of verified) {
        insItem.run(
          orderId,
          vi.productId,
          vi.productName,
          vi.productImage,
          vi.size,
          vi.colorName,
          vi.unitPrice,
          vi.quantity
        );
      }

      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  const allOrders = await getOrders();
  const created = allOrders.find((o) => o.id === orderId)!;
  return { ok: true, order: created };
}

export async function updateOrderAtomic(
  id: string,
  payload: {
    status?: OrderStatus;
    trackingCode?: string | null;
    notes?: string | null;
  }
): Promise<OrderDTO | null> {
  const existing = (await getOrders()).find((o) => o.id === id);
  if (!existing) return null;

  const nextStatus = payload.status || existing.status;
  const nextTracking =
    payload.trackingCode !== undefined
      ? payload.trackingCode
      : existing.trackingCode ?? null;
  const nextNotes =
    payload.notes !== undefined ? payload.notes : existing.notes ?? null;

  if (activeEngine === 'postgresql' && pgPool) {
    const client = await pgPool.connect();
    try {
      await client.query('BEGIN');
      if (existing.status !== 'cancelado' && nextStatus === 'cancelado') {
        for (const item of existing.items) {
          await client.query(
            'UPDATE product_inventory SET stock = stock + $1 WHERE product_id = $2 AND size = $3',
            [item.quantity, item.productId, item.size]
          );
        }
      } else if (existing.status === 'cancelado' && nextStatus !== 'cancelado') {
        for (const item of existing.items) {
          await client.query(
            'UPDATE product_inventory SET stock = GREATEST(0, stock - $1) WHERE product_id = $2 AND size = $3',
            [item.quantity, item.productId, item.size]
          );
        }
      }

      await client.query(
        `UPDATE orders
         SET status = $1, tracking_code = $2, notes = $3, updated_at = NOW()
         WHERE id = $4`,
        [nextStatus, nextTracking, nextNotes, id]
      );
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  } else if (backendDriver === 'memory' || !sqliteDb) {
    memStore.updateOrder(id, {
      status: nextStatus,
      trackingCode: nextTracking,
      notes: nextNotes,
    });
  } else {
    const db = getSqlite();
    db.exec('BEGIN');
    try {
      if (existing.status !== 'cancelado' && nextStatus === 'cancelado') {
        const restore = db.prepare(
          'UPDATE product_inventory SET stock = stock + ? WHERE product_id = ? AND size = ?'
        );
        for (const item of existing.items) {
          restore.run(item.quantity, item.productId, item.size);
        }
      } else if (existing.status === 'cancelado' && nextStatus !== 'cancelado') {
        const deduct = db.prepare(
          'UPDATE product_inventory SET stock = MAX(0, stock - ?) WHERE product_id = ? AND size = ?'
        );
        for (const item of existing.items) {
          deduct.run(item.quantity, item.productId, item.size);
        }
      }

      db.prepare(`
        UPDATE orders
        SET status = ?, tracking_code = ?, notes = ?, updated_at = ?
        WHERE id = ?
      `).run(nextStatus, nextTracking, nextNotes, new Date().toISOString(), id);
      db.exec('COMMIT');
    } catch (err) {
      db.exec('ROLLBACK');
      throw err;
    }
  }

  return (await getOrders()).find((o) => o.id === id) || null;
}

export async function getRestockRequests(): Promise<RestockRequestDTO[]> {
  if (activeEngine === 'postgresql' && pgPool) {
    const res = await pgPool.query(
      'SELECT * FROM restock_requests ORDER BY notified ASC, created_at DESC'
    );
    return res.rows.map((r) => ({
      id: Number(r.id),
      productId: r.product_id,
      productName: r.product_name,
      size: r.size as SizeCode,
      customerContact: r.customer_contact,
      notified: Boolean(r.notified),
      createdAt:
        r.created_at instanceof Date
          ? r.created_at.toISOString()
          : String(r.created_at),
    }));
  }
  if (backendDriver === 'memory' || !sqliteDb) {
    return memStore.getRestocks();
  }

  const rows = getSqlite()
    .prepare(
      'SELECT * FROM restock_requests ORDER BY notified ASC, created_at DESC'
    )
    .all() as unknown as {
    id: number;
    product_id: string;
    product_name: string;
    size: SizeCode;
    customer_contact: string;
    notified: number;
    created_at: string;
  }[];

  return rows.map((r) => ({
    id: r.id,
    productId: r.product_id,
    productName: r.product_name,
    size: r.size,
    customerContact: r.customer_contact,
    notified: Boolean(r.notified),
    createdAt: r.created_at,
  }));
}

export async function createRestockRequestRecord(input: {
  productId: string;
  productName: string;
  size: SizeCode;
  customerContact: string;
}): Promise<void> {
  if (activeEngine === 'postgresql' && pgPool) {
    await pgPool.query(
      `INSERT INTO restock_requests (product_id, product_name, size, customer_contact, notified, created_at)
       VALUES ($1, $2, $3, $4, FALSE, NOW())`,
      [input.productId, input.productName, input.size, input.customerContact]
    );
  } else if (backendDriver === 'memory' || !sqliteDb) {
    memStore.addRestock(input);
  } else {
    getSqlite()
      .prepare(`
        INSERT INTO restock_requests (product_id, product_name, size, customer_contact, notified, created_at)
        VALUES (?, ?, ?, ?, 0, ?)
      `)
      .run(
        input.productId,
        input.productName,
        input.size,
        input.customerContact,
        new Date().toISOString()
      );
  }
}

export async function markRestockNotifiedRecord(
  id: number
): Promise<RestockRequestDTO[]> {
  if (activeEngine === 'postgresql' && pgPool) {
    await pgPool.query(
      'UPDATE restock_requests SET notified = TRUE WHERE id = $1',
      [id]
    );
  } else if (backendDriver === 'memory' || !sqliteDb) {
    return memStore.markRestock(id);
  } else {
    getSqlite()
      .prepare('UPDATE restock_requests SET notified = 1 WHERE id = ?')
      .run(id);
  }
  return getRestockRequests();
}

// =============================================================================
// CLOUD MEDIA ASSETS & STORAGE SETTINGS REPOSITORY
// =============================================================================

export async function saveMediaAssetRecord(input: {
  id: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  provider: CloudStorageProvider;
  publicUrl: string;
  binaryBase64: string | null;
}): Promise<MediaAssetDTO> {
  const now = new Date().toISOString();
  if (activeEngine === 'postgresql' && pgPool) {
    await pgPool.query(
      `INSERT INTO media_assets (
        id, filename, mime_type, size_bytes, width, height, provider, public_url, binary_base64, created_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,NOW())`,
      [
        input.id,
        input.filename,
        input.mimeType,
        input.sizeBytes,
        input.width,
        input.height,
        input.provider,
        input.publicUrl,
        input.binaryBase64,
      ]
    );
  } else if (backendDriver === 'memory' || !sqliteDb) {
    return memStore.saveMedia(input);
  } else {
    getSqlite()
      .prepare(`
        INSERT INTO media_assets (
          id, filename, mime_type, size_bytes, width, height, provider, public_url, binary_base64, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        input.id,
        input.filename,
        input.mimeType,
        input.sizeBytes,
        input.width,
        input.height,
        input.provider,
        input.publicUrl,
        input.binaryBase64,
        now
      );
  }

  return {
    id: input.id,
    filename: input.filename,
    mimeType: input.mimeType,
    sizeBytes: input.sizeBytes,
    width: input.width,
    height: input.height,
    provider: input.provider,
    url: input.publicUrl,
    createdAt: now,
  };
}

export async function getMediaAssetBinary(id: string): Promise<{
  mimeType: string;
  buffer: Buffer;
} | null> {
  if (activeEngine === 'postgresql' && pgPool) {
    const res = await pgPool.query(
      'SELECT mime_type, binary_base64 FROM media_assets WHERE id = $1 LIMIT 1',
      [id]
    );
    const row = res.rows[0];
    if (!row || !row.binary_base64) return null;
    return {
      mimeType: row.mime_type,
      buffer: Buffer.from(row.binary_base64, 'base64'),
    };
  }
  if (backendDriver === 'memory' || !sqliteDb) {
    return memStore.getMediaBinary(id);
  }

  const row = getSqlite()
    .prepare(
      'SELECT mime_type, binary_base64 FROM media_assets WHERE id = ? LIMIT 1'
    )
    .get(id) as { mime_type: string; binary_base64: string | null } | undefined;

  if (!row || !row.binary_base64) return null;
  return {
    mimeType: row.mime_type,
    buffer: Buffer.from(row.binary_base64, 'base64'),
  };
}

export async function listMediaAssets(): Promise<MediaAssetDTO[]> {
  if (activeEngine === 'postgresql' && pgPool) {
    const res = await pgPool.query(
      'SELECT id, filename, mime_type, size_bytes, width, height, provider, public_url, created_at FROM media_assets ORDER BY created_at DESC'
    );
    return res.rows.map((r) => ({
      id: r.id,
      filename: r.filename,
      mimeType: r.mime_type,
      sizeBytes: Number(r.size_bytes),
      width: r.width !== null ? Number(r.width) : null,
      height: r.height !== null ? Number(r.height) : null,
      provider: r.provider as CloudStorageProvider,
      url: r.public_url,
      createdAt:
        r.created_at instanceof Date
          ? r.created_at.toISOString()
          : String(r.created_at),
    }));
  }
  if (backendDriver === 'memory' || !sqliteDb) {
    return memStore.listMedia();
  }

  const rows = getSqlite()
    .prepare(
      'SELECT id, filename, mime_type, size_bytes, width, height, provider, public_url, created_at FROM media_assets ORDER BY created_at DESC'
    )
    .all() as unknown as {
    id: string;
    filename: string;
    mime_type: string;
    size_bytes: number;
    width: number | null;
    height: number | null;
    provider: CloudStorageProvider;
    public_url: string;
    created_at: string;
  }[];

  return rows.map((r) => ({
    id: r.id,
    filename: r.filename,
    mimeType: r.mime_type,
    sizeBytes: r.size_bytes,
    width: r.width,
    height: r.height,
    provider: r.provider,
    url: r.public_url,
    createdAt: r.created_at,
  }));
}

export async function deleteMediaAssetRecord(id: string): Promise<void> {
  if (activeEngine === 'postgresql' && pgPool) {
    await pgPool.query('DELETE FROM media_assets WHERE id = $1', [id]);
  } else if (backendDriver === 'memory' || !sqliteDb) {
    memStore.deleteMedia(id);
  } else {
    getSqlite().prepare('DELETE FROM media_assets WHERE id = ?').run(id);
  }
}

export async function getStorageSettingsMap(): Promise<Record<string, string>> {
  const map: Record<string, string> = {};
  if (activeEngine === 'postgresql' && pgPool) {
    const res = await pgPool.query('SELECT key, value FROM storage_settings');
    for (const r of res.rows) {
      map[r.key] = r.value;
    }
    return map;
  }
  if (backendDriver === 'memory' || !sqliteDb) {
    return memStore.getStorageSettings();
  }

  const rows = getSqlite()
    .prepare('SELECT key, value FROM storage_settings')
    .all() as unknown as { key: string; value: string }[];
  for (const r of rows) {
    map[r.key] = r.value;
  }
  return map;
}

export async function saveStorageSettingsMap(
  entries: Record<string, string>
): Promise<void> {
  const now = new Date().toISOString();
  if (activeEngine === 'postgresql' && pgPool) {
    for (const [k, v] of Object.entries(entries)) {
      await pgPool.query(
        `INSERT INTO storage_settings (key, value, updated_at)
         VALUES ($1, $2, NOW())
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
        [k, v]
      );
    }
    return;
  }
  if (backendDriver === 'memory' || !sqliteDb) {
    memStore.saveStorageSettings(entries);
    return;
  }

  const up = getSqlite().prepare(`
    INSERT INTO storage_settings (key, value, updated_at)
    VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
  `);
  for (const [k, v] of Object.entries(entries)) {
    up.run(k, v, now);
  }
}

// =============================================================================
// CUSTOMER SELF-SERVICE PORTAL ("MEUS PEDIDOS & RASTREAMENTO" + TROCA FÁCIL)
// =============================================================================

function maskCpfForDisplay(cpf?: string): string | undefined {
  if (!cpf) return undefined;
  const d = cpf.replace(/\D/g, '');
  if (d.length !== 11) return undefined;
  return `***.${d.slice(3, 6)}.${d.slice(6, 9)}-**`;
}

export async function lookupCustomerOrders(rawQuery: string): Promise<{
  matchedBy: 'email' | 'cpf' | 'whatsapp' | 'pedido' | null;
  orders: OrderDTO[];
}> {
  const q = rawQuery.trim();
  if (!q || q.length < 4) {
    return { matchedBy: null, orders: [] };
  }

  const allOrders = await getOrders();
  const normalizedUpper = q.replace(/^#/, '').toUpperCase();
  const digits = q.replace(/\D/g, '');

  // 1. Order code match (e.g. "VC-8421" or "#VC-8421")
  if (normalizedUpper.startsWith('VC-')) {
    const matched = allOrders
      .filter((o) => o.id.toUpperCase() === normalizedUpper)
      .map((o) => ({
        ...o,
        customerCpf: maskCpfForDisplay(o.customerCpf),
      }));
    return { matchedBy: matched.length ? 'pedido' : null, orders: matched };
  }

  // 2. Email match
  if (q.includes('@')) {
    const lowerEmail = q.toLowerCase();
    const matched = allOrders
      .filter((o) => (o.customerEmail || '').trim().toLowerCase() === lowerEmail)
      .map((o) => ({
        ...o,
        customerCpf: maskCpfForDisplay(o.customerCpf),
      }));
    return { matchedBy: matched.length ? 'email' : null, orders: matched };
  }

  // 3. CPF (11 digits) or WhatsApp/Phone (8–13 digits)
  if (digits.length >= 8) {
    // Check CPF exact 11-digit match first
    if (digits.length === 11) {
      const cpfMatches = allOrders.filter(
        (o) => (o.customerCpf || '').replace(/\D/g, '') === digits
      );
      if (cpfMatches.length > 0) {
        return {
          matchedBy: 'cpf',
          orders: cpfMatches.map((o) => ({
            ...o,
            customerCpf: maskCpfForDisplay(o.customerCpf),
          })),
        };
      }
    }

    // Check WhatsApp / Phone (compare last 8 or 9 digits to handle +55 and optional 9th digit)
    const tail9 = digits.slice(-9);
    const tail8 = digits.slice(-8);
    const phoneMatches = allOrders.filter((o) => {
      const pDigits = (o.customerPhone || '').replace(/\D/g, '');
      if (pDigits.length < 8) return false;
      if (digits.length >= 10 && pDigits.endsWith(digits.slice(-10))) {
        return true;
      }
      return pDigits.slice(-9) === tail9 || pDigits.slice(-8) === tail8;
    });

    if (phoneMatches.length > 0) {
      return {
        matchedBy: 'whatsapp',
        orders: phoneMatches.map((o) => ({
          ...o,
          customerCpf: maskCpfForDisplay(o.customerCpf),
        })),
      };
    }

    // Also allow 4-digit order number shorthand if user typed e.g. 8421? Only >=8 digits here
  }

  // 4. Tracking code direct lookup (e.g. "BR849201735BR")
  if (normalizedUpper.length >= 8) {
    const trackMatches = allOrders.filter(
      (o) => (o.trackingCode || '').toUpperCase() === normalizedUpper
    );
    if (trackMatches.length > 0) {
      return {
        matchedBy: 'pedido',
        orders: trackMatches.map((o) => ({
          ...o,
          customerCpf: maskCpfForDisplay(o.customerCpf),
        })),
      };
    }
  }

  return { matchedBy: null, orders: [] };
}

export async function createExchangeRequestRecord(input: {
  orderId: string;
  productName: string;
  currentSize: SizeCode;
  desiredSize: SizeCode | null;
  requestType: 'troca_tamanho' | 'devolucao';
  reason: string;
}): Promise<
  | { ok: true; exchange: ExchangeRequestDTO }
  | { ok: false; error: string }
> {
  const allOrders = await getOrders();
  const order = allOrders.find((o) => o.id === input.orderId);
  if (!order) {
    return { ok: false, error: 'Pedido não localizado.' };
  }
  if (order.status === 'cancelado' || order.status === 'pendente') {
    return {
      ok: false,
      error:
        'Trocas e devoluções estão disponíveis apenas para pedidos confirmados ou entregues.',
    };
  }

  const id = `TR-${Math.floor(1000 + Math.random() * 9000)}`;
  const reversePostageCode = ` reversa-${Math.floor(
    100000000 + Math.random() * 900000000
  )}`
    .trim()
    .toUpperCase();
  const contact = order.customerEmail || order.customerPhone;
  const now = new Date().toISOString();

  if (activeEngine === 'postgresql' && pgPool) {
    await pgPool.query(
      `INSERT INTO exchange_requests (
        id, order_id, customer_name, customer_contact, product_name,
        current_size, desired_size, request_type, reason, status, reverse_postage_code, created_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'solicitado',$10,NOW())`,
      [
        id,
        order.id,
        order.customerName,
        contact,
        input.productName,
        input.currentSize,
        input.desiredSize,
        input.requestType,
        input.reason.trim(),
        reversePostageCode,
      ]
    );
  } else if (backendDriver === 'memory' || !sqliteDb) {
    memStore.addExchange(order.id, {
      id,
      orderId: order.id,
      customerName: order.customerName,
      customerContact: contact,
      productName: input.productName,
      currentSize: input.currentSize,
      desiredSize: input.desiredSize,
      requestType: input.requestType,
      reason: input.reason.trim(),
      status: 'solicitado',
      reversePostageCode,
      createdAt: now,
    });
  } else {
    getSqlite()
      .prepare(`
        INSERT INTO exchange_requests (
          id, order_id, customer_name, customer_contact, product_name,
          current_size, desired_size, request_type, reason, status, reverse_postage_code, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'solicitado', ?, ?)
      `)
      .run(
        id,
        order.id,
        order.customerName,
        contact,
        input.productName,
        input.currentSize,
        input.desiredSize,
        input.requestType,
        input.reason.trim(),
        reversePostageCode,
        now
      );
  }

  return {
    ok: true,
    exchange: {
      id,
      orderId: order.id,
      customerName: order.customerName,
      customerContact: contact,
      productName: input.productName,
      currentSize: input.currentSize,
      desiredSize: input.desiredSize,
      requestType: input.requestType,
      reason: input.reason.trim(),
      status: 'solicitado',
      reversePostageCode,
      createdAt: now,
    },
  };
}

export async function updateExchangeRequestStatusRecord(
  id: string,
  status: 'solicitado' | 'aprovado' | 'concluido'
): Promise<void> {
  if (activeEngine === 'postgresql' && pgPool) {
    await pgPool.query(
      'UPDATE exchange_requests SET status = $1 WHERE id = $2',
      [status, id]
    );
  } else if (backendDriver === 'memory' || !sqliteDb) {
    memStore.updateExchangeStatus(id, status);
  } else {
    getSqlite()
      .prepare('UPDATE exchange_requests SET status = ? WHERE id = ?')
      .run(status, id);
  }
}

// =============================================================================
// REAL PAYMENTS (PIX DINÂMICO BCB + CARTÃO 6X + WEBHOOKS NEON PERSISTENCE)
// =============================================================================

export async function savePaymentTransactionRecord(input: {
  id: string;
  orderId: string;
  gateway: PaymentGatewayProvider;
  externalId: string | null;
  method: 'pix' | 'cartao';
  amount: number;
  installments: number;
  status: PaymentTransactionStatus;
  pixQrCodeBase64?: string | null;
  pixCopyPaste?: string | null;
  pixExpiresAt?: string | null;
  cardBrand?: string | null;
  cardLast4?: string | null;
  authorizationCode?: string | null;
  isSandbox: boolean;
  paidAt?: string | null;
}): Promise<PaymentTransactionDTO> {
  const now = new Date().toISOString();
  const dto: PaymentTransactionDTO = {
    id: input.id,
    orderId: input.orderId,
    gateway: input.gateway,
    externalId: input.externalId,
    method: input.method,
    amount: input.amount,
    installments: input.installments,
    status: input.status,
    pixQrCodeBase64: input.pixQrCodeBase64 || null,
    pixCopyPaste: input.pixCopyPaste || null,
    pixExpiresAt: input.pixExpiresAt || null,
    cardBrand: input.cardBrand || null,
    cardLast4: input.cardLast4 || null,
    authorizationCode: input.authorizationCode || null,
    isSandbox: input.isSandbox,
    paidAt: input.paidAt || null,
    createdAt: now,
  };

  if (activeEngine === 'postgresql' && pgPool) {
    await pgPool.query(
      `INSERT INTO payment_transactions (
        id, order_id, gateway, external_id, method, amount, installments, status,
        pix_qr_base64, pix_copy_paste, pix_expires_at, card_brand, card_last4,
        auth_code, is_sandbox, paid_at, created_at, updated_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,NOW(),NOW())`,
      [
        input.id,
        input.orderId,
        input.gateway,
        input.externalId,
        input.method,
        input.amount,
        input.installments,
        input.status,
        input.pixQrCodeBase64 || null,
        input.pixCopyPaste || null,
        input.pixExpiresAt || null,
        input.cardBrand || null,
        input.cardLast4 || null,
        input.authorizationCode || null,
        input.isSandbox,
        input.paidAt || null,
      ]
    );
  } else if (backendDriver === 'memory' || !sqliteDb) {
    return memStore.savePaymentTx(dto);
  } else {
    getSqlite()
      .prepare(`
        INSERT INTO payment_transactions (
          id, order_id, gateway, external_id, method, amount, installments, status,
          pix_qr_base64, pix_copy_paste, pix_expires_at, card_brand, card_last4,
          auth_code, is_sandbox, paid_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        input.id,
        input.orderId,
        input.gateway,
        input.externalId,
        input.method,
        input.amount,
        input.installments,
        input.status,
        input.pixQrCodeBase64 || null,
        input.pixCopyPaste || null,
        input.pixExpiresAt || null,
        input.cardBrand || null,
        input.cardLast4 || null,
        input.authorizationCode || null,
        input.isSandbox ? 1 : 0,
        input.paidAt || null,
        now,
        now
      );
  }

  return dto;
}

export async function getPaymentByOrderId(
  orderId: string
): Promise<PaymentTransactionDTO | null> {
  if (activeEngine === 'postgresql' && pgPool) {
    const res = await pgPool.query(
      'SELECT * FROM payment_transactions WHERE order_id = $1 ORDER BY created_at DESC LIMIT 1',
      [orderId]
    );
    return res.rows[0]
      ? mapPaymentRow(res.rows[0] as Record<string, unknown>)
      : null;
  }
  if (backendDriver === 'memory' || !sqliteDb) {
    return memStore.findPaymentTx(orderId);
  }

  const row = getSqlite()
    .prepare(
      'SELECT * FROM payment_transactions WHERE order_id = ? ORDER BY created_at DESC LIMIT 1'
    )
    .get(orderId) as Record<string, unknown> | undefined;
  return row ? mapPaymentRow(row) : null;
}

export async function findPaymentTransactionFlexible(
  identifier: string
): Promise<PaymentTransactionDTO | null> {
  if (!identifier) return null;
  if (activeEngine === 'postgresql' && pgPool) {
    const res = await pgPool.query(
      'SELECT * FROM payment_transactions WHERE id = $1 OR external_id = $1 OR order_id = $1 ORDER BY created_at DESC LIMIT 1',
      [identifier]
    );
    return res.rows[0]
      ? mapPaymentRow(res.rows[0] as Record<string, unknown>)
      : null;
  }
  if (backendDriver === 'memory' || !sqliteDb) {
    return memStore.findPaymentTx(identifier);
  }

  const row = getSqlite()
    .prepare(
      'SELECT * FROM payment_transactions WHERE id = ? OR external_id = ? OR order_id = ? ORDER BY created_at DESC LIMIT 1'
    )
    .get(identifier, identifier, identifier) as
    | Record<string, unknown>
    | undefined;
  return row ? mapPaymentRow(row) : null;
}

export async function listPaymentTransactions(
  limit = 40
): Promise<PaymentTransactionDTO[]> {
  if (activeEngine === 'postgresql' && pgPool) {
    const res = await pgPool.query(
      'SELECT * FROM payment_transactions ORDER BY created_at DESC LIMIT $1',
      [limit]
    );
    return res.rows.map((r) => mapPaymentRow(r as Record<string, unknown>));
  }
  if (backendDriver === 'memory' || !sqliteDb) {
    return memStore.listPaymentTx(limit);
  }

  const rows = getSqlite()
    .prepare('SELECT * FROM payment_transactions ORDER BY created_at DESC LIMIT ?')
    .all(limit) as unknown as Record<string, unknown>[];
  return rows.map((r) => mapPaymentRow(r));
}

export async function settlePaymentWebhookAtomic(input: {
  transactionId: string;
  newStatus: PaymentTransactionStatus;
  authorizationCode?: string | null;
}): Promise<{
  payment: PaymentTransactionDTO | null;
  order: OrderDTO | null;
}> {
  const existing = await findPaymentTransactionFlexible(input.transactionId);
  if (!existing) {
    return { payment: null, order: null };
  }

  const now = new Date().toISOString();
  const paidAt: string | null =
    input.newStatus === 'approved'
      ? existing.paidAt || now
      : existing.paidAt || null;
  const authCode =
    input.authorizationCode || existing.authorizationCode || null;

  if (activeEngine === 'postgresql' && pgPool) {
    await pgPool.query(
      `UPDATE payment_transactions
       SET status = $1, paid_at = $2, auth_code = $3, updated_at = NOW()
       WHERE id = $4`,
      [input.newStatus, paidAt, authCode, existing.id]
    );
  } else if (backendDriver === 'memory' || !sqliteDb) {
    memStore.updatePaymentTx(existing.id, input.newStatus, paidAt, authCode);
  } else {
    getSqlite()
      .prepare(`
        UPDATE payment_transactions
        SET status = ?, paid_at = ?, auth_code = ?, updated_at = ?
        WHERE id = ?
      `)
      .run(input.newStatus, paidAt, authCode, now, existing.id);
  }

  // Sync corresponding order status in Neon PostgreSQL / SQLite
  let updatedOrder: OrderDTO | null = null;
  const currentOrders = await getOrders();
  const targetOrder = currentOrders.find((o) => o.id === existing.orderId);

  if (targetOrder) {
    if (
      input.newStatus === 'approved' &&
      targetOrder.status === 'pendente'
    ) {
      updatedOrder = await updateOrderAtomic(existing.orderId, {
        status: 'pago',
      });
    } else if (
      (input.newStatus === 'rejected' ||
        input.newStatus === 'refunded' ||
        input.newStatus === 'expired') &&
      targetOrder.status === 'pendente'
    ) {
      updatedOrder = await updateOrderAtomic(existing.orderId, {
        status: 'cancelado',
      });
    } else {
      updatedOrder = targetOrder;
    }
  }

  const updatedPayment = await findPaymentTransactionFlexible(existing.id);
  return { payment: updatedPayment, order: updatedOrder };
}

export async function recordWebhookEvent(input: {
  gateway: PaymentGatewayProvider;
  eventType: string;
  externalId: string | null;
  orderId: string | null;
  signatureValid: boolean;
  processedStatus: string;
  payloadJson?: string;
}): Promise<WebhookEventDTO> {
  const id = `WH-${Date.now().toString(36)}-${Math.random()
    .toString(36)
    .slice(2, 6)}`.toUpperCase();
  const now = new Date().toISOString();
  const evDto: WebhookEventDTO = {
    id,
    gateway: input.gateway,
    eventType: input.eventType,
    externalId: input.externalId,
    orderId: input.orderId,
    signatureValid: input.signatureValid,
    processedStatus: input.processedStatus,
    createdAt: now,
  };

  if (activeEngine === 'postgresql' && pgPool) {
    await pgPool.query(
      `INSERT INTO webhook_events (
        id, gateway, event_type, external_id, order_id, signature_valid, processed_status, payload_json, created_at
      ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,NOW())`,
      [
        id,
        input.gateway,
        input.eventType,
        input.externalId,
        input.orderId,
        input.signatureValid,
        input.processedStatus,
        input.payloadJson || null,
      ]
    );
  } else if (backendDriver === 'memory' || !sqliteDb) {
    return memStore.addWebhook(evDto);
  } else {
    getSqlite()
      .prepare(`
        INSERT INTO webhook_events (
          id, gateway, event_type, external_id, order_id, signature_valid, processed_status, payload_json, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        id,
        input.gateway,
        input.eventType,
        input.externalId,
        input.orderId,
        input.signatureValid ? 1 : 0,
        input.processedStatus,
        input.payloadJson || null,
        now
      );
  }

  return evDto;
}

export async function listWebhookEvents(
  limit = 25
): Promise<WebhookEventDTO[]> {
  if (activeEngine === 'postgresql' && pgPool) {
    const res = await pgPool.query(
      'SELECT * FROM webhook_events ORDER BY created_at DESC LIMIT $1',
      [limit]
    );
    return res.rows.map((r) => ({
      id: r.id,
      gateway: r.gateway as PaymentGatewayProvider,
      eventType: r.event_type,
      externalId: r.external_id,
      orderId: r.order_id,
      signatureValid: Boolean(r.signature_valid),
      processedStatus: r.processed_status,
      createdAt:
        r.created_at instanceof Date
          ? r.created_at.toISOString()
          : String(r.created_at),
    }));
  }
  if (backendDriver === 'memory' || !sqliteDb) {
    return memStore.listWebhooks(limit);
  }

  const rows = getSqlite()
    .prepare('SELECT * FROM webhook_events ORDER BY created_at DESC LIMIT ?')
    .all(limit) as unknown as Record<string, unknown>[];
  return rows.map((r) => ({
    id: String(r.id),
    gateway: String(r.gateway) as PaymentGatewayProvider,
    eventType: String(r.event_type),
    externalId: r.external_id ? String(r.external_id) : null,
    orderId: r.order_id ? String(r.order_id) : null,
    signatureValid: Boolean(r.signature_valid),
    processedStatus: String(r.processed_status),
    createdAt: String(r.created_at),
  }));
}

export async function getPaymentSettingsMap(): Promise<Record<string, string>> {
  const map: Record<string, string> = {};
  if (activeEngine === 'postgresql' && pgPool) {
    const res = await pgPool.query('SELECT key, value FROM payment_settings');
    for (const r of res.rows) {
      map[r.key] = r.value;
    }
    return map;
  }
  if (backendDriver === 'memory' || !sqliteDb) {
    return memStore.getPaymentSettings();
  }

  const rows = getSqlite()
    .prepare('SELECT key, value FROM payment_settings')
    .all() as unknown as { key: string; value: string }[];
  for (const r of rows) {
    map[r.key] = r.value;
  }
  return map;
}

export async function savePaymentSettingsMap(
  entries: Record<string, string>
): Promise<void> {
  const now = new Date().toISOString();
  if (activeEngine === 'postgresql' && pgPool) {
    for (const [k, v] of Object.entries(entries)) {
      await pgPool.query(
        `INSERT INTO payment_settings (key, value, updated_at)
         VALUES ($1, $2, NOW())
         ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value, updated_at = NOW()`,
        [k, v]
      );
    }
    return;
  }
  if (backendDriver === 'memory' || !sqliteDb) {
    memStore.savePaymentSettings(entries);
    return;
  }

  const up = getSqlite().prepare(`
    INSERT INTO payment_settings (key, value, updated_at)
    VALUES (?, ?, ?)
    ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at
  `);
  for (const [k, v] of Object.entries(entries)) {
    up.run(k, v, now);
  }
}
