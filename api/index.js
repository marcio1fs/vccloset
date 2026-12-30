process.env.VCCLOSET_SERVERLESS='1';

// server/index.ts
import "dotenv/config";
import fs2 from "node:fs";
import http from "node:http";
import path2 from "node:path";
import express from "express";
import bcrypt3 from "bcryptjs";
import jwt from "jsonwebtoken";

// server/db.ts
import "dotenv/config";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import pg from "pg";
import bcrypt2 from "bcryptjs";

// src/data/catalog.ts
var CATEGORY_LABELS = {
  vestidos: "Vestidos",
  alfaiataria: "Alfaiataria",
  "conjuntos-macacoes": "Conjuntos & Macac\xF5es",
  "blusas-trico": "Seda & Tric\xF4",
  saias: "Saias & Cal\xE7as"
};
var INITIAL_STOCK_BY_PRODUCT = {
  "vc-01": { PP: 4, P: 8, M: 10, G: 6, GG: 3 },
  "vc-02": { PP: 3, P: 7, M: 9, G: 5, GG: 2 },
  "vc-03": { PP: 2, P: 5, M: 6, G: 4, GG: 0 },
  // GG esgotado para demonstrar fila "Avise-me"
  "vc-04": { PP: 2, P: 4, M: 5, G: 2, GG: 0 },
  "vc-05": { PP: 5, P: 9, M: 11, G: 6, GG: 4 },
  "vc-06": { PP: 3, P: 6, M: 8, G: 5, GG: 3 },
  "vc-07": { PP: 4, P: 7, M: 7, G: 4, GG: 2 },
  "vc-08": { PP: 1, P: 3, M: 4, G: 2, GG: 0 },
  // Estoque baixo para alerta no painel
  "vc-09": { PP: 4, P: 8, M: 9, G: 5, GG: 3 },
  "vc-10": { PP: 3, P: 6, M: 8, G: 6, GG: 4 }
};
var PRODUCTS = [
  {
    id: "vc-01",
    slug: "vestido-midi-aurora-terracota",
    name: "Vestido Midi Aurora em Linho & Seda",
    subtitle: "Decote degag\xEA fluido com al\xE7as regul\xE1veis e corte enviesado que acompanha o movimento.",
    category: "vestidos",
    categoryLabel: "Vestidos",
    price: 458,
    originalPrice: 549,
    image: "/images/prod-vestido-aurora.jpg",
    colors: [
      { name: "Terracota Ros\xE9", hex: "#9E533E" },
      { name: "Areia Natural", hex: "#DFD3C3" },
      { name: "Espresso", hex: "#2A211D" }
    ],
    sizes: ["PP", "P", "M", "G", "GG"],
    stockBySize: INITIAL_STOCK_BY_PRODUCT["vc-01"],
    fabric: "68% Viscose Ecovero, 22% Linho Puro, 10% Seda Mulberry",
    fitNotes: "Modelagem fluida no vi\xE9s. Se estiver entre dois tamanhos e preferir mais soltinho no quadril, escolha o maior.",
    modelInfo: "Modelo mede 1,74m e veste tamanho P.",
    careInstructions: [
      "Lavagem delicada \xE0 m\xE3o com sab\xE3o neutro",
      "Secar \xE0 sombra em superf\xEDcie plana",
      "Passar pelo avesso em temperatura branda (at\xE9 110\xB0C)"
    ],
    rating: 4.9,
    reviewCount: 64,
    isBestSeller: true,
    isNew: true,
    isActive: true
  },
  {
    id: "vc-02",
    slug: "conjunto-alfaiataria-solare-linho",
    name: "Conjunto Alfaiataria Solare (Colete + Pantalona)",
    subtitle: "Colete estruturado com bot\xF5es marmorizados e cal\xE7a pantalona de cintura alta em linho nobre.",
    category: "conjuntos-macacoes",
    categoryLabel: "Conjuntos & Macac\xF5es",
    price: 589,
    image: "/images/prod-conjunto-alfaiataria.jpg",
    colors: [
      { name: "Off-White Cru", hex: "#F3EFE6" },
      { name: "Aveia", hex: "#D8CBB8" }
    ],
    sizes: ["PP", "P", "M", "G", "GG"],
    stockBySize: INITIAL_STOCK_BY_PRODUCT["vc-02"],
    fabric: "55% Linho Europeu Certificado, 45% Viscose",
    fitNotes: "Caimento fiel \xE0 tabela. A pantalona possui pences frontais e el\xE1stico embutido discreto no c\xF3s traseiro para conforto absoluto.",
    modelInfo: "Modelo mede 1,72m e veste tamanho P.",
    careInstructions: [
      "Lavar \xE0 m\xE3o ou ciclo super delicado em saco protetor",
      "N\xE3o utilizar secadora",
      "Vaporizar verticalmente para preservar a estrutura da alfaiataria"
    ],
    rating: 5,
    reviewCount: 49,
    isBestSeller: true,
    isNew: true,
    isActive: true
  },
  {
    id: "vc-03",
    slug: "blazer-oversized-siena",
    name: "Blazer Alfaiataria Siena Estruturado",
    subtitle: "Ombros levemente marcados, forro acetinado respir\xE1vel e lapela cl\xE1ssica atemporal.",
    category: "alfaiataria",
    categoryLabel: "Alfaiataria",
    price: 529,
    originalPrice: 620,
    image: "/images/prod-blazer-siena.jpg",
    colors: [
      { name: "Areia Camel", hex: "#CBB69D" },
      { name: "Off-White", hex: "#F4EFE8" },
      { name: "Preto Noite", hex: "#1E1B1A" }
    ],
    sizes: ["PP", "P", "M", "G", "GG"],
    outOfStockSizes: ["GG"],
    stockBySize: INITIAL_STOCK_BY_PRODUCT["vc-03"],
    fabric: "72% Viscose Alfaiataria, 25% Linho, 3% Elastano (Forro 100% Acetato)",
    fitNotes: "Modelagem levemente alongada (boyfriend sutil). Para efeito mais acinturado, escolha um tamanho menor.",
    modelInfo: "Modelo mede 1,75m e veste tamanho P.",
    careInstructions: [
      "Recomendada lavagem a seco profissional",
      "Guardar em cabide anat\xF4mico largo para manter os ombros",
      "Usar vaporizador para desamassar sem brilho"
    ],
    rating: 4.9,
    reviewCount: 38,
    isBestSeller: true,
    isActive: true
  },
  {
    id: "vc-04",
    slug: "vestido-cetim-noite-espresso",
    name: "Vestido Assim\xE9trico Noite em Cetim Duchese",
    subtitle: "Um ombro s\xF3 com drapeado escultural na cintura e brilho acetinado sofisticado.",
    category: "vestidos",
    categoryLabel: "Vestidos",
    price: 498,
    image: "/images/prod-vestido-noite.jpg",
    colors: [
      { name: "Espresso Intenso", hex: "#2D211C" },
      { name: "Champagne", hex: "#DFC9AE" }
    ],
    sizes: ["PP", "P", "M", "G", "GG"],
    outOfStockSizes: ["GG"],
    stockBySize: INITIAL_STOCK_BY_PRODUCT["vc-04"],
    fabric: "97% Poli\xE9ster Acetinado Toque de Seda, 3% Elastano",
    fitNotes: "Possui z\xEDper invis\xEDvel lateral e forro duplo no busto que permite uso sem suti\xE3 com total seguran\xE7a.",
    modelInfo: "Modelo mede 1,73m e veste tamanho P.",
    careInstructions: [
      "Lavar \xE0 m\xE3o separadamente em \xE1gua fria",
      "N\xE3o torcer; pressionar suavemente em toalha seca",
      "Usar apenas vapor a 15 cm de dist\xE2ncia"
    ],
    rating: 4.8,
    reviewCount: 27,
    isLimited: true,
    isActive: true
  },
  {
    id: "vc-05",
    slug: "camisa-pura-seda-champagne",
    name: "Camisa Atelier Toque de Seda Champagne",
    subtitle: "Punhos alongados com abotoamento duplo e caimento l\xEDquido luminoso do escrit\xF3rio ao jantar.",
    category: "blusas-trico",
    categoryLabel: "Seda & Tric\xF4",
    price: 349,
    originalPrice: 399,
    image: "/images/prod-camisa-seda.jpg",
    colors: [
      { name: "Champagne Marfim", hex: "#F3E9D8" },
      { name: "Ros\xE9 Antigo", hex: "#D4A89A" }
    ],
    sizes: ["PP", "P", "M", "G", "GG"],
    stockBySize: INITIAL_STOCK_BY_PRODUCT["vc-05"],
    fabric: "100% Seda Acetinada Ecol\xF3gica (Crepe de Chine 19 Momme)",
    fitNotes: "Modelagem relaxada elegante. Perfeita para usar por dentro de cal\xE7as de cintura alta ou aberta como terceira pe\xE7a.",
    modelInfo: "Modelo mede 1,70m e veste tamanho P.",
    careInstructions: [
      "Lavar \xE0 m\xE3o com sab\xE3o espec\xEDfico para pe\xE7as delicadas",
      "Secar na sombra em cabide acolchoado",
      "Passar pelo avesso em modo Seda"
    ],
    rating: 4.9,
    reviewCount: 52,
    isNew: true,
    isActive: true
  },
  {
    id: "vc-06",
    slug: "macacao-halter-olivia-linho",
    name: "Macac\xE3o Halter Ol\xEDvia Cintura Marcada",
    subtitle: "Gola halter que valoriza os ombros, faixa para amarra\xE7\xE3o e pernas amplas fluidas.",
    category: "conjuntos-macacoes",
    categoryLabel: "Conjuntos & Macac\xF5es",
    price: 479,
    image: "/images/prod-macacao-olivia.jpg",
    colors: [
      { name: "Verde Oliva S\xE1lvia", hex: "#646F58" },
      { name: "Terracota", hex: "#9E533E" }
    ],
    sizes: ["PP", "P", "M", "G", "GG"],
    stockBySize: INITIAL_STOCK_BY_PRODUCT["vc-06"],
    fabric: "60% Linho, 40% Viscose",
    fitNotes: "Bolsos faca laterais funcionais e fechamento posterior por bot\xE3o forrado. Faixa remov\xEDvel acompanha a pe\xE7a.",
    modelInfo: "Modelo mede 1,74m e veste tamanho M.",
    careInstructions: [
      "Lavar em \xE1gua fria no ciclo delicado",
      "Secar \xE0 sombra na horizontal",
      "Passar em temperatura m\xE9dia ainda levemente \xFAmido"
    ],
    rating: 4.8,
    reviewCount: 31,
    isNew: true,
    isActive: true
  },
  {
    id: "vc-07",
    slug: "saia-midi-plissada-caramelo",
    name: "Saia Midi Plissada Lumina Acetinada",
    subtitle: "Plissado soleil permanente com movimento leve e c\xF3s anat\xF4mico acetinado.",
    category: "saias",
    categoryLabel: "Saias & Cal\xE7as",
    price: 329,
    originalPrice: 389,
    image: "/images/prod-saia-plissada.jpg",
    colors: [
      { name: "Caramelo Bronze", hex: "#B37A4C" },
      { name: "Marfim", hex: "#EFE9DE" }
    ],
    sizes: ["PP", "P", "M", "G", "GG"],
    stockBySize: INITIAL_STOCK_BY_PRODUCT["vc-07"],
    fabric: "100% Cetim Plissado de Alta Mem\xF3ria T\xE9rmica",
    fitNotes: "C\xF3s confort\xE1vel que se adapta perfeitamente \xE0 cintura sem marcar. Transita de sand\xE1lias rasteiras a botas no inverno.",
    modelInfo: "Modelo mede 1,71m e veste tamanho P.",
    careInstructions: [
      "Lavar \xE0 m\xE3o sem esfregar para manter os vincos do plissado",
      "Secar pendurada pelo c\xF3s",
      "N\xE3o passar ferro diretamente sobre o plissado"
    ],
    rating: 4.9,
    reviewCount: 43,
    isActive: true
  },
  {
    id: "vc-08",
    slug: "cardigan-trico-artesanal-amalfi",
    name: "Cardigan Tric\xF4 Artesanal Amalfi Fio Dourado",
    subtitle: "Trama aberta respir\xE1vel com fios sutis acetinados e bot\xF5es perolados exclusivos.",
    category: "blusas-trico",
    categoryLabel: "Seda & Tric\xF4",
    price: 319,
    image: "/images/prod-trico-amalfi.jpg",
    colors: [{ name: "Creme & Fio Champagne", hex: "#EDE3D2" }],
    sizes: ["PP", "P", "M", "G", "GG"],
    outOfStockSizes: ["GG"],
    stockBySize: INITIAL_STOCK_BY_PRODUCT["vc-08"],
    fabric: "78% Algod\xE3o Eg\xEDpcio Penteado, 18% Viscose, 4% Fio Lurex Suave",
    fitNotes: "Toque macio que n\xE3o pinica a pele. Pode ser usado fechado como blusa principal ou aberto sobre vestidos de al\xE7a.",
    modelInfo: "Modelo mede 1,69m e veste tamanho P.",
    careInstructions: [
      "Lavar exclusivamente \xE0 m\xE3o",
      "Secar sempre na horizontal (nunca pendurar tric\xF4 molhado)",
      "Guardar dobrado na gaveta ou prateleira"
    ],
    rating: 5,
    reviewCount: 29,
    isLimited: true,
    isActive: true
  },
  {
    id: "vc-09",
    slug: "vestido-midi-puro-linho- Riviera",
    name: "Vestido Midi Riviera em Puro Linho Off-White",
    subtitle: "Decote quadrado arquitet\xF4nico, al\xE7as largas confort\xE1veis e bolsos laterais invis\xEDveis.",
    category: "vestidos",
    categoryLabel: "Vestidos",
    price: 439,
    image: "/images/prod-vestido-linho.jpg",
    colors: [
      { name: "Off-White Natural", hex: "#F5F0E6" },
      { name: "Areia Dourada", hex: "#D6C4AC" }
    ],
    sizes: ["PP", "P", "M", "G", "GG"],
    stockBySize: INITIAL_STOCK_BY_PRODUCT["vc-09"],
    fabric: "100% Linho Puro Pr\xE9-Lavado (Forro 100% Algod\xE3o Voile)",
    fitNotes: "Corpete estruturado com recorte princesa que modela o busto sem apertar e saia evas\xEA fresca.",
    modelInfo: "Modelo mede 1,72m e veste tamanho P.",
    careInstructions: [
      "Lavar em ciclo suave com \xE1gua fria",
      "Secar \xE0 sombra em cabide",
      "Passar com ferro a vapor para acabamento impec\xE1vel"
    ],
    rating: 5,
    reviewCount: 34,
    isNew: true,
    isActive: true
  },
  {
    id: "vc-10",
    slug: "calca-pantalona-alfaiataria-espresso",
    name: "Cal\xE7a Pantalona Alfaiataria Margot Espresso",
    subtitle: "Cintura alta com pregas duplas frontais, passantes para cinto e caimento alongador.",
    category: "saias",
    categoryLabel: "Saias & Cal\xE7as",
    price: 389,
    originalPrice: 449,
    image: "/images/prod-calca-alfaiataria.jpg",
    colors: [
      { name: "Espresso Caf\xE9", hex: "#342621" },
      { name: "Camel", hex: "#C2A687" }
    ],
    sizes: ["PP", "P", "M", "G", "GG"],
    stockBySize: INITIAL_STOCK_BY_PRODUCT["vc-10"],
    fabric: "76% Viscose Alfaiataria, 20% Linho, 4% Elastano",
    fitNotes: "Comprimento pensado para uso com rasteira ou salto m\xE9dio. Cintura anat\xF4mica firme.",
    modelInfo: "Modelo mede 1,75m e veste tamanho M.",
    careInstructions: [
      "Lavar pelo avesso em saco protetor",
      "Secar pendurada pelo c\xF3s \xE0 sombra",
      "Passar pelo avesso at\xE9 150\xB0C"
    ],
    rating: 4.9,
    reviewCount: 41,
    isBestSeller: true,
    isActive: true
  }
];

// src/types/shop.ts
var ALL_SIZES = ["PP", "P", "M", "G", "GG"];

// server/schema-sql.ts
var NEON_SCHEMA_SQL = `
CREATE TABLE IF NOT EXISTS admins (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'gerente',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS products (
  id TEXT PRIMARY KEY,
  slug TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  subtitle TEXT NOT NULL,
  category TEXT NOT NULL,
  category_label TEXT NOT NULL,
  price NUMERIC(10, 2) NOT NULL,
  original_price NUMERIC(10, 2),
  image TEXT NOT NULL,
  gallery_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  colors_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  fabric TEXT NOT NULL,
  fit_notes TEXT NOT NULL,
  model_info TEXT NOT NULL,
  care_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  rating NUMERIC(3, 2) NOT NULL DEFAULT 5.00,
  review_count INTEGER NOT NULL DEFAULT 1,
  is_new BOOLEAN NOT NULL DEFAULT FALSE,
  is_best_seller BOOLEAN NOT NULL DEFAULT FALSE,
  is_limited BOOLEAN NOT NULL DEFAULT FALSE,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS product_inventory (
  product_id TEXT NOT NULL REFERENCES products(id) ON DELETE CASCADE,
  size TEXT NOT NULL CHECK (size IN ('PP', 'P', 'M', 'G', 'GG')),
  stock INTEGER NOT NULL DEFAULT 0 CHECK (stock >= 0),
  PRIMARY KEY (product_id, size)
);

CREATE TABLE IF NOT EXISTS coupons (
  code TEXT PRIMARY KEY,
  discount_percent INTEGER NOT NULL CHECK (discount_percent BETWEEN 1 AND 90),
  min_subtotal NUMERIC(10, 2) NOT NULL DEFAULT 0,
  description TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  usage_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS orders (
  id TEXT PRIMARY KEY,
  customer_name TEXT NOT NULL,
  customer_phone TEXT NOT NULL,
  customer_email TEXT,
  customer_cpf TEXT,
  customer_cep TEXT NOT NULL,
  customer_address TEXT NOT NULL,
  payment_method TEXT NOT NULL,
  shipping_method TEXT NOT NULL,
  shipping_cost NUMERIC(10, 2) NOT NULL DEFAULT 0,
  subtotal NUMERIC(10, 2) NOT NULL,
  discount_amount NUMERIC(10, 2) NOT NULL DEFAULT 0,
  coupon_code TEXT,
  total NUMERIC(10, 2) NOT NULL,
  status TEXT NOT NULL DEFAULT 'pendente',
  tracking_code TEXT,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS exchange_requests (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  customer_name TEXT NOT NULL,
  customer_contact TEXT NOT NULL,
  product_name TEXT NOT NULL,
  current_size TEXT NOT NULL,
  desired_size TEXT,
  request_type TEXT NOT NULL DEFAULT 'troca_tamanho',
  reason TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'solicitado',
  reverse_postage_code TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS order_items (
  id SERIAL PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  product_image TEXT NOT NULL,
  size TEXT NOT NULL,
  color_name TEXT NOT NULL,
  unit_price NUMERIC(10, 2) NOT NULL,
  quantity INTEGER NOT NULL CHECK (quantity > 0)
);

CREATE TABLE IF NOT EXISTS restock_requests (
  id SERIAL PRIMARY KEY,
  product_id TEXT NOT NULL,
  product_name TEXT NOT NULL,
  size TEXT NOT NULL,
  customer_contact TEXT NOT NULL,
  notified BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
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
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS storage_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payment_transactions (
  id TEXT PRIMARY KEY,
  order_id TEXT NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
  gateway TEXT NOT NULL DEFAULT 'atelier-pix',
  external_id TEXT,
  method TEXT NOT NULL,
  amount NUMERIC(10, 2) NOT NULL,
  installments INTEGER NOT NULL DEFAULT 1,
  status TEXT NOT NULL DEFAULT 'pending',
  pix_qr_base64 TEXT,
  pix_copy_paste TEXT,
  pix_expires_at TIMESTAMPTZ,
  card_brand TEXT,
  card_last4 TEXT,
  auth_code TEXT,
  is_sandbox BOOLEAN NOT NULL DEFAULT TRUE,
  paid_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS webhook_events (
  id TEXT PRIMARY KEY,
  gateway TEXT NOT NULL,
  event_type TEXT NOT NULL,
  external_id TEXT,
  order_id TEXT,
  signature_valid BOOLEAN NOT NULL DEFAULT TRUE,
  processed_status TEXT NOT NULL,
  payload_json TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS payment_settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE products ADD COLUMN IF NOT EXISTS gallery_json JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE orders ADD COLUMN IF NOT EXISTS customer_cpf TEXT;

CREATE INDEX IF NOT EXISTS idx_products_category_active ON products(category, is_active);
CREATE INDEX IF NOT EXISTS idx_orders_status_created ON orders(status, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id);
CREATE INDEX IF NOT EXISTS idx_orders_customer_email ON orders(LOWER(customer_email));
CREATE INDEX IF NOT EXISTS idx_orders_customer_cpf ON orders(customer_cpf);
CREATE INDEX IF NOT EXISTS idx_exchange_requests_order_id ON exchange_requests(order_id);
CREATE INDEX IF NOT EXISTS idx_restock_notified ON restock_requests(notified, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_payment_tx_order_id ON payment_transactions(order_id);
CREATE INDEX IF NOT EXISTS idx_payment_tx_external_id ON payment_transactions(external_id);
CREATE INDEX IF NOT EXISTS idx_webhook_events_created_at ON webhook_events(created_at DESC);

-- Sem admin padr\xE3o: crie/rotacione o admin via ADMIN_EMAIL/ADMIN_PASSWORD
-- (seed autom\xE1tico em tabela vazia ou npm run seed:admin).

INSERT INTO coupons (code, discount_percent, min_subtotal, description, is_active, usage_count)
VALUES
  ('BEMVINDA10', 10, 0, '10% OFF de boas-vindas na primeira compra', TRUE, 18),
  ('ATELIER15', 15, 600, '15% OFF em compras acima de R$ 600', TRUE, 9),
  ('SOLARE20', 20, 950, '20% OFF VIP na Cole\xE7\xE3o C\xE1psula acima de R$ 950', TRUE, 4)
ON CONFLICT (code) DO NOTHING;
`;

// server/admin-seed.ts
function readAdminSeedFromEnv() {
  const email = (process.env.ADMIN_EMAIL || "").trim().toLowerCase();
  const password = process.env.ADMIN_PASSWORD || "";
  if (!email && !password) return null;
  if (!email || !password) {
    throw new Error(
      "ADMIN_EMAIL e ADMIN_PASSWORD devem ser definidos juntos (ou nenhum dos dois)."
    );
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("ADMIN_EMAIL inv\xE1lido.");
  }
  if (password.length < 12) {
    throw new Error("ADMIN_PASSWORD deve ter pelo menos 12 caracteres.");
  }
  return {
    name: (process.env.ADMIN_NAME || "").trim() || "Administradora",
    email,
    password
  };
}

// server/memory-store.ts
import bcrypt from "bcryptjs";
var adminSeed = readAdminSeedFromEnv();
var admins = adminSeed ? [
  {
    id: 1,
    name: adminSeed.name,
    email: adminSeed.email,
    password_hash: bcrypt.hashSync(adminSeed.password, 10),
    role: "administradora"
  }
] : [];
var products = PRODUCTS.map((p) => {
  const stockMap = {
    ...INITIAL_STOCK_BY_PRODUCT[p.id] || {
      PP: 3,
      P: 6,
      M: 8,
      G: 5,
      GG: 2
    }
  };
  const outOfStockSizes = ALL_SIZES.filter((s) => (stockMap[s] ?? 0) <= 0);
  const totalStock = ALL_SIZES.reduce(
    (sum, s) => sum + Math.max(0, stockMap[s] ?? 0),
    0
  );
  return {
    ...p,
    slug: p.slug.replace(/\s+/g, "-").toLowerCase(),
    categoryLabel: CATEGORY_LABELS[p.category] || p.categoryLabel,
    gallery: [p.image],
    sizes: ALL_SIZES,
    stockBySize: stockMap,
    outOfStockSizes,
    totalStock,
    isActive: true
  };
});
var coupons = [
  {
    code: "BEMVINDA10",
    discountPercent: 10,
    minSubtotal: 0,
    description: "10% OFF de boas-vindas na primeira compra",
    isActive: true,
    usageCount: 18,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  },
  {
    code: "ATELIER15",
    discountPercent: 15,
    minSubtotal: 600,
    description: "15% OFF em compras acima de R$ 600",
    isActive: true,
    usageCount: 9,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  },
  {
    code: "SOLARE20",
    discountPercent: 20,
    minSubtotal: 950,
    description: "20% OFF VIP na Cole\xE7\xE3o C\xE1psula acima de R$ 950",
    isActive: true,
    usageCount: 4,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  }
];
var twoDaysAgo = new Date(Date.now() - 2 * 86400 * 1e3).toISOString();
var sixHoursAgo = new Date(Date.now() - 6 * 3600 * 1e3).toISOString();
var eighteenDaysAgo = new Date(Date.now() - 18 * 86400 * 1e3).toISOString();
var twelveDaysAgo = new Date(Date.now() - 12 * 86400 * 1e3).toISOString();
var orders = process.env.SEED_SAMPLE_DATA === "1" && PRODUCTS.length >= 2 ? [
  {
    id: "VC-8421",
    customerName: "Mariana Alves",
    customerPhone: "(77) 99912-3456",
    customerEmail: "mariana.alves@email.com",
    customerCpf: "12345678900",
    customerCep: "45700-000",
    customerAddress: "Av. Cinquenten\xE1rio, 410, Centro \u2014 Itapetinga/BA",
    paymentMethod: "pix",
    shippingMethod: "SEDEX Expresso com Seguro",
    shippingCost: 0,
    subtotal: PRODUCTS[0].price,
    discountAmount: 0,
    couponCode: null,
    total: Number((PRODUCTS[0].price * 0.95).toFixed(2)),
    status: "enviado",
    trackingCode: "BR849201735BR",
    notes: "Embalagem presente\xE1vel com aroma exclusivo VC Closet.",
    createdAt: twoDaysAgo,
    updatedAt: sixHoursAgo,
    items: [
      {
        id: 1,
        productId: PRODUCTS[0].id,
        productName: PRODUCTS[0].name,
        productImage: PRODUCTS[0].image,
        size: "M",
        colorName: PRODUCTS[0].colors[0]?.name || "Padr\xE3o",
        unitPrice: PRODUCTS[0].price,
        quantity: 1
      }
    ],
    exchangeRequests: []
  },
  {
    id: "VC-7910",
    customerName: "Mariana Alves",
    customerPhone: "(77) 99912-3456",
    customerEmail: "mariana.alves@email.com",
    customerCpf: "12345678900",
    customerCep: "45700-000",
    customerAddress: "Av. Cinquenten\xE1rio, 410, Centro \u2014 Itapetinga/BA",
    paymentMethod: "cartao",
    shippingMethod: "Entrega Padr\xE3o (Frete Gr\xE1tis)",
    shippingCost: 0,
    subtotal: PRODUCTS[1].price,
    discountAmount: Number((PRODUCTS[1].price * 0.1).toFixed(2)),
    couponCode: "BEMVINDA10",
    total: Number((PRODUCTS[1].price * 0.9).toFixed(2)),
    status: "entregue",
    trackingCode: "BR712049812BR",
    notes: null,
    createdAt: eighteenDaysAgo,
    updatedAt: twelveDaysAgo,
    items: [
      {
        id: 2,
        productId: PRODUCTS[1].id,
        productName: PRODUCTS[1].name,
        productImage: PRODUCTS[1].image,
        size: "P",
        colorName: PRODUCTS[1].colors[0]?.name || "Padr\xE3o",
        unitPrice: PRODUCTS[1].price,
        quantity: 1
      }
    ],
    exchangeRequests: []
  }
] : [];
var restocks = [];
var mediaMap = /* @__PURE__ */ new Map();
var storageSettings = {};
var paymentSettings = {};
var paymentTxList = [];
var webhookList = [];
function recomputeProductStock(p) {
  const stockBySize = p.stockBySize || { PP: 0, P: 0, M: 0, G: 0, GG: 0 };
  const outOfStockSizes = ALL_SIZES.filter((sz) => (stockBySize[sz] ?? 0) <= 0);
  const totalStock = ALL_SIZES.reduce(
    (acc, sz) => acc + Math.max(0, stockBySize[sz] ?? 0),
    0
  );
  return { ...p, stockBySize, outOfStockSizes, totalStock };
}
var memStore = {
  findAdmin(email) {
    return admins.find(
      (a) => a.email.trim().toLowerCase() === email.trim().toLowerCase()
    ) || null;
  },
  upsertAdmin(seed) {
    const existing = admins.find(
      (a) => a.email.trim().toLowerCase() === seed.email
    );
    const passwordHash = bcrypt.hashSync(seed.password, 10);
    if (existing) {
      existing.name = seed.name;
      existing.password_hash = passwordHash;
      existing.role = "administradora";
    } else {
      admins.push({
        id: admins.reduce((max, a) => Math.max(max, a.id), 0) + 1,
        name: seed.name,
        email: seed.email,
        password_hash: passwordHash,
        role: "administradora"
      });
    }
  },
  getProducts(onlyActive = false) {
    const list = products.map(recomputeProductStock);
    return onlyActive ? list.filter((p) => p.isActive !== false) : list;
  },
  createProduct(input) {
    const prod = recomputeProductStock({
      id: input.id,
      slug: input.slug,
      name: input.name,
      subtitle: input.subtitle,
      category: input.category,
      categoryLabel: input.categoryLabel,
      price: input.price,
      originalPrice: input.originalPrice ?? void 0,
      image: input.image,
      gallery: Array.from(
        new Set([input.image, ...input.gallery || []].filter(Boolean))
      ),
      colors: input.colors,
      sizes: ALL_SIZES,
      stockBySize: { ...input.stockBySize },
      fabric: input.fabric,
      fitNotes: input.fitNotes,
      modelInfo: input.modelInfo,
      careInstructions: input.careInstructions,
      rating: 5,
      reviewCount: 1,
      isNew: input.isNew,
      isBestSeller: input.isBestSeller,
      isLimited: input.isLimited,
      isActive: input.isActive
    });
    products.unshift(prod);
    return prod;
  },
  updateProduct(id, input) {
    const idx = products.findIndex((p) => p.id === id);
    if (idx === -1) return void 0;
    const prev = products[idx];
    const updated = recomputeProductStock({
      ...prev,
      name: input.name,
      subtitle: input.subtitle,
      category: input.category,
      categoryLabel: input.categoryLabel,
      price: input.price,
      originalPrice: input.originalPrice ?? void 0,
      image: input.image,
      gallery: Array.from(
        new Set([input.image, ...input.gallery || []].filter(Boolean))
      ),
      colors: input.colors,
      fabric: input.fabric,
      fitNotes: input.fitNotes,
      modelInfo: input.modelInfo,
      isNew: input.isNew,
      isBestSeller: input.isBestSeller,
      isLimited: input.isLimited,
      isActive: input.isActive,
      stockBySize: input.stockBySize ? { ...input.stockBySize } : prev.stockBySize
    });
    products[idx] = updated;
    return updated;
  },
  updateInventory(id, stockBySize) {
    const idx = products.findIndex((p) => p.id === id);
    if (idx === -1) return void 0;
    products[idx] = recomputeProductStock({
      ...products[idx],
      stockBySize: { ...stockBySize }
    });
    return products[idx];
  },
  toggleProductActive(id) {
    const idx = products.findIndex((p) => p.id === id);
    if (idx === -1) return void 0;
    products[idx] = { ...products[idx], isActive: !products[idx].isActive };
    return products[idx];
  },
  deleteProduct(id) {
    const idx = products.findIndex((p) => p.id === id);
    if (idx !== -1) products.splice(idx, 1);
  },
  getCoupons(onlyActive = false) {
    return onlyActive ? coupons.filter((c) => c.isActive) : [...coupons];
  },
  createCoupon(input) {
    coupons.unshift({
      ...input,
      isActive: true,
      usageCount: 0,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    });
    return [...coupons];
  },
  toggleCoupon(code) {
    coupons = coupons.map(
      (c) => c.code === code.toUpperCase() ? { ...c, isActive: !c.isActive } : c
    );
    return [...coupons];
  },
  deleteCoupon(code) {
    coupons = coupons.filter((c) => c.code !== code.toUpperCase());
    return [...coupons];
  },
  getRawOrders() {
    return orders.map((o) => ({
      ...o,
      payment: paymentTxList.find((tx) => tx.orderId === o.id) || null
    }));
  },
  createOrder(payload) {
    const verified = [];
    let subtotal = 0;
    for (const item of payload.items) {
      const p = products.find((x) => x.id === item.productId);
      if (!p || p.isActive === false) {
        return {
          ok: false,
          status: 400,
          error: "Uma das pe\xE7as n\xE3o est\xE1 mais ativa."
        };
      }
      const curr = p.stockBySize?.[item.size] ?? 0;
      if (curr < item.quantity) {
        return {
          ok: false,
          status: 409,
          error: `Estoque insuficiente para "${p.name}" no tamanho ${item.size}.`
        };
      }
    }
    for (const item of payload.items) {
      const idx = products.findIndex((x) => x.id === item.productId);
      const p = products[idx];
      const nextStock = {
        ...p.stockBySize || { PP: 0, P: 0, M: 0, G: 0, GG: 0 }
      };
      nextStock[item.size] = Math.max(0, (nextStock[item.size] ?? 0) - item.quantity);
      products[idx] = recomputeProductStock({ ...p, stockBySize: nextStock });
      subtotal += p.price * item.quantity;
      verified.push({
        productId: p.id,
        productName: p.name,
        productImage: p.image,
        size: item.size,
        colorName: item.colorName || "Padr\xE3o",
        unitPrice: p.price,
        quantity: item.quantity
      });
    }
    subtotal = Number(subtotal.toFixed(2));
    let discountAmount = 0;
    let validCoupon = null;
    if (payload.couponCode) {
      const c = coupons.find(
        (x) => x.code === payload.couponCode.trim().toUpperCase() && x.isActive
      );
      if (c && subtotal >= c.minSubtotal) {
        discountAmount = Number((subtotal * c.discountPercent / 100).toFixed(2));
        validCoupon = c.code;
        c.usageCount += 1;
      }
    }
    const afterCoupon = Math.max(0, subtotal - discountAmount);
    const safeShipping = Number((payload.shippingCost || 0).toFixed(2));
    const merchFinal = payload.paymentMethod === "pix" ? Number((afterCoupon * 0.95).toFixed(2)) : Number(afterCoupon.toFixed(2));
    const total = Number((merchFinal + safeShipping).toFixed(2));
    const now = (/* @__PURE__ */ new Date()).toISOString();
    const created = {
      id: payload.orderId,
      customerName: payload.customerName.trim(),
      customerPhone: payload.customerPhone.trim(),
      customerEmail: payload.customerEmail?.trim() || void 0,
      customerCpf: payload.cleanCpf || void 0,
      customerCep: payload.customerCep.trim(),
      customerAddress: payload.customerAddress.trim(),
      paymentMethod: payload.paymentMethod,
      shippingMethod: payload.shippingMethod,
      shippingCost: safeShipping,
      subtotal,
      discountAmount,
      couponCode: validCoupon,
      total,
      status: payload.initialStatus,
      trackingCode: null,
      notes: null,
      createdAt: now,
      updatedAt: now,
      items: verified,
      exchangeRequests: []
    };
    orders.unshift(created);
    return { ok: true, order: created };
  },
  updateOrder(id, payload) {
    const idx = orders.findIndex((o) => o.id === id);
    if (idx === -1) return null;
    const prev = orders[idx];
    const nextStatus = payload.status || prev.status;
    if (prev.status !== "cancelado" && nextStatus === "cancelado") {
      for (const it of prev.items) {
        const pIdx = products.findIndex((p) => p.id === it.productId);
        if (pIdx !== -1 && products[pIdx].stockBySize) {
          const st = { ...products[pIdx].stockBySize };
          st[it.size] = (st[it.size] ?? 0) + it.quantity;
          products[pIdx] = recomputeProductStock({
            ...products[pIdx],
            stockBySize: st
          });
        }
      }
    }
    orders[idx] = {
      ...prev,
      status: nextStatus,
      trackingCode: payload.trackingCode !== void 0 ? payload.trackingCode : prev.trackingCode,
      notes: payload.notes !== void 0 ? payload.notes : prev.notes,
      updatedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    return orders[idx];
  },
  getRestocks() {
    return [...restocks];
  },
  addRestock(input) {
    restocks.unshift({
      id: Date.now(),
      ...input,
      notified: false,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    });
  },
  markRestock(id) {
    const r = restocks.find((x) => x.id === id);
    if (r) r.notified = true;
    return [...restocks];
  },
  saveMedia(input) {
    const meta = {
      id: input.id,
      filename: input.filename,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
      width: input.width,
      height: input.height,
      provider: input.provider,
      url: input.publicUrl,
      createdAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    mediaMap.set(input.id, { meta, binaryBase64: input.binaryBase64 });
    return meta;
  },
  getMediaBinary(id) {
    const entry = mediaMap.get(id);
    if (!entry || !entry.binaryBase64) return null;
    return {
      mimeType: entry.meta.mimeType,
      buffer: Buffer.from(entry.binaryBase64, "base64")
    };
  },
  listMedia() {
    return Array.from(mediaMap.values()).map((v) => v.meta);
  },
  deleteMedia(id) {
    mediaMap.delete(id);
  },
  getStorageSettings() {
    return { ...storageSettings };
  },
  saveStorageSettings(entries) {
    Object.assign(storageSettings, entries);
  },
  addExchange(orderId, ex) {
    const ord = orders.find((o) => o.id === orderId);
    if (ord) {
      ord.exchangeRequests = [ex, ...ord.exchangeRequests || []];
    }
  },
  updateExchangeStatus(id, status) {
    for (const o of orders) {
      if (o.exchangeRequests) {
        for (const ex of o.exchangeRequests) {
          if (ex.id === id) ex.status = status;
        }
      }
    }
  },
  savePaymentTx(tx) {
    paymentTxList.unshift(tx);
    return tx;
  },
  findPaymentTx(key) {
    return paymentTxList.find(
      (t) => t.id === key || t.externalId === key || t.orderId === key
    ) || null;
  },
  listPaymentTx(limit = 40) {
    return paymentTxList.slice(0, limit);
  },
  updatePaymentTx(id, status, paidAt, authCode) {
    const tx = paymentTxList.find((t) => t.id === id);
    if (!tx) return null;
    tx.status = status;
    tx.paidAt = paidAt;
    tx.authorizationCode = authCode;
    return tx;
  },
  addWebhook(ev) {
    webhookList.unshift(ev);
    return ev;
  },
  listWebhooks(limit = 25) {
    return webhookList.slice(0, limit);
  },
  getPaymentSettings() {
    return { ...paymentSettings };
  },
  savePaymentSettings(entries) {
    Object.assign(paymentSettings, entries);
  }
};

// server/db.ts
var { Pool } = pg;
var pgPool = null;
var sqliteDb = null;
var activeEngine = "sqlite-fallback";
var backendDriver = "memory";
var fallbackReason = null;
var lastCheckedAt = (/* @__PURE__ */ new Date()).toISOString();
function resolveDatabaseUrl() {
  const candidate = process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.NEON_DATABASE_URL || process.env.DATABASE_URL_UNPOOLED;
  if (!candidate) return void 0;
  let cleaned = candidate.trim();
  if (/^psql\s+/i.test(cleaned)) {
    cleaned = cleaned.replace(/^psql\s+/i, "").trim();
  }
  if (cleaned.startsWith("'") && cleaned.endsWith("'") || cleaned.startsWith('"') && cleaned.endsWith('"')) {
    cleaned = cleaned.slice(1, -1).trim();
  }
  return cleaned || void 0;
}
function parseSafePgMeta(rawUrl) {
  if (!rawUrl || !/^postgres(ql)?:\/\//i.test(rawUrl)) {
    return null;
  }
  try {
    const u = new URL(rawUrl);
    return {
      host: u.hostname,
      database: u.pathname.replace(/^\//, "") || "neondb",
      user: decodeURIComponent(u.username || ""),
      sslEnabled: u.searchParams.get("sslmode") !== "disable" && u.searchParams.get("ssl") !== "0",
      channelBinding: u.searchParams.get("channel_binding") === "require"
    };
  } catch {
    return null;
  }
}
function buildNeonPool(rawUrl, mode = "strict") {
  const isServerless = Boolean(
    process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
  );
  if (mode === "compat") {
    let compatUrl = rawUrl;
    try {
      const parsed = new URL(rawUrl);
      parsed.searchParams.delete("channel_binding");
      parsed.searchParams.delete("sslmode");
      compatUrl = parsed.toString();
    } catch {
      compatUrl = rawUrl.replace(/([?&])channel_binding=[^&]*&?/gi, "$1").replace(/([?&])sslmode=[^&]*&?/gi, "$1").replace(/[?&]$/, "");
    }
    return new Pool({
      connectionString: compatUrl,
      ssl: { rejectUnauthorized: false },
      max: isServerless ? 3 : 10,
      idleTimeoutMillis: isServerless ? 1e4 : 3e4,
      connectionTimeoutMillis: 9e3
    });
  }
  const normalizedUrl = rawUrl.replace(
    /sslmode=require\b/i,
    "sslmode=verify-full"
  );
  const useChannelBinding = /channel_binding=require/i.test(rawUrl);
  return new Pool({
    connectionString: normalizedUrl,
    ssl: { rejectUnauthorized: true },
    // Required by node-postgres (`pg`) when Neon enforces channel_binding=require (SCRAM-SHA-256-PLUS)
    ...{ enableChannelBinding: useChannelBinding },
    max: isServerless ? 3 : 10,
    idleTimeoutMillis: isServerless ? 1e4 : 3e4,
    connectionTimeoutMillis: 8e3
  });
}
function getNeonSchemaSql() {
  try {
    const sqlPath = path.resolve(process.cwd(), "db/neon-schema.sql");
    if (fs.existsSync(sqlPath)) {
      const diskSql = fs.readFileSync(sqlPath, "utf-8");
      if (diskSql.trim()) return diskSql;
    }
  } catch {
  }
  return NEON_SCHEMA_SQL;
}
function getDatabaseStatus() {
  const rawUrl = resolveDatabaseUrl();
  const meta = parseSafePgMeta(rawUrl);
  return {
    configuredProvider: meta ? "neon-postgresql" : "sqlite-local",
    activeEngine,
    host: meta?.host ?? null,
    database: meta?.database ?? (backendDriver === "memory" ? "memory-serverless" : "vccloset.sqlite"),
    user: meta?.user ?? null,
    sslEnabled: meta?.sslEnabled ?? false,
    channelBinding: meta?.channelBinding ?? false,
    connectedToNeon: activeEngine === "postgresql",
    fallbackReason,
    lastCheckedAt
  };
}
async function initDatabase() {
  const rawUrl = resolveDatabaseUrl();
  lastCheckedAt = (/* @__PURE__ */ new Date()).toISOString();
  if (rawUrl && /^postgres(ql)?:\/\//i.test(rawUrl)) {
    try {
      if (pgPool) {
        await pgPool.end().catch(() => {
        });
        pgPool = null;
      }
      try {
        pgPool = buildNeonPool(rawUrl, "strict");
        await pgPool.query("SELECT 1");
      } catch (strictErr) {
        if (pgPool) {
          await pgPool.end().catch(() => {
          });
          pgPool = null;
        }
        console.warn(
          "\u26A0\uFE0F Handshake estrito falhou, tentando modo TLS compat\xEDvel com Neon:",
          strictErr instanceof Error ? strictErr.message : String(strictErr)
        );
        pgPool = buildNeonPool(rawUrl, "compat");
        await pgPool.query("SELECT 1");
      }
      await initPostgresSchemaAndSeed(pgPool);
      activeEngine = "postgresql";
      backendDriver = "postgresql";
      fallbackReason = null;
      console.log("\u{1F418} Conectado ao banco Neon PostgreSQL com sucesso!");
      return getDatabaseStatus();
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      fallbackReason = `Conex\xE3o PostgreSQL indispon\xEDvel (${msg}). Fallback local ativado automaticamente para manter a loja online; verifique DATABASE_URL nas vari\xE1veis de ambiente.`;
      console.warn("\u26A0\uFE0F Neon PostgreSQL indispon\xEDvel neste ambiente:", msg);
      if (pgPool) {
        await pgPool.end().catch(() => {
        });
        pgPool = null;
      }
    }
  } else {
    fallbackReason = "DATABASE_URL PostgreSQL n\xE3o definida neste ambiente; usando armazenamento local de conting\xEAncia.";
  }
  await initSqliteFallback();
  activeEngine = "sqlite-fallback";
  return getDatabaseStatus();
}
async function retryNeonConnection() {
  return initDatabase();
}
async function initPostgresSchemaAndSeed(pool) {
  const schemaSql = getNeonSchemaSql();
  if (schemaSql) {
    await pool.query(schemaSql);
  }
  const countRes = await pool.query(
    "SELECT COUNT(*)::text AS c FROM products"
  );
  if (Number(countRes.rows[0]?.c || 0) === 0) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      for (const p of PRODUCTS) {
        const slugClean = p.slug.replace(/\s+/g, "-").toLowerCase();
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
            Boolean(p.isLimited)
          ]
        );
        const stockMap = INITIAL_STOCK_BY_PRODUCT[p.id] || {
          PP: 3,
          P: 6,
          M: 8,
          G: 5,
          GG: 2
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
      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  }
  const admRes = await pool.query(
    "SELECT COUNT(*)::text AS c FROM admins"
  );
  if (Number(admRes.rows[0]?.c || 0) === 0) {
    const seed = readAdminSeedFromEnv();
    if (seed) {
      await pool.query(
        `INSERT INTO admins (name, email, password_hash, role)
         VALUES ($1, $2, $3, $4) ON CONFLICT (email) DO NOTHING`,
        [seed.name, seed.email, bcrypt2.hashSync(seed.password, 10), "administradora"]
      );
    } else {
      console.warn(
        "\u26A0\uFE0F Nenhum admin cadastrado e ADMIN_EMAIL/ADMIN_PASSWORD n\xE3o definidos: painel sem acesso at\xE9 rodar o seed (npm run seed:admin)."
      );
    }
  }
  const ordRes = await pool.query(
    "SELECT COUNT(*)::text AS c FROM orders"
  );
  if (process.env.SEED_SAMPLE_DATA === "1" && Number(ordRes.rows[0]?.c || 0) === 0 && PRODUCTS.length >= 2) {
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
         '45700-000', 'Av. Cinquenten\xE1rio, 410, Centro \u2014 Itapetinga/BA', 'pix', 'SEDEX Expresso com Seguro',
         0, $1, 0, NULL, $2, 'enviado', 'BR849201735BR', 'Embalagem presente\xE1vel com aroma exclusivo VC Closet.', NOW() - INTERVAL '2 days', NOW() - INTERVAL '6 hours'),
        ('VC-7910', 'Mariana Alves', '(77) 99912-3456', 'mariana.alves@email.com', '12345678900',
         '45700-000', 'Av. Cinquenten\xE1rio, 410, Centro \u2014 Itapetinga/BA', 'cartao', 'Entrega Padr\xE3o (Frete Gr\xE1tis)',
         0, $3, 0, 'BEMVINDA10', $4, 'entregue', 'BR712049812BR', NULL, NOW() - INTERVAL '18 days', NOW() - INTERVAL '12 days')
      ON CONFLICT (id) DO NOTHING`,
      [
        p1.price,
        Number((p1.price * 0.95).toFixed(2)),
        p2.price,
        Number((p2.price * 0.9).toFixed(2))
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
        p1.colors[0]?.name || "Padr\xE3o",
        p1.price,
        p2.id,
        p2.name,
        p2.image,
        p2.colors[0]?.name || "Padr\xE3o",
        p2.price
      ]
    );
  }
}
function getSqlite() {
  if (!sqliteDb) {
    throw new Error("SQLite engine not initialized");
  }
  return sqliteDb;
}
function resolveWritableSqlitePath() {
  const isServerless = Boolean(
    process.env.VERCEL || process.env.AWS_LAMBDA_FUNCTION_NAME
  );
  if (isServerless) {
    return path.join(os.tmpdir(), "vccloset.sqlite");
  }
  try {
    const dataDir = path.resolve(process.cwd(), "data");
    if (!fs.existsSync(dataDir)) {
      fs.mkdirSync(dataDir, { recursive: true });
    }
    fs.accessSync(dataDir, fs.constants.W_OK);
    return path.join(dataDir, "vccloset.sqlite");
  } catch {
    return path.join(os.tmpdir(), "vccloset.sqlite");
  }
}
async function initSqliteFallback() {
  if (sqliteDb) {
    backendDriver = "sqlite";
    return;
  }
  try {
    const sqliteModuleName = "node:sqlite";
    const sqliteMod = await import(sqliteModuleName);
    const dbFilePath = resolveWritableSqlitePath();
    sqliteDb = new sqliteMod.DatabaseSync(dbFilePath);
    backendDriver = "sqlite";
  } catch (err) {
    console.warn(
      "\u2139\uFE0F node:sqlite indispon\xEDvel neste runtime Node; ativando memStore em mem\xF3ria:",
      err instanceof Error ? err.message : String(err)
    );
    sqliteDb = null;
    backendDriver = "memory";
    return;
  }
  sqliteDb.exec("PRAGMA journal_mode = WAL;");
  sqliteDb.exec("PRAGMA foreign_keys = ON;");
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
  }
  try {
    sqliteDb.exec("ALTER TABLE orders ADD COLUMN customer_cpf TEXT;");
  } catch {
  }
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const adminCount = sqliteDb.prepare("SELECT COUNT(*) as c FROM admins").get();
  if (adminCount.c === 0) {
    const seed = readAdminSeedFromEnv();
    if (seed) {
      sqliteDb.prepare(
        `INSERT INTO admins (name, email, password_hash, role, created_at)
           VALUES (?, ?, ?, ?, ?)`
      ).run(
        seed.name,
        seed.email,
        bcrypt2.hashSync(seed.password, 10),
        "administradora",
        now
      );
    } else {
      console.warn(
        "\u26A0\uFE0F Nenhum admin cadastrado e ADMIN_EMAIL/ADMIN_PASSWORD n\xE3o definidos: painel sem acesso at\xE9 rodar o seed (npm run seed:admin)."
      );
    }
  }
  const prodCount = sqliteDb.prepare("SELECT COUNT(*) as c FROM products").get();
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
      "INSERT INTO product_inventory (product_id, size, stock) VALUES (?, ?, ?)"
    );
    sqliteDb.exec("BEGIN");
    for (const p of PRODUCTS) {
      insP.run(
        p.id,
        p.slug.replace(/\s+/g, "-").toLowerCase(),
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
        GG: 2
      };
      for (const sz of ALL_SIZES) {
        insS.run(p.id, sz, stockMap[sz] ?? 0);
      }
    }
    sqliteDb.exec("COMMIT");
  }
  const coupCount = sqliteDb.prepare("SELECT COUNT(*) as c FROM coupons").get();
  if (coupCount.c === 0) {
    const insC = sqliteDb.prepare(`
      INSERT INTO coupons (code, discount_percent, min_subtotal, description, is_active, usage_count, created_at)
      VALUES (?, ?, ?, ?, 1, ?, ?)
    `);
    insC.run("BEMVINDA10", 10, 0, "10% OFF de boas-vindas na primeira compra", 18, now);
    insC.run("ATELIER15", 15, 600, "15% OFF em compras acima de R$ 600", 9, now);
    insC.run("SOLARE20", 20, 950, "20% OFF VIP na Cole\xE7\xE3o C\xE1psula acima de R$ 950", 4, now);
  }
  const sampleCheck = sqliteDb.prepare("SELECT COUNT(*) as c FROM orders WHERE id = 'VC-8421'").get();
  if (process.env.SEED_SAMPLE_DATA === "1" && sampleCheck.c === 0 && PRODUCTS.length >= 2) {
    const p1 = PRODUCTS[0];
    const p2 = PRODUCTS[1];
    const twoDaysAgo2 = new Date(Date.now() - 2 * 86400 * 1e3).toISOString();
    const sixHoursAgo2 = new Date(Date.now() - 6 * 3600 * 1e3).toISOString();
    const eighteenDaysAgo2 = new Date(Date.now() - 18 * 86400 * 1e3).toISOString();
    const twelveDaysAgo2 = new Date(Date.now() - 12 * 86400 * 1e3).toISOString();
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
      "VC-8421",
      "Mariana Alves",
      "(77) 99912-3456",
      "mariana.alves@email.com",
      "12345678900",
      "45700-000",
      "Av. Cinquenten\xE1rio, 410, Centro \u2014 Itapetinga/BA",
      "pix",
      "SEDEX Expresso com Seguro",
      0,
      p1.price,
      0,
      null,
      Number((p1.price * 0.95).toFixed(2)),
      "enviado",
      "BR849201735BR",
      "Embalagem presente\xE1vel com aroma exclusivo VC Closet.",
      twoDaysAgo2,
      sixHoursAgo2
    );
    insOI.run(
      "VC-8421",
      p1.id,
      p1.name,
      p1.image,
      "M",
      p1.colors[0]?.name || "Padr\xE3o",
      p1.price,
      1
    );
    insO.run(
      "VC-7910",
      "Mariana Alves",
      "(77) 99912-3456",
      "mariana.alves@email.com",
      "12345678900",
      "45700-000",
      "Av. Cinquenten\xE1rio, 410, Centro \u2014 Itapetinga/BA",
      "cartao",
      "Entrega Padr\xE3o (Frete Gr\xE1tis)",
      0,
      p2.price,
      Number((p2.price * 0.1).toFixed(2)),
      "BEMVINDA10",
      Number((p2.price * 0.9).toFixed(2)),
      "entregue",
      "BR712049812BR",
      null,
      eighteenDaysAgo2,
      twelveDaysAgo2
    );
    insOI.run(
      "VC-7910",
      p2.id,
      p2.name,
      p2.image,
      "P",
      p2.colors[0]?.name || "Padr\xE3o",
      p2.price,
      1
    );
  }
}
async function findAdminByEmail(email) {
  if (activeEngine === "postgresql" && pgPool) {
    const res = await pgPool.query(
      "SELECT id, name, email, password_hash, role FROM admins WHERE LOWER(email) = LOWER($1) LIMIT 1",
      [email.trim()]
    );
    return res.rows[0] || null;
  }
  if (backendDriver === "memory" || !sqliteDb) {
    return memStore.findAdmin(email);
  }
  const row = getSqlite().prepare(
    "SELECT id, name, email, password_hash, role FROM admins WHERE LOWER(email) = LOWER(?)"
  ).get(email.trim());
  return row || null;
}
function mapProductRecord(row, stockBySize) {
  const colors = typeof row.colors_json === "string" ? JSON.parse(row.colors_json || "[]") : row.colors_json || [];
  const care = typeof row.care_json === "string" ? JSON.parse(row.care_json || "[]") : row.care_json || [];
  const rawGallery = typeof row.gallery_json === "string" ? JSON.parse(row.gallery_json || "[]") : Array.isArray(row.gallery_json) ? row.gallery_json : [];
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
    originalPrice: row.original_price !== null && row.original_price !== void 0 ? Number(row.original_price) : void 0,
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
    isActive: Boolean(row.is_active)
  };
}
async function getAllProducts(onlyActive = false) {
  if (activeEngine === "postgresql" && pgPool) {
    const sql = onlyActive ? "SELECT * FROM products WHERE is_active = TRUE ORDER BY created_at DESC, id ASC" : "SELECT * FROM products ORDER BY created_at DESC, id ASC";
    const [prodRes, invRes] = await Promise.all([
      pgPool.query(sql),
      pgPool.query(
        "SELECT product_id, size, stock FROM product_inventory"
      )
    ]);
    const invMap2 = /* @__PURE__ */ new Map();
    for (const inv of invRes.rows) {
      const curr = invMap2.get(inv.product_id) || {
        PP: 0,
        P: 0,
        M: 0,
        G: 0,
        GG: 0
      };
      curr[inv.size] = Number(inv.stock);
      invMap2.set(inv.product_id, curr);
    }
    return prodRes.rows.map(
      (r) => mapProductRecord(
        r,
        invMap2.get(r.id) || { PP: 0, P: 0, M: 0, G: 0, GG: 0 }
      )
    );
  }
  if (backendDriver === "memory" || !sqliteDb) {
    return memStore.getProducts(onlyActive);
  }
  const db = getSqlite();
  const query = onlyActive ? "SELECT * FROM products WHERE is_active = 1 ORDER BY created_at DESC, id ASC" : "SELECT * FROM products ORDER BY created_at DESC, id ASC";
  const rows = db.prepare(query).all();
  const invRows = db.prepare("SELECT product_id, size, stock FROM product_inventory").all();
  const invMap = /* @__PURE__ */ new Map();
  for (const inv of invRows) {
    const curr = invMap.get(inv.product_id) || {
      PP: 0,
      P: 0,
      M: 0,
      G: 0,
      GG: 0
    };
    curr[inv.size] = inv.stock;
    invMap.set(inv.product_id, curr);
  }
  return rows.map(
    (r) => mapProductRecord(
      r,
      invMap.get(r.id) || { PP: 0, P: 0, M: 0, G: 0, GG: 0 }
    )
  );
}
async function createProductRecord(input) {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const gallery = Array.from(
    new Set([input.image, ...input.gallery || []].filter(Boolean))
  );
  if (activeEngine === "postgresql" && pgPool) {
    const client = await pgPool.connect();
    try {
      await client.query("BEGIN");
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
          input.isActive
        ]
      );
      for (const sz of ALL_SIZES) {
        await client.query(
          "INSERT INTO product_inventory (product_id, size, stock) VALUES ($1, $2, $3)",
          [input.id, sz, Math.max(0, Number(input.stockBySize[sz] ?? 0))]
        );
      }
      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  } else if (backendDriver === "memory" || !sqliteDb) {
    return memStore.createProduct(input);
  } else {
    const db = getSqlite();
    db.exec("BEGIN");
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
        "INSERT INTO product_inventory (product_id, size, stock) VALUES (?, ?, ?)"
      );
      for (const sz of ALL_SIZES) {
        ins.run(input.id, sz, Math.max(0, Number(input.stockBySize[sz] ?? 0)));
      }
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  }
  const all = await getAllProducts(false);
  return all.find((p) => p.id === input.id);
}
async function updateProductRecord(id, input) {
  const gallery = Array.from(
    new Set([input.image, ...input.gallery || []].filter(Boolean))
  );
  if (activeEngine === "postgresql" && pgPool) {
    const client = await pgPool.connect();
    try {
      await client.query("BEGIN");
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
          id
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
      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  } else if (backendDriver === "memory" || !sqliteDb) {
    return memStore.updateProduct(id, input);
  } else {
    const db = getSqlite();
    db.exec("BEGIN");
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
        (/* @__PURE__ */ new Date()).toISOString(),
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
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  }
  const all = await getAllProducts(false);
  return all.find((p) => p.id === id);
}
async function updateProductInventoryRecord(id, stockBySize) {
  if (activeEngine === "postgresql" && pgPool) {
    const client = await pgPool.connect();
    try {
      await client.query("BEGIN");
      for (const sz of ALL_SIZES) {
        await client.query(
          `INSERT INTO product_inventory (product_id, size, stock)
           VALUES ($1, $2, $3)
           ON CONFLICT (product_id, size) DO UPDATE SET stock = EXCLUDED.stock`,
          [id, sz, Math.max(0, Number(stockBySize[sz] ?? 0))]
        );
      }
      await client.query(
        "UPDATE products SET updated_at = NOW() WHERE id = $1",
        [id]
      );
      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  } else if (backendDriver === "memory" || !sqliteDb) {
    return memStore.updateInventory(id, stockBySize);
  } else {
    const db = getSqlite();
    db.exec("BEGIN");
    try {
      const up = db.prepare(`
        INSERT INTO product_inventory (product_id, size, stock)
        VALUES (?, ?, ?)
        ON CONFLICT(product_id, size) DO UPDATE SET stock = excluded.stock
      `);
      for (const sz of ALL_SIZES) {
        up.run(id, sz, Math.max(0, Number(stockBySize[sz] ?? 0)));
      }
      db.prepare("UPDATE products SET updated_at = ? WHERE id = ?").run(
        (/* @__PURE__ */ new Date()).toISOString(),
        id
      );
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  }
  const all = await getAllProducts(false);
  return all.find((p) => p.id === id);
}
async function toggleProductActiveRecord(id) {
  if (activeEngine === "postgresql" && pgPool) {
    await pgPool.query(
      "UPDATE products SET is_active = NOT is_active, updated_at = NOW() WHERE id = $1",
      [id]
    );
  } else if (backendDriver === "memory" || !sqliteDb) {
    return memStore.toggleProductActive(id);
  } else {
    getSqlite().prepare(
      "UPDATE products SET is_active = CASE WHEN is_active = 1 THEN 0 ELSE 1 END, updated_at = ? WHERE id = ?"
    ).run((/* @__PURE__ */ new Date()).toISOString(), id);
  }
  const all = await getAllProducts(false);
  return all.find((p) => p.id === id);
}
async function deleteProductRecord(id) {
  if (activeEngine === "postgresql" && pgPool) {
    await pgPool.query("DELETE FROM products WHERE id = $1", [id]);
  } else if (backendDriver === "memory" || !sqliteDb) {
    memStore.deleteProduct(id);
  } else {
    getSqlite().prepare("DELETE FROM products WHERE id = ?").run(id);
  }
}
async function getCoupons(onlyActive = false) {
  if (activeEngine === "postgresql" && pgPool) {
    const sql2 = onlyActive ? "SELECT * FROM coupons WHERE is_active = TRUE ORDER BY created_at DESC" : "SELECT * FROM coupons ORDER BY created_at DESC";
    const res = await pgPool.query(sql2);
    return res.rows.map((r) => ({
      code: r.code,
      discountPercent: Number(r.discount_percent),
      minSubtotal: Number(r.min_subtotal),
      description: r.description,
      isActive: Boolean(r.is_active),
      usageCount: Number(r.usage_count),
      createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at)
    }));
  }
  if (backendDriver === "memory" || !sqliteDb) {
    return memStore.getCoupons(onlyActive);
  }
  const sql = onlyActive ? "SELECT * FROM coupons WHERE is_active = 1 ORDER BY created_at DESC" : "SELECT * FROM coupons ORDER BY created_at DESC";
  const rows = getSqlite().prepare(sql).all();
  return rows.map((r) => ({
    code: r.code,
    discountPercent: r.discount_percent,
    minSubtotal: r.min_subtotal,
    description: r.description,
    isActive: Boolean(r.is_active),
    usageCount: r.usage_count,
    createdAt: r.created_at
  }));
}
async function createCouponRecord(input) {
  if (activeEngine === "postgresql" && pgPool) {
    await pgPool.query(
      `INSERT INTO coupons (code, discount_percent, min_subtotal, description, is_active, usage_count, created_at)
       VALUES ($1, $2, $3, $4, TRUE, 0, NOW())`,
      [input.code, input.discountPercent, input.minSubtotal, input.description]
    );
  } else if (backendDriver === "memory" || !sqliteDb) {
    return memStore.createCoupon(input);
  } else {
    getSqlite().prepare(`
        INSERT INTO coupons (code, discount_percent, min_subtotal, description, is_active, usage_count, created_at)
        VALUES (?, ?, ?, ?, 1, 0, ?)
      `).run(
      input.code,
      input.discountPercent,
      input.minSubtotal,
      input.description,
      (/* @__PURE__ */ new Date()).toISOString()
    );
  }
  return getCoupons(false);
}
async function toggleCouponRecord(code) {
  if (activeEngine === "postgresql" && pgPool) {
    await pgPool.query(
      "UPDATE coupons SET is_active = NOT is_active WHERE code = $1",
      [code.toUpperCase()]
    );
  } else if (backendDriver === "memory" || !sqliteDb) {
    return memStore.toggleCoupon(code);
  } else {
    getSqlite().prepare(
      "UPDATE coupons SET is_active = CASE WHEN is_active = 1 THEN 0 ELSE 1 END WHERE code = ?"
    ).run(code.toUpperCase());
  }
  return getCoupons(false);
}
async function deleteCouponRecord(code) {
  if (activeEngine === "postgresql" && pgPool) {
    await pgPool.query("DELETE FROM coupons WHERE code = $1", [
      code.toUpperCase()
    ]);
  } else if (backendDriver === "memory" || !sqliteDb) {
    return memStore.deleteCoupon(code);
  } else {
    getSqlite().prepare("DELETE FROM coupons WHERE code = ?").run(code.toUpperCase());
  }
  return getCoupons(false);
}
function buildTrackingEnrichment(order) {
  const createdMs = Date.parse(order.createdAt) || Date.now();
  const updatedMs = Date.parse(order.updatedAt) || createdMs;
  const isExpress = order.shippingMethod.toLowerCase().includes("sedex");
  const etaDays = isExpress ? 3 : 6;
  const etaDate = new Date(createdMs + etaDays * 86400 * 1e3);
  const estimatedDelivery = etaDate.toLocaleDateString("pt-BR", {
    day: "2-digit",
    month: "long",
    year: "numeric"
  });
  const fmtTime = (ms) => new Date(ms).toLocaleString("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
  if (order.status === "cancelado") {
    return {
      estimatedDelivery: "Pedido cancelado",
      trackingSteps: [
        {
          key: "recebido",
          title: "Pedido Recebido",
          description: "Registro inicial efetuado na plataforma.",
          location: "Atelier VC Closet \u2022 Itapetinga/BA",
          timestamp: fmtTime(createdMs),
          state: "completed"
        },
        {
          key: "pagamento",
          title: "Pedido Cancelado / Estornado",
          description: "As pe\xE7as retornaram automaticamente ao estoque dispon\xEDvel.",
          location: "Central Financeira VC Closet",
          timestamp: fmtTime(updatedMs),
          state: "cancelled"
        }
      ]
    };
  }
  const rankMap = {
    pendente: 0,
    pago: 1,
    separacao: 2,
    enviado: 3,
    entregue: 4
  };
  const rank = rankMap[order.status];
  const stepState = (stepIdx) => {
    if (rank > stepIdx) return "completed";
    if (rank === stepIdx) return rank === 4 ? "completed" : "current";
    return "upcoming";
  };
  const steps = [
    {
      key: "recebido",
      title: "Pedido Recebido",
      description: "Reserva imediata da sua numera\xE7\xE3o no estoque.",
      location: "Loja Oficial VC Closet",
      timestamp: fmtTime(createdMs),
      state: stepState(0)
    },
    {
      key: "pagamento",
      title: order.paymentMethod === "pix" ? "Pagamento PIX Confirmado" : "Confirma\xE7\xE3o de Pagamento",
      description: rank >= 1 ? "Pagamento aprovado com sucesso." : "Aguardando compensa\xE7\xE3o do pagamento.",
      location: "Gateway Seguro VC Closet",
      timestamp: rank >= 1 ? fmtTime(createdMs + 4 * 60 * 1e3) : void 0,
      state: stepState(1)
    },
    {
      key: "separacao",
      title: "Curadoria & Embalagem no Atelier",
      description: "Confer\xEAncia de acabamento, vaporiza\xE7\xE3o e caixa perfumada.",
      location: "Centro de Distribui\xE7\xE3o \u2022 Itapetinga/BA",
      timestamp: rank >= 2 ? fmtTime(createdMs + 3 * 3600 * 1e3) : void 0,
      state: stepState(2)
    },
    {
      key: "transito",
      title: "Em Tr\xE2nsito para Voc\xEA",
      description: order.trackingCode ? `${order.shippingMethod} \u2022 Objeto ${order.trackingCode} em rota.` : `Envio via ${order.shippingMethod}.`,
      location: rank >= 3 ? "Unidade Log\xEDstica Correios / Transportadora" : void 0,
      timestamp: rank >= 3 ? fmtTime(updatedMs) : void 0,
      state: stepState(3)
    },
    {
      key: "entregue",
      title: "Pedido Entregue",
      description: "Entregue no endere\xE7o cadastrado. Aproveite sua pe\xE7a!",
      location: order.customerAddress,
      timestamp: rank >= 4 ? fmtTime(updatedMs) : void 0,
      state: stepState(4)
    }
  ];
  return { trackingSteps: steps, estimatedDelivery };
}
function mapPaymentRow(r) {
  const toIso = (val) => {
    if (!val) return null;
    if (val instanceof Date) return val.toISOString();
    return String(val);
  };
  return {
    id: String(r.id),
    orderId: String(r.order_id),
    gateway: String(r.gateway || "atelier-pix"),
    externalId: r.external_id ? String(r.external_id) : null,
    method: String(r.method),
    amount: Number(r.amount),
    installments: Number(r.installments || 1),
    status: String(r.status || "pending"),
    pixQrCodeBase64: r.pix_qr_base64 ? String(r.pix_qr_base64) : null,
    pixCopyPaste: r.pix_copy_paste ? String(r.pix_copy_paste) : null,
    pixExpiresAt: toIso(r.pix_expires_at),
    cardBrand: r.card_brand ? String(r.card_brand) : null,
    cardLast4: r.card_last4 ? String(r.card_last4) : null,
    authorizationCode: r.auth_code ? String(r.auth_code) : null,
    isSandbox: Boolean(r.is_sandbox),
    paidAt: toIso(r.paid_at),
    createdAt: toIso(r.created_at) || (/* @__PURE__ */ new Date()).toISOString()
  };
}
async function getOrders() {
  if (activeEngine === "postgresql" && pgPool) {
    const [ordRes, itemRes, exRes, payRes] = await Promise.all([
      pgPool.query("SELECT * FROM orders ORDER BY created_at DESC"),
      pgPool.query("SELECT * FROM order_items ORDER BY id ASC"),
      pgPool.query("SELECT * FROM exchange_requests ORDER BY created_at DESC"),
      pgPool.query(
        "SELECT * FROM payment_transactions ORDER BY created_at DESC"
      )
    ]);
    const itemsMap2 = /* @__PURE__ */ new Map();
    for (const i of itemRes.rows) {
      const list = itemsMap2.get(i.order_id) || [];
      list.push({
        id: Number(i.id),
        productId: i.product_id,
        productName: i.product_name,
        productImage: i.product_image,
        size: i.size,
        colorName: i.color_name,
        unitPrice: Number(i.unit_price),
        quantity: Number(i.quantity)
      });
      itemsMap2.set(i.order_id, list);
    }
    const exMap2 = /* @__PURE__ */ new Map();
    for (const ex of exRes.rows) {
      const list = exMap2.get(ex.order_id) || [];
      list.push({
        id: ex.id,
        orderId: ex.order_id,
        customerName: ex.customer_name,
        customerContact: ex.customer_contact,
        productName: ex.product_name,
        currentSize: ex.current_size,
        desiredSize: ex.desired_size || null,
        requestType: ex.request_type,
        reason: ex.reason,
        status: ex.status,
        reversePostageCode: ex.reverse_postage_code,
        createdAt: ex.created_at instanceof Date ? ex.created_at.toISOString() : String(ex.created_at)
      });
      exMap2.set(ex.order_id, list);
    }
    const payMap2 = /* @__PURE__ */ new Map();
    for (const p of payRes.rows) {
      const oid = String(p.order_id);
      if (!payMap2.has(oid)) {
        payMap2.set(oid, mapPaymentRow(p));
      }
    }
    return ordRes.rows.map((o) => {
      const createdAt = o.created_at instanceof Date ? o.created_at.toISOString() : String(o.created_at);
      const updatedAt = o.updated_at instanceof Date ? o.updated_at.toISOString() : String(o.updated_at);
      const enrichment = buildTrackingEnrichment({
        status: o.status,
        paymentMethod: o.payment_method,
        shippingMethod: o.shipping_method,
        trackingCode: o.tracking_code,
        customerAddress: o.customer_address,
        createdAt,
        updatedAt
      });
      return {
        id: o.id,
        customerName: o.customer_name,
        customerPhone: o.customer_phone,
        customerEmail: o.customer_email ?? void 0,
        customerCpf: o.customer_cpf ?? void 0,
        customerCep: o.customer_cep,
        customerAddress: o.customer_address,
        paymentMethod: o.payment_method,
        shippingMethod: o.shipping_method,
        shippingCost: Number(o.shipping_cost),
        subtotal: Number(o.subtotal),
        discountAmount: Number(o.discount_amount),
        couponCode: o.coupon_code,
        total: Number(o.total),
        status: o.status,
        trackingCode: o.tracking_code,
        notes: o.notes,
        createdAt,
        updatedAt,
        items: itemsMap2.get(o.id) || [],
        exchangeRequests: exMap2.get(o.id) || [],
        payment: payMap2.get(o.id) || null,
        ...enrichment
      };
    });
  }
  if (backendDriver === "memory" || !sqliteDb) {
    return memStore.getRawOrders().map((o) => ({
      ...o,
      ...buildTrackingEnrichment({
        status: o.status,
        paymentMethod: o.paymentMethod,
        shippingMethod: o.shippingMethod,
        trackingCode: o.trackingCode,
        customerAddress: o.customerAddress,
        createdAt: o.createdAt,
        updatedAt: o.updatedAt
      })
    }));
  }
  const db = getSqlite();
  const orderRows = db.prepare("SELECT * FROM orders ORDER BY created_at DESC").all();
  const itemRows = db.prepare("SELECT * FROM order_items ORDER BY id ASC").all();
  const exRows = db.prepare("SELECT * FROM exchange_requests ORDER BY created_at DESC").all();
  const payRows = db.prepare("SELECT * FROM payment_transactions ORDER BY created_at DESC").all();
  const itemsMap = /* @__PURE__ */ new Map();
  for (const i of itemRows) {
    const oid = String(i.order_id);
    const list = itemsMap.get(oid) || [];
    list.push({
      id: Number(i.id),
      productId: String(i.product_id),
      productName: String(i.product_name),
      productImage: String(i.product_image),
      size: String(i.size),
      colorName: String(i.color_name),
      unitPrice: Number(i.unit_price),
      quantity: Number(i.quantity)
    });
    itemsMap.set(oid, list);
  }
  const exMap = /* @__PURE__ */ new Map();
  for (const ex of exRows) {
    const oid = String(ex.order_id);
    const list = exMap.get(oid) || [];
    list.push({
      id: String(ex.id),
      orderId: oid,
      customerName: String(ex.customer_name),
      customerContact: String(ex.customer_contact),
      productName: String(ex.product_name),
      currentSize: String(ex.current_size),
      desiredSize: ex.desired_size ? String(ex.desired_size) : null,
      requestType: String(ex.request_type),
      reason: String(ex.reason),
      status: String(ex.status),
      reversePostageCode: String(ex.reverse_postage_code),
      createdAt: String(ex.created_at)
    });
    exMap.set(oid, list);
  }
  const payMap = /* @__PURE__ */ new Map();
  for (const p of payRows) {
    const oid = String(p.order_id);
    if (!payMap.has(oid)) {
      payMap.set(oid, mapPaymentRow(p));
    }
  }
  return orderRows.map((o) => {
    const createdAt = String(o.created_at);
    const updatedAt = String(o.updated_at);
    const status = String(o.status);
    const paymentMethod = String(o.payment_method);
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
      updatedAt
    });
    return {
      id: String(o.id),
      customerName: String(o.customer_name),
      customerPhone: String(o.customer_phone),
      customerEmail: o.customer_email ? String(o.customer_email) : void 0,
      customerCpf: o.customer_cpf ? String(o.customer_cpf) : void 0,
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
      ...enrichment
    };
  });
}
async function createOrderAtomic(payload) {
  const orderId = `VC-${Math.floor(1e3 + Math.random() * 9e3)}`;
  const initialStatus = payload.initialStatus || "pendente";
  const cleanCpf = payload.customerCpf ? payload.customerCpf.replace(/\D/g, "").slice(0, 11) || null : null;
  if (activeEngine === "postgresql" && pgPool) {
    const client = await pgPool.connect();
    try {
      await client.query("BEGIN");
      let subtotal = 0;
      const verified = [];
      for (const item of payload.items) {
        const prodRes = await client.query(
          "SELECT id, name, image, price, is_active FROM products WHERE id = $1",
          [item.productId]
        );
        const prod = prodRes.rows[0];
        if (!prod || !prod.is_active) {
          await client.query("ROLLBACK");
          return {
            ok: false,
            status: 400,
            error: "Uma das pe\xE7as n\xE3o est\xE1 mais ativa."
          };
        }
        const invRes = await client.query(
          "SELECT stock FROM product_inventory WHERE product_id = $1 AND size = $2 FOR UPDATE",
          [item.productId, item.size]
        );
        const currentStock = Number(invRes.rows[0]?.stock ?? 0);
        if (currentStock < item.quantity) {
          await client.query("ROLLBACK");
          return {
            ok: false,
            status: 409,
            error: currentStock === 0 ? `Ops! "${prod.name}" no tamanho ${item.size} acabou de esgotar.` : `Restam apenas ${currentStock} un. de "${prod.name}" no tamanho ${item.size}.`
          };
        }
        await client.query(
          "UPDATE product_inventory SET stock = stock - $1 WHERE product_id = $2 AND size = $3",
          [item.quantity, item.productId, item.size]
        );
        const unitPrice = Number(prod.price);
        subtotal += unitPrice * item.quantity;
        verified.push({
          productId: prod.id,
          productName: prod.name,
          productImage: prod.image,
          size: item.size,
          colorName: item.colorName || "Padr\xE3o",
          unitPrice,
          quantity: item.quantity
        });
      }
      subtotal = Number(subtotal.toFixed(2));
      let discountAmount = 0;
      let validCoupon = null;
      if (payload.couponCode) {
        const cRes = await client.query(
          "SELECT code, discount_percent, min_subtotal, is_active FROM coupons WHERE code = $1",
          [payload.couponCode.trim().toUpperCase()]
        );
        const c = cRes.rows[0];
        if (c && c.is_active && subtotal >= Number(c.min_subtotal)) {
          discountAmount = Number(
            (subtotal * Number(c.discount_percent) / 100).toFixed(2)
          );
          validCoupon = c.code;
          await client.query(
            "UPDATE coupons SET usage_count = usage_count + 1 WHERE code = $1",
            [c.code]
          );
        }
      }
      const afterCoupon = Math.max(0, subtotal - discountAmount);
      const safeShipping = Number((payload.shippingCost || 0).toFixed(2));
      const merchandiseFinal = payload.paymentMethod === "pix" ? Number((afterCoupon * 0.95).toFixed(2)) : Number(afterCoupon.toFixed(2));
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
          initialStatus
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
            vi.quantity
          ]
        );
      }
      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  } else if (backendDriver === "memory" || !sqliteDb) {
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
      items: payload.items
    });
    if (!res.ok) return res;
    const allOrders2 = await getOrders();
    return { ok: true, order: allOrders2.find((o) => o.id === orderId) || res.order };
  } else {
    const db = getSqlite();
    db.exec("BEGIN IMMEDIATE");
    try {
      let subtotal = 0;
      const verified = [];
      for (const item of payload.items) {
        const prod = db.prepare(
          "SELECT id, name, image, price, is_active FROM products WHERE id = ?"
        ).get(item.productId);
        if (!prod || !prod.is_active) {
          db.exec("ROLLBACK");
          return {
            ok: false,
            status: 400,
            error: "Uma das pe\xE7as n\xE3o est\xE1 mais ativa."
          };
        }
        const inv = db.prepare(
          "SELECT stock FROM product_inventory WHERE product_id = ? AND size = ?"
        ).get(item.productId, item.size);
        const currentStock = inv?.stock ?? 0;
        if (currentStock < item.quantity) {
          db.exec("ROLLBACK");
          return {
            ok: false,
            status: 409,
            error: currentStock === 0 ? `Ops! "${prod.name}" no tamanho ${item.size} acabou de esgotar.` : `Restam apenas ${currentStock} un. de "${prod.name}" no tamanho ${item.size}.`
          };
        }
        db.prepare(
          "UPDATE product_inventory SET stock = stock - ? WHERE product_id = ? AND size = ?"
        ).run(item.quantity, item.productId, item.size);
        subtotal += prod.price * item.quantity;
        verified.push({
          productId: prod.id,
          productName: prod.name,
          productImage: prod.image,
          size: item.size,
          colorName: item.colorName || "Padr\xE3o",
          unitPrice: prod.price,
          quantity: item.quantity
        });
      }
      subtotal = Number(subtotal.toFixed(2));
      let discountAmount = 0;
      let validCoupon = null;
      if (payload.couponCode) {
        const coupon = db.prepare(
          "SELECT code, discount_percent, min_subtotal, is_active FROM coupons WHERE code = ?"
        ).get(payload.couponCode.trim().toUpperCase());
        if (coupon && coupon.is_active && subtotal >= coupon.min_subtotal) {
          discountAmount = Number(
            (subtotal * coupon.discount_percent / 100).toFixed(2)
          );
          validCoupon = coupon.code;
          db.prepare(
            "UPDATE coupons SET usage_count = usage_count + 1 WHERE code = ?"
          ).run(coupon.code);
        }
      }
      const afterCoupon = Math.max(0, subtotal - discountAmount);
      const safeShipping = Number((payload.shippingCost || 0).toFixed(2));
      const merchandiseFinal = payload.paymentMethod === "pix" ? Number((afterCoupon * 0.95).toFixed(2)) : Number(afterCoupon.toFixed(2));
      const total = Number((merchandiseFinal + safeShipping).toFixed(2));
      const now = (/* @__PURE__ */ new Date()).toISOString();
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
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  }
  const allOrders = await getOrders();
  const created = allOrders.find((o) => o.id === orderId);
  return { ok: true, order: created };
}
async function updateOrderAtomic(id, payload) {
  const existing = (await getOrders()).find((o) => o.id === id);
  if (!existing) return null;
  const nextStatus = payload.status || existing.status;
  const nextTracking = payload.trackingCode !== void 0 ? payload.trackingCode : existing.trackingCode ?? null;
  const nextNotes = payload.notes !== void 0 ? payload.notes : existing.notes ?? null;
  if (activeEngine === "postgresql" && pgPool) {
    const client = await pgPool.connect();
    try {
      await client.query("BEGIN");
      if (existing.status !== "cancelado" && nextStatus === "cancelado") {
        for (const item of existing.items) {
          await client.query(
            "UPDATE product_inventory SET stock = stock + $1 WHERE product_id = $2 AND size = $3",
            [item.quantity, item.productId, item.size]
          );
        }
      } else if (existing.status === "cancelado" && nextStatus !== "cancelado") {
        for (const item of existing.items) {
          await client.query(
            "UPDATE product_inventory SET stock = GREATEST(0, stock - $1) WHERE product_id = $2 AND size = $3",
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
      await client.query("COMMIT");
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  } else if (backendDriver === "memory" || !sqliteDb) {
    memStore.updateOrder(id, {
      status: nextStatus,
      trackingCode: nextTracking,
      notes: nextNotes
    });
  } else {
    const db = getSqlite();
    db.exec("BEGIN");
    try {
      if (existing.status !== "cancelado" && nextStatus === "cancelado") {
        const restore = db.prepare(
          "UPDATE product_inventory SET stock = stock + ? WHERE product_id = ? AND size = ?"
        );
        for (const item of existing.items) {
          restore.run(item.quantity, item.productId, item.size);
        }
      } else if (existing.status === "cancelado" && nextStatus !== "cancelado") {
        const deduct = db.prepare(
          "UPDATE product_inventory SET stock = MAX(0, stock - ?) WHERE product_id = ? AND size = ?"
        );
        for (const item of existing.items) {
          deduct.run(item.quantity, item.productId, item.size);
        }
      }
      db.prepare(`
        UPDATE orders
        SET status = ?, tracking_code = ?, notes = ?, updated_at = ?
        WHERE id = ?
      `).run(nextStatus, nextTracking, nextNotes, (/* @__PURE__ */ new Date()).toISOString(), id);
      db.exec("COMMIT");
    } catch (err) {
      db.exec("ROLLBACK");
      throw err;
    }
  }
  return (await getOrders()).find((o) => o.id === id) || null;
}
async function getRestockRequests() {
  if (activeEngine === "postgresql" && pgPool) {
    const res = await pgPool.query(
      "SELECT * FROM restock_requests ORDER BY notified ASC, created_at DESC"
    );
    return res.rows.map((r) => ({
      id: Number(r.id),
      productId: r.product_id,
      productName: r.product_name,
      size: r.size,
      customerContact: r.customer_contact,
      notified: Boolean(r.notified),
      createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at)
    }));
  }
  if (backendDriver === "memory" || !sqliteDb) {
    return memStore.getRestocks();
  }
  const rows = getSqlite().prepare(
    "SELECT * FROM restock_requests ORDER BY notified ASC, created_at DESC"
  ).all();
  return rows.map((r) => ({
    id: r.id,
    productId: r.product_id,
    productName: r.product_name,
    size: r.size,
    customerContact: r.customer_contact,
    notified: Boolean(r.notified),
    createdAt: r.created_at
  }));
}
async function createRestockRequestRecord(input) {
  if (activeEngine === "postgresql" && pgPool) {
    await pgPool.query(
      `INSERT INTO restock_requests (product_id, product_name, size, customer_contact, notified, created_at)
       VALUES ($1, $2, $3, $4, FALSE, NOW())`,
      [input.productId, input.productName, input.size, input.customerContact]
    );
  } else if (backendDriver === "memory" || !sqliteDb) {
    memStore.addRestock(input);
  } else {
    getSqlite().prepare(`
        INSERT INTO restock_requests (product_id, product_name, size, customer_contact, notified, created_at)
        VALUES (?, ?, ?, ?, 0, ?)
      `).run(
      input.productId,
      input.productName,
      input.size,
      input.customerContact,
      (/* @__PURE__ */ new Date()).toISOString()
    );
  }
}
async function markRestockNotifiedRecord(id) {
  if (activeEngine === "postgresql" && pgPool) {
    await pgPool.query(
      "UPDATE restock_requests SET notified = TRUE WHERE id = $1",
      [id]
    );
  } else if (backendDriver === "memory" || !sqliteDb) {
    return memStore.markRestock(id);
  } else {
    getSqlite().prepare("UPDATE restock_requests SET notified = 1 WHERE id = ?").run(id);
  }
  return getRestockRequests();
}
async function saveMediaAssetRecord(input) {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  if (activeEngine === "postgresql" && pgPool) {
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
        input.binaryBase64
      ]
    );
  } else if (backendDriver === "memory" || !sqliteDb) {
    return memStore.saveMedia(input);
  } else {
    getSqlite().prepare(`
        INSERT INTO media_assets (
          id, filename, mime_type, size_bytes, width, height, provider, public_url, binary_base64, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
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
    createdAt: now
  };
}
async function getMediaAssetBinary(id) {
  if (activeEngine === "postgresql" && pgPool) {
    const res = await pgPool.query(
      "SELECT mime_type, binary_base64 FROM media_assets WHERE id = $1 LIMIT 1",
      [id]
    );
    const row2 = res.rows[0];
    if (!row2 || !row2.binary_base64) return null;
    return {
      mimeType: row2.mime_type,
      buffer: Buffer.from(row2.binary_base64, "base64")
    };
  }
  if (backendDriver === "memory" || !sqliteDb) {
    return memStore.getMediaBinary(id);
  }
  const row = getSqlite().prepare(
    "SELECT mime_type, binary_base64 FROM media_assets WHERE id = ? LIMIT 1"
  ).get(id);
  if (!row || !row.binary_base64) return null;
  return {
    mimeType: row.mime_type,
    buffer: Buffer.from(row.binary_base64, "base64")
  };
}
async function listMediaAssets() {
  if (activeEngine === "postgresql" && pgPool) {
    const res = await pgPool.query(
      "SELECT id, filename, mime_type, size_bytes, width, height, provider, public_url, created_at FROM media_assets ORDER BY created_at DESC"
    );
    return res.rows.map((r) => ({
      id: r.id,
      filename: r.filename,
      mimeType: r.mime_type,
      sizeBytes: Number(r.size_bytes),
      width: r.width !== null ? Number(r.width) : null,
      height: r.height !== null ? Number(r.height) : null,
      provider: r.provider,
      url: r.public_url,
      createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at)
    }));
  }
  if (backendDriver === "memory" || !sqliteDb) {
    return memStore.listMedia();
  }
  const rows = getSqlite().prepare(
    "SELECT id, filename, mime_type, size_bytes, width, height, provider, public_url, created_at FROM media_assets ORDER BY created_at DESC"
  ).all();
  return rows.map((r) => ({
    id: r.id,
    filename: r.filename,
    mimeType: r.mime_type,
    sizeBytes: r.size_bytes,
    width: r.width,
    height: r.height,
    provider: r.provider,
    url: r.public_url,
    createdAt: r.created_at
  }));
}
async function deleteMediaAssetRecord(id) {
  if (activeEngine === "postgresql" && pgPool) {
    await pgPool.query("DELETE FROM media_assets WHERE id = $1", [id]);
  } else if (backendDriver === "memory" || !sqliteDb) {
    memStore.deleteMedia(id);
  } else {
    getSqlite().prepare("DELETE FROM media_assets WHERE id = ?").run(id);
  }
}
async function getStorageSettingsMap() {
  const map = {};
  if (activeEngine === "postgresql" && pgPool) {
    const res = await pgPool.query("SELECT key, value FROM storage_settings");
    for (const r of res.rows) {
      map[r.key] = r.value;
    }
    return map;
  }
  if (backendDriver === "memory" || !sqliteDb) {
    return memStore.getStorageSettings();
  }
  const rows = getSqlite().prepare("SELECT key, value FROM storage_settings").all();
  for (const r of rows) {
    map[r.key] = r.value;
  }
  return map;
}
async function saveStorageSettingsMap(entries) {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  if (activeEngine === "postgresql" && pgPool) {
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
  if (backendDriver === "memory" || !sqliteDb) {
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
function maskCpfForDisplay(cpf) {
  if (!cpf) return void 0;
  const d = cpf.replace(/\D/g, "");
  if (d.length !== 11) return void 0;
  return `***.${d.slice(3, 6)}.${d.slice(6, 9)}-**`;
}
async function lookupCustomerOrders(rawQuery) {
  const q = rawQuery.trim();
  if (!q || q.length < 4) {
    return { matchedBy: null, orders: [] };
  }
  const allOrders = await getOrders();
  const normalizedUpper = q.replace(/^#/, "").toUpperCase();
  const digits = q.replace(/\D/g, "");
  if (normalizedUpper.startsWith("VC-")) {
    const matched = allOrders.filter((o) => o.id.toUpperCase() === normalizedUpper).map((o) => ({
      ...o,
      customerCpf: maskCpfForDisplay(o.customerCpf)
    }));
    return { matchedBy: matched.length ? "pedido" : null, orders: matched };
  }
  if (q.includes("@")) {
    const lowerEmail = q.toLowerCase();
    const matched = allOrders.filter((o) => (o.customerEmail || "").trim().toLowerCase() === lowerEmail).map((o) => ({
      ...o,
      customerCpf: maskCpfForDisplay(o.customerCpf)
    }));
    return { matchedBy: matched.length ? "email" : null, orders: matched };
  }
  if (digits.length >= 8) {
    if (digits.length === 11) {
      const cpfMatches = allOrders.filter(
        (o) => (o.customerCpf || "").replace(/\D/g, "") === digits
      );
      if (cpfMatches.length > 0) {
        return {
          matchedBy: "cpf",
          orders: cpfMatches.map((o) => ({
            ...o,
            customerCpf: maskCpfForDisplay(o.customerCpf)
          }))
        };
      }
    }
    const tail9 = digits.slice(-9);
    const tail8 = digits.slice(-8);
    const phoneMatches = allOrders.filter((o) => {
      const pDigits = (o.customerPhone || "").replace(/\D/g, "");
      if (pDigits.length < 8) return false;
      if (digits.length >= 10 && pDigits.endsWith(digits.slice(-10))) {
        return true;
      }
      return pDigits.slice(-9) === tail9 || pDigits.slice(-8) === tail8;
    });
    if (phoneMatches.length > 0) {
      return {
        matchedBy: "whatsapp",
        orders: phoneMatches.map((o) => ({
          ...o,
          customerCpf: maskCpfForDisplay(o.customerCpf)
        }))
      };
    }
  }
  if (normalizedUpper.length >= 8) {
    const trackMatches = allOrders.filter(
      (o) => (o.trackingCode || "").toUpperCase() === normalizedUpper
    );
    if (trackMatches.length > 0) {
      return {
        matchedBy: "pedido",
        orders: trackMatches.map((o) => ({
          ...o,
          customerCpf: maskCpfForDisplay(o.customerCpf)
        }))
      };
    }
  }
  return { matchedBy: null, orders: [] };
}
async function createExchangeRequestRecord(input) {
  const allOrders = await getOrders();
  const order = allOrders.find((o) => o.id === input.orderId);
  if (!order) {
    return { ok: false, error: "Pedido n\xE3o localizado." };
  }
  if (order.status === "cancelado" || order.status === "pendente") {
    return {
      ok: false,
      error: "Trocas e devolu\xE7\xF5es est\xE3o dispon\xEDveis apenas para pedidos confirmados ou entregues."
    };
  }
  const id = `TR-${Math.floor(1e3 + Math.random() * 9e3)}`;
  const reversePostageCode = ` reversa-${Math.floor(
    1e8 + Math.random() * 9e8
  )}`.trim().toUpperCase();
  const contact = order.customerEmail || order.customerPhone;
  const now = (/* @__PURE__ */ new Date()).toISOString();
  if (activeEngine === "postgresql" && pgPool) {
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
        reversePostageCode
      ]
    );
  } else if (backendDriver === "memory" || !sqliteDb) {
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
      status: "solicitado",
      reversePostageCode,
      createdAt: now
    });
  } else {
    getSqlite().prepare(`
        INSERT INTO exchange_requests (
          id, order_id, customer_name, customer_contact, product_name,
          current_size, desired_size, request_type, reason, status, reverse_postage_code, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'solicitado', ?, ?)
      `).run(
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
      status: "solicitado",
      reversePostageCode,
      createdAt: now
    }
  };
}
async function updateExchangeRequestStatusRecord(id, status) {
  if (activeEngine === "postgresql" && pgPool) {
    await pgPool.query(
      "UPDATE exchange_requests SET status = $1 WHERE id = $2",
      [status, id]
    );
  } else if (backendDriver === "memory" || !sqliteDb) {
    memStore.updateExchangeStatus(id, status);
  } else {
    getSqlite().prepare("UPDATE exchange_requests SET status = ? WHERE id = ?").run(status, id);
  }
}
async function savePaymentTransactionRecord(input) {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const dto = {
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
    createdAt: now
  };
  if (activeEngine === "postgresql" && pgPool) {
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
        input.paidAt || null
      ]
    );
  } else if (backendDriver === "memory" || !sqliteDb) {
    return memStore.savePaymentTx(dto);
  } else {
    getSqlite().prepare(`
        INSERT INTO payment_transactions (
          id, order_id, gateway, external_id, method, amount, installments, status,
          pix_qr_base64, pix_copy_paste, pix_expires_at, card_brand, card_last4,
          auth_code, is_sandbox, paid_at, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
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
async function getPaymentByOrderId(orderId) {
  if (activeEngine === "postgresql" && pgPool) {
    const res = await pgPool.query(
      "SELECT * FROM payment_transactions WHERE order_id = $1 ORDER BY created_at DESC LIMIT 1",
      [orderId]
    );
    return res.rows[0] ? mapPaymentRow(res.rows[0]) : null;
  }
  if (backendDriver === "memory" || !sqliteDb) {
    return memStore.findPaymentTx(orderId);
  }
  const row = getSqlite().prepare(
    "SELECT * FROM payment_transactions WHERE order_id = ? ORDER BY created_at DESC LIMIT 1"
  ).get(orderId);
  return row ? mapPaymentRow(row) : null;
}
async function findPaymentTransactionFlexible(identifier) {
  if (!identifier) return null;
  if (activeEngine === "postgresql" && pgPool) {
    const res = await pgPool.query(
      "SELECT * FROM payment_transactions WHERE id = $1 OR external_id = $1 OR order_id = $1 ORDER BY created_at DESC LIMIT 1",
      [identifier]
    );
    return res.rows[0] ? mapPaymentRow(res.rows[0]) : null;
  }
  if (backendDriver === "memory" || !sqliteDb) {
    return memStore.findPaymentTx(identifier);
  }
  const row = getSqlite().prepare(
    "SELECT * FROM payment_transactions WHERE id = ? OR external_id = ? OR order_id = ? ORDER BY created_at DESC LIMIT 1"
  ).get(identifier, identifier, identifier);
  return row ? mapPaymentRow(row) : null;
}
async function listPaymentTransactions(limit = 40) {
  if (activeEngine === "postgresql" && pgPool) {
    const res = await pgPool.query(
      "SELECT * FROM payment_transactions ORDER BY created_at DESC LIMIT $1",
      [limit]
    );
    return res.rows.map((r) => mapPaymentRow(r));
  }
  if (backendDriver === "memory" || !sqliteDb) {
    return memStore.listPaymentTx(limit);
  }
  const rows = getSqlite().prepare("SELECT * FROM payment_transactions ORDER BY created_at DESC LIMIT ?").all(limit);
  return rows.map((r) => mapPaymentRow(r));
}
async function settlePaymentWebhookAtomic(input) {
  const existing = await findPaymentTransactionFlexible(input.transactionId);
  if (!existing) {
    return { payment: null, order: null };
  }
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const paidAt = input.newStatus === "approved" ? existing.paidAt || now : existing.paidAt || null;
  const authCode = input.authorizationCode || existing.authorizationCode || null;
  if (activeEngine === "postgresql" && pgPool) {
    await pgPool.query(
      `UPDATE payment_transactions
       SET status = $1, paid_at = $2, auth_code = $3, updated_at = NOW()
       WHERE id = $4`,
      [input.newStatus, paidAt, authCode, existing.id]
    );
  } else if (backendDriver === "memory" || !sqliteDb) {
    memStore.updatePaymentTx(existing.id, input.newStatus, paidAt, authCode);
  } else {
    getSqlite().prepare(`
        UPDATE payment_transactions
        SET status = ?, paid_at = ?, auth_code = ?, updated_at = ?
        WHERE id = ?
      `).run(input.newStatus, paidAt, authCode, now, existing.id);
  }
  let updatedOrder = null;
  const currentOrders = await getOrders();
  const targetOrder = currentOrders.find((o) => o.id === existing.orderId);
  if (targetOrder) {
    if (input.newStatus === "approved" && targetOrder.status === "pendente") {
      updatedOrder = await updateOrderAtomic(existing.orderId, {
        status: "pago"
      });
    } else if ((input.newStatus === "rejected" || input.newStatus === "refunded" || input.newStatus === "expired") && targetOrder.status === "pendente") {
      updatedOrder = await updateOrderAtomic(existing.orderId, {
        status: "cancelado"
      });
    } else {
      updatedOrder = targetOrder;
    }
  }
  const updatedPayment = await findPaymentTransactionFlexible(existing.id);
  return { payment: updatedPayment, order: updatedOrder };
}
async function recordWebhookEvent(input) {
  const id = `WH-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`.toUpperCase();
  const now = (/* @__PURE__ */ new Date()).toISOString();
  const evDto = {
    id,
    gateway: input.gateway,
    eventType: input.eventType,
    externalId: input.externalId,
    orderId: input.orderId,
    signatureValid: input.signatureValid,
    processedStatus: input.processedStatus,
    createdAt: now
  };
  if (activeEngine === "postgresql" && pgPool) {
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
        input.payloadJson || null
      ]
    );
  } else if (backendDriver === "memory" || !sqliteDb) {
    return memStore.addWebhook(evDto);
  } else {
    getSqlite().prepare(`
        INSERT INTO webhook_events (
          id, gateway, event_type, external_id, order_id, signature_valid, processed_status, payload_json, created_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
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
async function listWebhookEvents(limit = 25) {
  if (activeEngine === "postgresql" && pgPool) {
    const res = await pgPool.query(
      "SELECT * FROM webhook_events ORDER BY created_at DESC LIMIT $1",
      [limit]
    );
    return res.rows.map((r) => ({
      id: r.id,
      gateway: r.gateway,
      eventType: r.event_type,
      externalId: r.external_id,
      orderId: r.order_id,
      signatureValid: Boolean(r.signature_valid),
      processedStatus: r.processed_status,
      createdAt: r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at)
    }));
  }
  if (backendDriver === "memory" || !sqliteDb) {
    return memStore.listWebhooks(limit);
  }
  const rows = getSqlite().prepare("SELECT * FROM webhook_events ORDER BY created_at DESC LIMIT ?").all(limit);
  return rows.map((r) => ({
    id: String(r.id),
    gateway: String(r.gateway),
    eventType: String(r.event_type),
    externalId: r.external_id ? String(r.external_id) : null,
    orderId: r.order_id ? String(r.order_id) : null,
    signatureValid: Boolean(r.signature_valid),
    processedStatus: String(r.processed_status),
    createdAt: String(r.created_at)
  }));
}
async function getPaymentSettingsMap() {
  const map = {};
  if (activeEngine === "postgresql" && pgPool) {
    const res = await pgPool.query("SELECT key, value FROM payment_settings");
    for (const r of res.rows) {
      map[r.key] = r.value;
    }
    return map;
  }
  if (backendDriver === "memory" || !sqliteDb) {
    return memStore.getPaymentSettings();
  }
  const rows = getSqlite().prepare("SELECT key, value FROM payment_settings").all();
  for (const r of rows) {
    map[r.key] = r.value;
  }
  return map;
}
async function savePaymentSettingsMap(entries) {
  const now = (/* @__PURE__ */ new Date()).toISOString();
  if (activeEngine === "postgresql" && pgPool) {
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
  if (backendDriver === "memory" || !sqliteDb) {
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

// server/payments.ts
import crypto from "node:crypto";
import QRCode from "qrcode";
function normalizeAscii(input, maxLen) {
  return input.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^A-Za-z0-9 ./-]/g, "").trim().toUpperCase().slice(0, maxLen);
}
function emvField(id, value) {
  const len = value.length.toString().padStart(2, "0");
  return `${id}${len}${value}`;
}
function computeCrc16Ccitt(payload) {
  let crc = 65535;
  for (let i = 0; i < payload.length; i += 1) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      if ((crc & 32768) !== 0) {
        crc = (crc << 1 ^ 4129) & 65535;
      } else {
        crc = crc << 1 & 65535;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, "0");
}
function generateBcbPixBrCode(params) {
  const cleanKey = params.pixKey.trim();
  const cleanName = normalizeAscii(params.merchantName || "VC CLOSET MODA", 25) || "VC CLOSET MODA";
  const cleanCity = normalizeAscii(params.merchantCity || "ITAPETINGA", 15) || "ITAPETINGA";
  const cleanTxid = params.txid.replace(/[^A-Za-z0-9]/g, "").slice(0, 25) || "VCCLOSET01";
  const gui = emvField("00", "br.gov.bcb.pix");
  const keyField = emvField("01", cleanKey);
  const descField = params.description ? emvField("02", normalizeAscii(params.description, 30)) : "";
  const merchantAccountInfo = emvField("26", `${gui}${keyField}${descField}`);
  const amountStr = Math.max(0.01, params.amount).toFixed(2);
  const additionalData = emvField("62", emvField("05", cleanTxid));
  const withoutCrc = [
    emvField("00", "01"),
    // Payload Format Indicator
    emvField("01", "12"),
    // Point of Initiation Method (12 = Dynamic/Single-use QR)
    merchantAccountInfo,
    emvField("52", "0000"),
    // Merchant Category Code
    emvField("53", "986"),
    // Currency BRL (ISO 4217)
    emvField("54", amountStr),
    emvField("58", "BR"),
    emvField("59", cleanName),
    emvField("60", cleanCity),
    additionalData,
    "6304"
  ].join("");
  const crc = computeCrc16Ccitt(withoutCrc);
  return `${withoutCrc}${crc}`;
}
function detectBrandServer(cardNumber) {
  const d = (cardNumber || "").replace(/\D/g, "");
  if (/^4/.test(d)) return "Visa";
  if (/^(5[1-5]|2[2-7])/.test(d)) return "Mastercard";
  if (/^(4011|4312|4389|4514|4576|5041|5067|5090|6277|6362|6363|650|6516|6550)/.test(
    d
  )) {
    return "Elo";
  }
  if (/^3[47]/.test(d)) return "Amex";
  if (/^(606282|3841)/.test(d)) return "Hipercard";
  return "Mastercard";
}
async function resolvePaymentConfig() {
  const dbMap = await getPaymentSettingsMap();
  const mpAccessToken = process.env.MP_ACCESS_TOKEN || dbMap.mpAccessToken || "";
  const mpPublicKey = process.env.MP_PUBLIC_KEY || dbMap.mpPublicKey || "";
  const mpWebhookSecret = process.env.MP_WEBHOOK_SECRET || dbMap.mpWebhookSecret || "";
  const asaasApiKey = process.env.ASAAS_API_KEY || dbMap.asaasApiKey || "";
  const asaasEnvironment = (process.env.ASAAS_ENVIRONMENT || dbMap.asaasEnvironment || "sandbox") === "production" ? "production" : "sandbox";
  const asaasWebhookToken = process.env.ASAAS_WEBHOOK_TOKEN || dbMap.asaasWebhookToken || "";
  const stripeSecretKey = process.env.STRIPE_SECRET_KEY || dbMap.stripeSecretKey || "";
  const stripePublishableKey = process.env.STRIPE_PUBLISHABLE_KEY || dbMap.stripePublishableKey || "";
  const stripeWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET || dbMap.stripeWebhookSecret || "";
  const pixKey = process.env.PIX_KEY || dbMap.pixKey || "";
  const merchantName = process.env.PIX_MERCHANT_NAME || dbMap.merchantName || "VC CLOSET MODA FEMININA";
  const merchantCity = process.env.PIX_MERCHANT_CITY || dbMap.merchantCity || "ITAPETINGA";
  const webhookSecret = process.env.PAYMENT_WEBHOOK_SECRET || "";
  const preferred = dbMap.activeGateway || process.env.PAYMENT_GATEWAY || "";
  let activeGateway = "atelier-pix";
  if (preferred === "mercadopago" && mpAccessToken) {
    activeGateway = "mercadopago";
  } else if (preferred === "asaas" && asaasApiKey) {
    activeGateway = "asaas";
  } else if (preferred === "stripe" && stripeSecretKey) {
    activeGateway = "stripe";
  } else if (!preferred) {
    if (mpAccessToken) activeGateway = "mercadopago";
    else if (asaasApiKey) activeGateway = "asaas";
    else if (stripeSecretKey) activeGateway = "stripe";
  }
  const configuredViaEnv = Boolean(
    process.env.MP_ACCESS_TOKEN || process.env.ASAAS_API_KEY || process.env.STRIPE_SECRET_KEY
  );
  return {
    activeGateway,
    configuredViaEnv,
    pixKey,
    merchantName,
    merchantCity,
    webhookSecret,
    mpAccessToken,
    mpPublicKey,
    mpWebhookSecret,
    asaasApiKey,
    asaasEnvironment,
    asaasWebhookToken,
    stripeSecretKey,
    stripePublishableKey,
    stripeWebhookSecret
  };
}
async function getPaymentConfigStatus() {
  const cfg = await resolvePaymentConfig();
  return {
    activeGateway: cfg.activeGateway,
    configuredViaEnv: cfg.configuredViaEnv,
    pixKey: cfg.pixKey,
    merchantName: cfg.merchantName,
    merchantCity: cfg.merchantCity,
    hasMercadoPagoToken: Boolean(cfg.mpAccessToken),
    mercadoPagoPublicKey: cfg.mpPublicKey || void 0,
    hasAsaasApiKey: Boolean(cfg.asaasApiKey),
    asaasEnvironment: cfg.asaasEnvironment,
    hasStripeSecretKey: Boolean(cfg.stripeSecretKey),
    stripePublishableKey: cfg.stripePublishableKey || void 0,
    webhookSecretConfigured: Boolean(
      cfg.webhookSecret || cfg.mpWebhookSecret || cfg.asaasWebhookToken || cfg.stripeWebhookSecret
    )
  };
}
async function initiateOrderPayment(params) {
  const cfg = await resolvePaymentConfig();
  const { order, card } = params;
  const txId = `PAY-${Date.now().toString(36).toUpperCase()}-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
  const installments = order.paymentMethod === "cartao" ? Math.min(6, Math.max(1, Number(card?.installments || 1))) : 1;
  let gatewayUsed = cfg.activeGateway;
  let gatewayWarning;
  if (gatewayUsed === "mercadopago" && cfg.mpAccessToken) {
    try {
      const [firstName, ...restName] = order.customerName.trim().split(/\s+/);
      const lastName = restName.join(" ") || "Cliente";
      const cpfDigits = (order.customerCpf || "").replace(/\D/g, "");
      if (order.paymentMethod === "pix") {
        const mpBody = {
          transaction_amount: Number(order.total.toFixed(2)),
          description: `Pedido #${order.id} \u2014 VC Closet`,
          payment_method_id: "pix",
          external_reference: order.id,
          payer: {
            email: order.customerEmail || "cliente@vccloset.com.br",
            first_name: firstName,
            last_name: lastName,
            ...cpfDigits.length === 11 ? { identification: { type: "CPF", number: cpfDigits } } : {}
          }
        };
        const mpRes = await fetch("https://api.mercadopago.com/v1/payments", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${cfg.mpAccessToken}`,
            "Content-Type": "application/json",
            "X-Idempotency-Key": txId
          },
          body: JSON.stringify(mpBody)
        });
        const mpJson = await mpRes.json();
        if (!mpRes.ok || !mpJson.id) {
          throw new Error(mpJson.message || `Mercado Pago HTTP ${mpRes.status}`);
        }
        const copyPaste = mpJson.point_of_interaction?.transaction_data?.qr_code || "";
        const rawB64 = mpJson.point_of_interaction?.transaction_data?.qr_code_base64 || "";
        const qrDataUrl = rawB64 ? rawB64.startsWith("data:") ? rawB64 : `data:image/png;base64,${rawB64}` : copyPaste ? await QRCode.toDataURL(copyPaste, { margin: 1, width: 320 }) : null;
        const isApproved = mpJson.status === "approved";
        const saved = await savePaymentTransactionRecord({
          id: txId,
          orderId: order.id,
          gateway: "mercadopago",
          externalId: String(mpJson.id),
          method: "pix",
          amount: order.total,
          installments: 1,
          status: isApproved ? "approved" : "pending",
          pixQrCodeBase64: qrDataUrl,
          pixCopyPaste: copyPaste,
          pixExpiresAt: mpJson.date_of_expiration || new Date(Date.now() + 15 * 60 * 1e3).toISOString(),
          isSandbox: cfg.mpAccessToken.startsWith("TEST-"),
          paidAt: isApproved ? (/* @__PURE__ */ new Date()).toISOString() : null
        });
        return { payment: saved, synchronouslyApproved: isApproved };
      }
    } catch (err) {
      gatewayWarning = err instanceof Error ? `Mercado Pago indispon\xEDvel (${err.message}); gerado via PIX BCB conting\xEAncia.` : "Conting\xEAncia PIX BCB ativada.";
      gatewayUsed = "atelier-pix";
    }
  }
  if (gatewayUsed === "asaas" && cfg.asaasApiKey) {
    try {
      const baseUrl = cfg.asaasEnvironment === "production" ? "https://api.asaas.com/v3" : "https://sandbox.asaas.com/api/v3";
      const cpfDigits = (order.customerCpf || "").replace(/\D/g, "") || "24971563792";
      const custRes = await fetch(`${baseUrl}/customers`, {
        method: "POST",
        headers: {
          access_token: cfg.asaasApiKey,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          name: order.customerName,
          email: order.customerEmail || void 0,
          mobilePhone: order.customerPhone.replace(/\D/g, ""),
          cpfCnpj: cpfDigits
        })
      });
      const custJson = await custRes.json();
      if (!custRes.ok || !custJson.id) {
        throw new Error(`Asaas Customer HTTP ${custRes.status}`);
      }
      const dueDate = new Date(Date.now() + 86400 * 1e3).toISOString().slice(0, 10);
      if (order.paymentMethod === "pix") {
        const payRes = await fetch(`${baseUrl}/payments`, {
          method: "POST",
          headers: {
            access_token: cfg.asaasApiKey,
            "Content-Type": "application/json"
          },
          body: JSON.stringify({
            customer: custJson.id,
            billingType: "PIX",
            value: Number(order.total.toFixed(2)),
            dueDate,
            externalReference: order.id,
            description: `Pedido #${order.id} \u2014 VC Closet`
          })
        });
        const payJson = await payRes.json();
        if (!payRes.ok || !payJson.id) {
          throw new Error(`Asaas Payment HTTP ${payRes.status}`);
        }
        const qrRes = await fetch(`${baseUrl}/payments/${payJson.id}/pixQrCode`, {
          headers: { access_token: cfg.asaasApiKey }
        });
        const qrJson = await qrRes.json();
        const saved = await savePaymentTransactionRecord({
          id: txId,
          orderId: order.id,
          gateway: "asaas",
          externalId: payJson.id,
          method: "pix",
          amount: order.total,
          installments: 1,
          status: "pending",
          pixQrCodeBase64: qrJson.encodedImage ? `data:image/png;base64,${qrJson.encodedImage}` : null,
          pixCopyPaste: qrJson.payload || null,
          pixExpiresAt: qrJson.expirationDate || new Date(Date.now() + 15 * 60 * 1e3).toISOString(),
          isSandbox: cfg.asaasEnvironment === "sandbox",
          paidAt: null
        });
        return { payment: saved, synchronouslyApproved: false };
      }
    } catch (err) {
      gatewayWarning = err instanceof Error ? `Asaas indispon\xEDvel (${err.message}); conting\xEAncia local ativada.` : "Conting\xEAncia PIX BCB ativada.";
      gatewayUsed = "atelier-pix";
    }
  }
  if (gatewayUsed === "stripe" && cfg.stripeSecretKey) {
    try {
      const form = new URLSearchParams();
      form.set("amount", String(Math.round(order.total * 100)));
      form.set("currency", "brl");
      form.set("description", `Pedido #${order.id} \u2014 VC Closet`);
      form.set("metadata[order_id]", order.id);
      form.set("metadata[tx_id]", txId);
      if (order.paymentMethod === "pix") {
        form.append("payment_method_types[]", "pix");
      } else {
        form.append("payment_method_types[]", "card");
      }
      const stRes = await fetch("https://api.stripe.com/v1/payment_intents", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${cfg.stripeSecretKey}`,
          "Content-Type": "application/x-www-form-urlencoded"
        },
        body: form.toString()
      });
      const stJson = await stRes.json();
      if (!stRes.ok || !stJson.id) {
        throw new Error(stJson.error?.message || `Stripe HTTP ${stRes.status}`);
      }
      if (order.paymentMethod === "pix") {
        const brCode = cfg.pixKey ? generateBcbPixBrCode({
          pixKey: cfg.pixKey,
          merchantName: cfg.merchantName,
          merchantCity: cfg.merchantCity,
          amount: order.total,
          txid: order.id.replace(/[^A-Za-z0-9]/g, ""),
          description: `Pedido ${order.id}`
        }) : "";
        const qrDataUrl = brCode ? await QRCode.toDataURL(brCode, {
          margin: 1,
          width: 320,
          color: { dark: "#1B1715", light: "#FFFFFF" }
        }) : null;
        const saved = await savePaymentTransactionRecord({
          id: txId,
          orderId: order.id,
          gateway: "stripe",
          externalId: stJson.id,
          method: "pix",
          amount: order.total,
          installments: 1,
          status: stJson.status === "succeeded" ? "approved" : "pending",
          pixQrCodeBase64: qrDataUrl,
          pixCopyPaste: brCode || null,
          pixExpiresAt: new Date(Date.now() + 15 * 60 * 1e3).toISOString(),
          isSandbox: cfg.stripeSecretKey.startsWith("sk_test_"),
          paidAt: stJson.status === "succeeded" ? (/* @__PURE__ */ new Date()).toISOString() : null
        });
        return {
          payment: saved,
          synchronouslyApproved: stJson.status === "succeeded"
        };
      }
    } catch (err) {
      gatewayWarning = err instanceof Error ? `Stripe indispon\xEDvel (${err.message}); conting\xEAncia ativada.` : "Conting\xEAncia ativada.";
      gatewayUsed = "atelier-pix";
    }
  }
  if (order.paymentMethod === "pix") {
    const cleanOrderRef = order.id.replace(/[^A-Za-z0-9]/g, "");
    const externalTxId = `E90400888${Date.now().toString().slice(-10)}${cleanOrderRef}`;
    const brCode = cfg.pixKey ? generateBcbPixBrCode({
      pixKey: cfg.pixKey,
      merchantName: cfg.merchantName,
      merchantCity: cfg.merchantCity,
      amount: order.total,
      txid: `${cleanOrderRef}${Date.now().toString().slice(-6)}`,
      description: `Pedido ${order.id}`
    }) : "";
    if (!cfg.pixKey) {
      gatewayWarning = "Chave Pix da loja n\xE3o configurada (PIX_KEY): pedido registrado como pendente, sem QR Code. Fale com a loja para concluir o pagamento.";
    }
    const qrDataUrl = brCode ? await QRCode.toDataURL(brCode, {
      margin: 1,
      width: 320,
      color: { dark: "#1B1715", light: "#FFFFFF" }
    }) : null;
    const expiresAt = new Date(Date.now() + 15 * 60 * 1e3).toISOString();
    const saved = await savePaymentTransactionRecord({
      id: txId,
      orderId: order.id,
      gateway: "atelier-pix",
      externalId: externalTxId,
      method: "pix",
      amount: order.total,
      installments: 1,
      status: "pending",
      pixQrCodeBase64: qrDataUrl,
      pixCopyPaste: brCode || null,
      pixExpiresAt: expiresAt,
      isSandbox: false,
      paidAt: null
    });
    return {
      payment: saved,
      synchronouslyApproved: false,
      gatewayWarning
    };
  }
  const rawDigits = (card?.cardNumber || "").replace(/\D/g, "");
  const cardLast4 = rawDigits.length >= 4 ? rawDigits.slice(-4) : null;
  const cardBrand = detectBrandServer(rawDigits);
  const cardWarning = "Pagamento com cart\xE3o n\xE3o aprovado: nenhum gateway confirmou a transa\xE7\xE3o. O pedido n\xE3o foi pago \u2014 pague via Pix ou fale com a loja.";
  const savedCardTx = await savePaymentTransactionRecord({
    id: txId,
    orderId: order.id,
    gateway: gatewayUsed,
    externalId: `CARD-${Date.now().toString(36).toUpperCase()}`,
    method: "cartao",
    amount: order.total,
    installments,
    status: "rejected",
    cardBrand,
    cardLast4,
    authorizationCode: null,
    isSandbox: false,
    paidAt: null
  });
  return {
    payment: savedCardTx,
    synchronouslyApproved: false,
    gatewayWarning: gatewayWarning ? `${gatewayWarning} ${cardWarning}` : cardWarning
  };
}
function requireWebhookSecret(secret) {
  if (!secret || secret.length < 32) {
    throw new Error(
      "PAYMENT_WEBHOOK_SECRET ausente ou curto demais (m\xEDnimo 32 caracteres). Defina-o no ambiente."
    );
  }
  return secret;
}
function safeEqual(a, b) {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
async function signInternalWebhookPayload(rawBody) {
  const cfg = await resolvePaymentConfig();
  return crypto.createHmac("sha256", requireWebhookSecret(cfg.webhookSecret)).update(rawBody).digest("hex");
}
async function verifyInternalWebhookSignature(rawBody, signatureHeader) {
  if (!signatureHeader) return false;
  try {
    const expected = await signInternalWebhookPayload(rawBody);
    return safeEqual(expected, signatureHeader.trim());
  } catch {
    return false;
  }
}
function verifyMercadoPagoSignature(params) {
  if (!params.secret) return false;
  if (!params.xSignature) return false;
  const parts = Object.fromEntries(
    params.xSignature.split(",").map((kv) => {
      const [k, v] = kv.trim().split("=");
      return [k, v || ""];
    })
  );
  const ts = parts.ts;
  const v1 = parts.v1;
  if (!ts || !v1) return false;
  const manifest = [
    params.dataId ? `id:${params.dataId};` : "",
    params.xRequestId ? `request-id:${params.xRequestId};` : "",
    `ts:${ts};`
  ].join("");
  const computed = crypto.createHmac("sha256", params.secret).update(manifest).digest("hex");
  return safeEqual(computed, v1);
}
function verifyStripeWebhookSignature(params) {
  if (!params.secret) return false;
  if (!params.stripeSignature) return false;
  const pairs = params.stripeSignature.split(",").map((s) => s.trim().split("="));
  const t = pairs.find(([k]) => k === "t")?.[1];
  const v1 = pairs.find(([k]) => k === "v1")?.[1];
  if (!t || !v1) return false;
  const signedPayload = `${t}.${params.rawBody}`;
  const expected = crypto.createHmac("sha256", params.secret).update(signedPayload).digest("hex");
  return safeEqual(expected, v1);
}
async function processPaymentWebhookEvent(input) {
  if (!input.signatureValid) {
    await recordWebhookEvent({
      gateway: input.gateway,
      eventType: input.eventType,
      externalId: input.identifier,
      orderId: null,
      signatureValid: false,
      processedStatus: "rejected_invalid_signature",
      payloadJson: JSON.stringify(input.rawPayload || {})
    });
    return { ok: false, payment: null, order: null };
  }
  const settled = await settlePaymentWebhookAtomic({
    transactionId: input.identifier,
    newStatus: input.mappedStatus,
    authorizationCode: input.authorizationCode
  });
  await recordWebhookEvent({
    gateway: input.gateway,
    eventType: input.eventType,
    externalId: settled.payment?.externalId || input.identifier,
    orderId: settled.order?.id || settled.payment?.orderId || null,
    signatureValid: true,
    processedStatus: settled.payment ? `order_${settled.order?.status || "synced"}` : "tx_not_found",
    payloadJson: JSON.stringify(input.rawPayload || {})
  });
  return {
    ok: Boolean(settled.payment),
    payment: settled.payment,
    order: settled.order
  };
}

// server/storage.ts
import crypto2 from "node:crypto";
function slugifyName(name) {
  return name.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}
async function resolveCloudConfig() {
  const dbSettings = await getStorageSettingsMap();
  const cloudinaryCloudName = process.env.CLOUDINARY_CLOUD_NAME || dbSettings.cloudinaryCloudName || "";
  const cloudinaryApiKey = process.env.CLOUDINARY_API_KEY || dbSettings.cloudinaryApiKey || "";
  const cloudinaryApiSecret = process.env.CLOUDINARY_API_SECRET || dbSettings.cloudinaryApiSecret || "";
  const cloudinaryUploadPreset = process.env.CLOUDINARY_UPLOAD_PRESET || dbSettings.cloudinaryUploadPreset || "";
  const s3Endpoint = process.env.S3_ENDPOINT || dbSettings.s3Endpoint || "";
  const s3Region = process.env.S3_REGION || dbSettings.s3Region || "auto";
  const s3Bucket = process.env.S3_BUCKET || dbSettings.s3Bucket || "";
  const s3AccessKeyId = process.env.S3_ACCESS_KEY_ID || dbSettings.s3AccessKeyId || "";
  const s3SecretAccessKey = process.env.S3_SECRET_ACCESS_KEY || dbSettings.s3SecretAccessKey || "";
  const s3PublicUrl = process.env.S3_PUBLIC_URL || dbSettings.s3PublicUrl || "";
  const vercelBlobToken = process.env.BLOB_READ_WRITE_TOKEN || dbSettings.vercelBlobToken || "";
  const preferredProvider = dbSettings.preferredProvider;
  let provider = "neon-vault";
  let configuredViaEnv = false;
  const hasCloudinary = Boolean(cloudinaryCloudName) && (Boolean(cloudinaryUploadPreset) || Boolean(cloudinaryApiKey) && Boolean(cloudinaryApiSecret));
  const hasS3 = Boolean(s3Bucket) && Boolean(s3AccessKeyId) && Boolean(s3SecretAccessKey);
  const hasVercel = Boolean(vercelBlobToken);
  if (preferredProvider === "cloudinary" && hasCloudinary) {
    provider = "cloudinary";
  } else if (preferredProvider === "s3-r2" && hasS3) {
    provider = "s3-r2";
  } else if (preferredProvider === "vercel-blob" && hasVercel) {
    provider = "vercel-blob";
  } else if (preferredProvider === "neon-vault") {
    provider = "neon-vault";
  } else if (hasCloudinary) {
    provider = "cloudinary";
    configuredViaEnv = Boolean(process.env.CLOUDINARY_CLOUD_NAME);
  } else if (hasS3) {
    provider = "s3-r2";
    configuredViaEnv = Boolean(process.env.S3_BUCKET);
  } else if (hasVercel) {
    provider = "vercel-blob";
    configuredViaEnv = Boolean(process.env.BLOB_READ_WRITE_TOKEN);
  }
  return {
    provider,
    configuredViaEnv,
    cloudinaryCloudName,
    cloudinaryApiKey,
    cloudinaryApiSecret,
    cloudinaryUploadPreset,
    s3Endpoint,
    s3Region,
    s3Bucket,
    s3AccessKeyId,
    s3SecretAccessKey,
    s3PublicUrl,
    vercelBlobToken
  };
}
async function getStorageConfigStatus() {
  const [cfg, assets] = await Promise.all([
    resolveCloudConfig(),
    listMediaAssets()
  ]);
  const totalBytes = assets.reduce((acc, a) => acc + a.sizeBytes, 0);
  return {
    activeProvider: cfg.provider,
    configuredViaEnv: cfg.configuredViaEnv,
    cloudinaryCloudName: cfg.cloudinaryCloudName || void 0,
    cloudinaryUploadPreset: cfg.cloudinaryUploadPreset || void 0,
    s3Bucket: cfg.s3Bucket || void 0,
    s3Endpoint: cfg.s3Endpoint || void 0,
    s3Region: cfg.s3Region || void 0,
    s3PublicUrl: cfg.s3PublicUrl || void 0,
    hasVercelBlobToken: Boolean(cfg.vercelBlobToken),
    totalAssets: assets.length,
    totalBytes
  };
}
async function uploadToCloudinary(dataUrl, publicId, cfg) {
  const endpoint = `https://api.cloudinary.com/v1_1/${cfg.cloudinaryCloudName}/image/upload`;
  const form = new URLSearchParams();
  form.append("file", dataUrl);
  form.append("folder", "vccloset");
  form.append("public_id", publicId);
  if (cfg.cloudinaryUploadPreset) {
    form.append("upload_preset", cfg.cloudinaryUploadPreset);
  } else {
    const timestamp = Math.floor(Date.now() / 1e3).toString();
    const toSign = `folder=vccloset&public_id=${publicId}&timestamp=${timestamp}${cfg.cloudinaryApiSecret}`;
    const signature = crypto2.createHash("sha1").update(toSign).digest("hex");
    form.append("api_key", cfg.cloudinaryApiKey);
    form.append("timestamp", timestamp);
    form.append("signature", signature);
  }
  const res = await fetch(endpoint, {
    method: "POST",
    body: form
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Cloudinary upload falhou (${res.status}): ${errText}`);
  }
  const json = await res.json();
  return json.secure_url;
}
function hmacSha256(key, data) {
  return crypto2.createHmac("sha256", key).update(data, "utf8").digest();
}
function sha256Hex(data) {
  return crypto2.createHash("sha256").update(data).digest("hex");
}
async function uploadToS3Compatible(buffer, objectKey, mimeType, cfg) {
  const region = cfg.s3Region || "us-east-1";
  const baseEndpoint = cfg.s3Endpoint ? cfg.s3Endpoint.replace(/\/$/, "") : `https://${cfg.s3Bucket}.s3.${region}.amazonaws.com`;
  const uploadUrl = cfg.s3Endpoint ? `${baseEndpoint}/${cfg.s3Bucket}/${objectKey}` : `${baseEndpoint}/${objectKey}`;
  const parsed = new URL(uploadUrl);
  const now = /* @__PURE__ */ new Date();
  const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
  const dateStamp = amzDate.slice(0, 8);
  const payloadHash = sha256Hex(buffer);
  const canonicalHeaders = `content-type:${mimeType}
host:${parsed.host}
x-amz-content-sha256:${payloadHash}
x-amz-date:${amzDate}
`;
  const signedHeaders = "content-type;host;x-amz-content-sha256;x-amz-date";
  const canonicalRequest = [
    "PUT",
    parsed.pathname,
    "",
    canonicalHeaders,
    signedHeaders,
    payloadHash
  ].join("\n");
  const credentialScope = `${dateStamp}/${region}/s3/aws4_request`;
  const stringToSign = [
    "AWS4-HMAC-SHA256",
    amzDate,
    credentialScope,
    sha256Hex(canonicalRequest)
  ].join("\n");
  const kDate = hmacSha256(`AWS4${cfg.s3SecretAccessKey}`, dateStamp);
  const kRegion = hmacSha256(kDate, region);
  const kService = hmacSha256(kRegion, "s3");
  const kSigning = hmacSha256(kService, "aws4_request");
  const signature = hmacSha256(kSigning, stringToSign).toString("hex");
  const authorization = `AWS4-HMAC-SHA256 Credential=${cfg.s3AccessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;
  const res = await fetch(uploadUrl, {
    method: "PUT",
    headers: {
      "Content-Type": mimeType,
      "x-amz-content-sha256": payloadHash,
      "x-amz-date": amzDate,
      Authorization: authorization
    },
    body: new Uint8Array(buffer)
  });
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`S3/R2 upload falhou (${res.status}): ${errText}`);
  }
  if (cfg.s3PublicUrl) {
    return `${cfg.s3PublicUrl.replace(/\/$/, "")}/${objectKey}`;
  }
  return uploadUrl;
}
async function uploadToVercelBlob(buffer, pathname, mimeType, cfg) {
  const res = await fetch(
    `https://blob.vercel-storage.com/vccloset/${pathname}`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${cfg.vercelBlobToken}`,
        "x-api-version": "7",
        "x-content-type": mimeType
      },
      body: new Uint8Array(buffer)
    }
  );
  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Vercel Blob upload falhou (${res.status}): ${errText}`);
  }
  const data = await res.json();
  return data.url;
}
async function uploadProductMedia(input) {
  const match = input.dataUrl.match(
    /^data:image\/(png|jpeg|jpg|webp);base64,(.+)$/
  );
  if (!match) {
    throw new Error("Formato inv\xE1lido. Use imagens WEBP, JPG ou PNG.");
  }
  const ext = match[1] === "jpeg" ? "jpg" : match[1];
  const mimeType = `image/${match[1] === "jpg" ? "jpeg" : match[1]}`;
  const base64Payload = match[2];
  const buffer = Buffer.from(base64Payload, "base64");
  const safeBase = slugifyName(input.filename.replace(/\.[^.]+$/, "")) || "peca-vccloset";
  const assetId = `med-${Date.now().toString(36)}-${crypto2.randomBytes(3).toString("hex")}`;
  const finalFilename = `${safeBase}-${assetId.slice(-4)}.${ext}`;
  const cfg = await resolveCloudConfig();
  let usedProvider = cfg.provider;
  let publicUrl = `/api/media/${assetId}.${ext}`;
  let storeBinaryInDb = base64Payload;
  let fallbackWarning;
  if (cfg.provider !== "neon-vault") {
    try {
      if (cfg.provider === "cloudinary") {
        publicUrl = await uploadToCloudinary(
          input.dataUrl,
          `${safeBase}-${assetId}`,
          cfg
        );
        storeBinaryInDb = null;
      } else if (cfg.provider === "s3-r2") {
        publicUrl = await uploadToS3Compatible(
          buffer,
          `vccloset/${finalFilename}`,
          mimeType,
          cfg
        );
        storeBinaryInDb = null;
      } else if (cfg.provider === "vercel-blob") {
        publicUrl = await uploadToVercelBlob(
          buffer,
          finalFilename,
          mimeType,
          cfg
        );
        storeBinaryInDb = null;
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      console.warn(
        `\u26A0\uFE0F Upload externo (${cfg.provider}) indispon\xEDvel; salvando no Neon Media Vault:`,
        msg
      );
      usedProvider = "neon-vault";
      publicUrl = `/api/media/${assetId}.${ext}`;
      storeBinaryInDb = base64Payload;
      fallbackWarning = `Provedor externo indispon\xEDvel neste ambiente (${msg}). Foto persistida com seguran\xE7a no Media Vault do banco!`;
    }
  }
  const asset = await saveMediaAssetRecord({
    id: assetId,
    filename: finalFilename,
    mimeType,
    sizeBytes: buffer.byteLength,
    width: input.width ?? null,
    height: input.height ?? null,
    provider: usedProvider,
    publicUrl,
    binaryBase64: storeBinaryInDb
  });
  return { asset, fallbackWarning };
}

// server/index.ts
function requireSecret(name) {
  const value = process.env[name] || "";
  if (value.length < 32) {
    throw new Error(
      `${name} ausente ou curto demais (m\xEDnimo 32 caracteres). Defina-o no ambiente (ex.: openssl rand -hex 32); n\xE3o h\xE1 valor padr\xE3o.`
    );
  }
  return value;
}
var JWT_SECRET = requireSecret("JWT_SECRET");
requireSecret("PAYMENT_WEBHOOK_SECRET");
readAdminSeedFromEnv();
var PORT = Number(process.env.PORT || 5173);
var IS_PROD = process.env.NODE_ENV === "production";
function requireAdmin(req, res, next) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({ error: "N\xE3o autorizado. Fa\xE7a login no painel." });
    return;
  }
  const token = authHeader.slice(7);
  try {
    const decoded = jwt.verify(token, JWT_SECRET);
    req.admin = decoded;
    next();
  } catch {
    res.status(401).json({ error: "Sess\xE3o expirada. Fa\xE7a login novamente." });
  }
}
function slugify(text) {
  return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}
async function buildApiExpressApp() {
  await initDatabase();
  const app = express();
  const jsonParser = express.json({
    limit: "10mb",
    verify: (req, _res, buf) => {
      req.rawBody = buf.toString("utf8");
    }
  });
  app.use((req, res, next) => {
    const incoming = req;
    if (incoming.body !== void 0 && incoming.body !== null && typeof incoming.body === "object" && !Buffer.isBuffer(incoming.body)) {
      if (!incoming.rawBody) {
        try {
          incoming.rawBody = JSON.stringify(incoming.body);
        } catch {
          incoming.rawBody = "";
        }
      }
      next();
      return;
    }
    if (Buffer.isBuffer(incoming.body) || typeof incoming.body === "string") {
      const raw = Buffer.isBuffer(incoming.body) ? incoming.body.toString("utf8") : incoming.body;
      incoming.rawBody = raw;
      try {
        incoming.body = raw.trim() ? JSON.parse(raw) : {};
      } catch {
        incoming.body = {};
      }
      next();
      return;
    }
    jsonParser(req, res, (err) => {
      if (err) {
        res.status(400).json({ error: "Corpo JSON da requisi\xE7\xE3o inv\xE1lido." });
        return;
      }
      if (req.body === void 0) {
        req.body = {};
      }
      next();
    });
  });
  try {
    const uploadsDir = path2.resolve(process.cwd(), "public/uploads");
    if (fs2.existsSync(uploadsDir)) {
      app.use("/uploads", express.static(uploadsDir));
    }
  } catch {
  }
  app.get("/api/media/:rawId", async (req, res) => {
    const rawId = String(req.params.rawId || "");
    const assetId = rawId.replace(/\.[a-z0-9]+$/i, "");
    const etag = `"${assetId}"`;
    if (req.headers["if-none-match"] === etag) {
      res.status(304).end();
      return;
    }
    try {
      const media = await getMediaAssetBinary(assetId);
      if (!media) {
        res.status(404).send("Imagem n\xE3o encontrada.");
        return;
      }
      res.setHeader("Content-Type", media.mimeType);
      res.setHeader("Content-Length", String(media.buffer.byteLength));
      res.setHeader("ETag", etag);
      res.setHeader(
        "Cache-Control",
        "public, max-age=31536000, s-maxage=31536000, immutable"
      );
      res.send(media.buffer);
    } catch (err) {
      console.error(err);
      res.status(500).send("Erro ao carregar m\xEDdia.");
    }
  });
  app.get("/api/storefront", async (_req, res) => {
    try {
      const [products2, coupons2] = await Promise.all([
        getAllProducts(true),
        getCoupons(true)
      ]);
      res.json({ products: products2, coupons: coupons2 });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Erro ao carregar vitrine." });
    }
  });
  app.post("/api/restock-requests", async (req, res) => {
    const { productId, productName, size, customerContact } = req.body;
    if (!productId || !size || !customerContact?.trim()) {
      res.status(400).json({ error: "Informe seu WhatsApp ou e-mail." });
      return;
    }
    try {
      await createRestockRequestRecord({
        productId,
        productName: productName || "Pe\xE7a VC Closet",
        size,
        customerContact: customerContact.trim()
      });
      res.status(201).json({
        ok: true,
        message: "Aviso registrado! Avisaremos assim que este tamanho voltar."
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Erro ao salvar aviso de reposi\xE7\xE3o." });
    }
  });
  app.post("/api/orders", async (req, res) => {
    const {
      customerName,
      customerPhone,
      customerEmail,
      customerCpf,
      customerCep,
      customerAddress,
      paymentMethod,
      shippingMethod,
      shippingCost,
      couponCode,
      card,
      items
    } = req.body;
    if (!customerName?.trim() || !customerAddress?.trim() || !items?.length) {
      res.status(400).json({ error: "Preencha nome, endere\xE7o e adicione itens \xE0 sacola." });
      return;
    }
    if (paymentMethod === "cartao") {
      const digits = (card?.cardNumber || "").replace(/\D/g, "");
      if (digits.length < 13 || !card?.holderName?.trim() || !card?.cvv) {
        res.status(400).json({
          error: "Preencha n\xFAmero v\xE1lido do cart\xE3o, nome impresso, validade e CVV."
        });
        return;
      }
    }
    try {
      const result = await createOrderAtomic({
        customerName,
        customerPhone: customerPhone || "N\xE3o informado",
        customerEmail,
        customerCpf,
        customerCep: customerCep || "00000-000",
        customerAddress,
        paymentMethod,
        shippingMethod: shippingMethod || "Entrega Padr\xE3o",
        shippingCost: shippingCost || 0,
        couponCode,
        initialStatus: "pendente",
        items
      });
      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }
      const payResult = await initiateOrderPayment({
        order: result.order,
        card
      });
      let finalOrder = result.order;
      if (payResult.synchronouslyApproved && payResult.payment.status === "approved") {
        const updated = await updateOrderAtomic(result.order.id, {
          status: "pago"
        });
        if (updated) finalOrder = updated;
      } else if (payResult.payment.status === "rejected") {
        const updated = await updateOrderAtomic(result.order.id, {
          status: "cancelado"
        });
        if (updated) finalOrder = updated;
        res.status(402).json({
          error: payResult.gatewayWarning || "Pagamento n\xE3o aprovado. O pedido n\xE3o foi pago.",
          order: { ...finalOrder, payment: payResult.payment },
          payment: payResult.payment,
          gatewayWarning: payResult.gatewayWarning
        });
        return;
      }
      res.status(201).json({
        order: { ...finalOrder, payment: payResult.payment },
        payment: payResult.payment,
        gatewayWarning: payResult.gatewayWarning
      });
    } catch (err) {
      console.error("Order creation error:", err);
      res.status(500).json({ error: "Erro interno ao processar o pedido." });
    }
  });
  app.get("/api/orders/:id/payment", async (req, res) => {
    const orderId = String(req.params.id);
    try {
      const all = await getOrders();
      const order = all.find((o) => o.id === orderId);
      if (!order) {
        res.status(404).json({ error: "Pedido n\xE3o encontrado." });
        return;
      }
      let payment = await getPaymentByOrderId(orderId);
      if (!payment && order.status === "pendente" && order.paymentMethod === "pix") {
        const generated = await initiateOrderPayment({ order });
        payment = generated.payment;
      }
      res.json({
        orderId: order.id,
        orderStatus: order.status,
        payment
      });
    } catch (err) {
      console.error("Payment status error:", err);
      res.status(500).json({ error: "Erro ao consultar status do pagamento." });
    }
  });
  app.post("/api/webhooks/payment", async (req, res) => {
    const rawBody = req.rawBody || JSON.stringify(req.body || {});
    const sig = req.headers["x-vccloset-signature"];
    const valid = await verifyInternalWebhookSignature(rawBody, sig);
    const body = req.body;
    const identifier = body.transactionId || body.externalId || body.orderId || "";
    const allowedStatuses = [
      "pending",
      "approved",
      "rejected",
      "refunded",
      "expired"
    ];
    const mappedStatus = valid && body.status && allowedStatuses.includes(body.status) ? body.status : "pending";
    const outcome = await processPaymentWebhookEvent({
      gateway: "atelier-pix",
      eventType: body.event || "payment.updated",
      identifier,
      mappedStatus,
      signatureValid: valid,
      rawPayload: body
    });
    if (!valid) {
      res.status(401).json({ error: "Assinatura HMAC inv\xE1lida." });
      return;
    }
    res.json({ received: true, orderStatus: outcome.order?.status });
  });
  app.post("/api/webhooks/mercadopago", async (req, res) => {
    const cfg = await resolvePaymentConfig();
    const body = req.body;
    const dataId = String(
      body.data?.id || req.query["data.id"] || ""
    );
    const sigValid = verifyMercadoPagoSignature({
      xSignature: req.headers["x-signature"],
      xRequestId: req.headers["x-request-id"],
      dataId,
      secret: cfg.mpWebhookSecret
    });
    let mappedStatus = "pending";
    if (cfg.mpAccessToken && dataId && sigValid) {
      try {
        const mpCheck = await fetch(
          `https://api.mercadopago.com/v1/payments/${dataId}`,
          { headers: { Authorization: `Bearer ${cfg.mpAccessToken}` } }
        );
        if (mpCheck.ok) {
          const mpData = await mpCheck.json();
          if (mpData.status === "approved") mappedStatus = "approved";
          else if (mpData.status === "rejected" || mpData.status === "cancelled") {
            mappedStatus = "rejected";
          } else if (mpData.status === "refunded") {
            mappedStatus = "refunded";
          } else {
            mappedStatus = "pending";
          }
        }
      } catch {
      }
    }
    const outcome = await processPaymentWebhookEvent({
      gateway: "mercadopago",
      eventType: body.action || body.type || "payment.updated",
      identifier: dataId,
      mappedStatus,
      signatureValid: sigValid,
      rawPayload: body
    });
    if (!sigValid) {
      res.status(401).json({ error: "Assinatura Mercado Pago inv\xE1lida." });
      return;
    }
    res.status(200).json({ received: true, ok: outcome.ok });
  });
  app.post("/api/webhooks/asaas", async (req, res) => {
    const cfg = await resolvePaymentConfig();
    const headerToken = req.headers["asaas-access-token"];
    const sigValid = Boolean(cfg.asaasWebhookToken) && headerToken === cfg.asaasWebhookToken;
    const body = req.body;
    const event = body.event || "PAYMENT_CONFIRMED";
    let mappedStatus = "pending";
    if (event === "PAYMENT_RECEIVED" || event === "PAYMENT_CONFIRMED") {
      mappedStatus = "approved";
    } else if (event === "PAYMENT_REFUNDED") {
      mappedStatus = "refunded";
    } else if (event === "PAYMENT_DELETED" || event === "PAYMENT_OVERDUE") {
      mappedStatus = "expired";
    }
    const identifier = body.payment?.id || body.payment?.externalReference || "";
    const outcome = await processPaymentWebhookEvent({
      gateway: "asaas",
      eventType: event,
      identifier,
      mappedStatus,
      signatureValid: sigValid,
      rawPayload: body
    });
    if (!sigValid) {
      res.status(401).json({ error: "Token Asaas inv\xE1lido." });
      return;
    }
    res.status(200).json({ received: true, ok: outcome.ok });
  });
  app.post("/api/webhooks/stripe", async (req, res) => {
    const cfg = await resolvePaymentConfig();
    const rawBody = req.rawBody || JSON.stringify(req.body || {});
    const sigValid = verifyStripeWebhookSignature({
      rawBody,
      stripeSignature: req.headers["stripe-signature"],
      secret: cfg.stripeWebhookSecret
    });
    const body = req.body;
    const eventType = body.type || "payment_intent.succeeded";
    let mappedStatus = "pending";
    if (eventType === "payment_intent.succeeded" || eventType === "checkout.session.completed") {
      mappedStatus = "approved";
    } else if (eventType === "payment_intent.payment_failed") {
      mappedStatus = "rejected";
    } else if (eventType === "charge.refunded") {
      mappedStatus = "refunded";
    }
    const identifier = body.data?.object?.metadata?.tx_id || body.data?.object?.id || body.data?.object?.metadata?.order_id || "";
    const outcome = await processPaymentWebhookEvent({
      gateway: "stripe",
      eventType,
      identifier,
      mappedStatus,
      signatureValid: sigValid,
      rawPayload: body
    });
    if (!sigValid) {
      res.status(400).json({ error: "Stripe-Signature inv\xE1lida." });
      return;
    }
    res.status(200).json({ received: true, ok: outcome.ok });
  });
  app.post("/api/customer/orders/lookup", async (req, res) => {
    const { query } = req.body;
    if (!query || query.trim().length < 4) {
      res.status(400).json({
        error: "Informe seu e-mail, CPF, WhatsApp ou c\xF3digo do pedido (ex: VC-8421)."
      });
      return;
    }
    try {
      const result = await lookupCustomerOrders(query);
      res.json(result);
    } catch (err) {
      console.error("Customer lookup error:", err);
      res.status(500).json({ error: "Erro ao consultar pedidos no banco de dados." });
    }
  });
  app.post("/api/customer/orders/:id/exchange", async (req, res) => {
    const orderId = String(req.params.id);
    const { productName, currentSize, desiredSize, requestType, reason } = req.body;
    if (!productName || !currentSize || !reason?.trim()) {
      res.status(400).json({
        error: "Selecione a pe\xE7a, o tamanho e informe o motivo da solicita\xE7\xE3o."
      });
      return;
    }
    try {
      const result = await createExchangeRequestRecord({
        orderId,
        productName,
        currentSize,
        desiredSize: requestType === "troca_tamanho" ? desiredSize || "M" : null,
        requestType: requestType || "troca_tamanho",
        reason
      });
      if (!result.ok) {
        res.status(400).json({ error: result.error });
        return;
      }
      res.status(201).json({ exchange: result.exchange });
    } catch (err) {
      console.error("Exchange request error:", err);
      res.status(500).json({ error: "N\xE3o foi poss\xEDvel registrar a solicita\xE7\xE3o de troca." });
    }
  });
  app.patch(
    "/api/admin/exchange-requests/:id",
    requireAdmin,
    async (req, res) => {
      const id = String(req.params.id);
      const { status } = req.body;
      if (status) {
        await updateExchangeRequestStatusRecord(id, status);
      }
      const orders2 = await getOrders();
      res.json({ orders: orders2 });
    }
  );
  app.post("/api/auth/login", async (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) {
      res.status(400).json({ error: "Informe e-mail e senha." });
      return;
    }
    try {
      const admin = await findAdminByEmail(email);
      if (!admin || !bcrypt3.compareSync(password, admin.password_hash)) {
        res.status(401).json({ error: "Credenciais inv\xE1lidas." });
        return;
      }
      const payload = {
        adminId: admin.id,
        email: admin.email,
        name: admin.name,
        role: admin.role
      };
      const token = jwt.sign(payload, JWT_SECRET, { expiresIn: "7d" });
      res.json({ token, admin: payload });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Falha ao autenticar." });
    }
  });
  app.get("/api/auth/me", requireAdmin, (req, res) => {
    const admin = req.admin;
    res.json({ admin });
  });
  app.get("/api/admin/db-status", requireAdmin, (_req, res) => {
    res.json({
      status: getDatabaseStatus(),
      neonSchemaSql: getNeonSchemaSql()
    });
  });
  app.post("/api/admin/db-reconnect", requireAdmin, async (_req, res) => {
    const status = await retryNeonConnection();
    res.json({ status });
  });
  app.get("/api/admin/stats", requireAdmin, async (_req, res) => {
    try {
      const [products2, orders2, restocks2] = await Promise.all([
        getAllProducts(false),
        getOrders(),
        getRestockRequests()
      ]);
      const approvedStatuses = /* @__PURE__ */ new Set([
        "pago",
        "separacao",
        "enviado",
        "entregue"
      ]);
      let approvedRevenue = 0;
      let pendingRevenue = 0;
      let validOrdersCount = 0;
      const ordersByStatus = {
        pendente: 0,
        pago: 0,
        separacao: 0,
        enviado: 0,
        entregue: 0,
        cancelado: 0
      };
      const prodCategoryMap = /* @__PURE__ */ new Map();
      for (const p of products2) {
        prodCategoryMap.set(p.id, p.categoryLabel);
      }
      const categoryTotals = /* @__PURE__ */ new Map();
      for (const o of orders2) {
        ordersByStatus[o.status] = (ordersByStatus[o.status] || 0) + 1;
        if (approvedStatuses.has(o.status)) {
          approvedRevenue += o.total;
          validOrdersCount += 1;
        } else if (o.status === "pendente") {
          pendingRevenue += o.total;
          validOrdersCount += 1;
        }
        if (o.status !== "cancelado") {
          for (const item of o.items) {
            const catLabel = prodCategoryMap.get(item.productId) || "Outras Pe\xE7as";
            const curr = categoryTotals.get(catLabel) || {
              categoryLabel: catLabel,
              revenue: 0,
              units: 0
            };
            curr.revenue += item.unitPrice * item.quantity;
            curr.units += item.quantity;
            categoryTotals.set(catLabel, curr);
          }
        }
      }
      const activeProducts = products2.filter((p) => p.isActive);
      const totalUnitsInStock = activeProducts.reduce(
        (acc, p) => acc + (p.totalStock || 0),
        0
      );
      const lowStockAlerts = [];
      for (const p of activeProducts) {
        if (!p.stockBySize) continue;
        for (const sz of ALL_SIZES) {
          const qty = p.stockBySize[sz] ?? 0;
          if (qty <= 2) {
            lowStockAlerts.push({
              productId: p.id,
              productName: p.name,
              productImage: p.image,
              size: sz,
              stock: qty
            });
          }
        }
      }
      lowStockAlerts.sort((a, b) => a.stock - b.stock);
      const stats = {
        approvedRevenue: Number(approvedRevenue.toFixed(2)),
        pendingRevenue: Number(pendingRevenue.toFixed(2)),
        totalOrders: validOrdersCount,
        averageTicket: validOrdersCount > 0 ? Number(
          ((approvedRevenue + pendingRevenue) / validOrdersCount).toFixed(
            2
          )
        ) : 0,
        activeProductsCount: activeProducts.length,
        totalUnitsInStock,
        lowStockAlerts: lowStockAlerts.slice(0, 12),
        ordersByStatus,
        salesByCategory: Array.from(categoryTotals.values()).sort(
          (a, b) => b.revenue - a.revenue
        ),
        pendingRestockCount: restocks2.filter((r) => !r.notified).length
      };
      res.json(stats);
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Erro ao calcular estat\xEDsticas." });
    }
  });
  app.get("/api/admin/products", requireAdmin, async (_req, res) => {
    const products2 = await getAllProducts(false);
    res.json({ products: products2 });
  });
  app.post("/api/admin/upload", requireAdmin, async (req, res) => {
    const { filename, dataUrl, width, height } = req.body;
    if (!dataUrl || !dataUrl.startsWith("data:image/")) {
      res.status(400).json({ error: "Formato de imagem inv\xE1lido." });
      return;
    }
    try {
      const { asset, fallbackWarning } = await uploadProductMedia({
        filename: filename || "peca-vccloset",
        dataUrl,
        width: width ?? null,
        height: height ?? null
      });
      res.status(201).json({
        url: asset.url,
        asset,
        fallbackWarning
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Erro no upload.";
      res.status(400).json({ error: msg });
    }
  });
  app.get("/api/admin/media", requireAdmin, async (_req, res) => {
    try {
      const [assets, config] = await Promise.all([
        listMediaAssets(),
        getStorageConfigStatus()
      ]);
      res.json({ assets, config });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Erro ao listar biblioteca de m\xEDdia." });
    }
  });
  app.delete("/api/admin/media/:id", requireAdmin, async (req, res) => {
    const id = String(req.params.id);
    await deleteMediaAssetRecord(id);
    const [assets, config] = await Promise.all([
      listMediaAssets(),
      getStorageConfigStatus()
    ]);
    res.json({ assets, config });
  });
  app.put("/api/admin/storage-config", requireAdmin, async (req, res) => {
    const body = req.body;
    const cleanEntries = {};
    const allowedKeys = [
      "preferredProvider",
      "cloudinaryCloudName",
      "cloudinaryApiKey",
      "cloudinaryApiSecret",
      "cloudinaryUploadPreset",
      "s3Endpoint",
      "s3Region",
      "s3Bucket",
      "s3AccessKeyId",
      "s3SecretAccessKey",
      "s3PublicUrl",
      "vercelBlobToken"
    ];
    for (const k of allowedKeys) {
      if (body[k] !== void 0) {
        cleanEntries[k] = String(body[k]).trim();
      }
    }
    await saveStorageSettingsMap(cleanEntries);
    const config = await getStorageConfigStatus();
    res.json({ config });
  });
  app.get("/api/admin/payments", requireAdmin, async (_req, res) => {
    try {
      const [transactions, webhooks, config] = await Promise.all([
        listPaymentTransactions(40),
        listWebhookEvents(25),
        getPaymentConfigStatus()
      ]);
      res.json({ transactions, webhooks, config });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Erro ao carregar dados de pagamentos." });
    }
  });
  app.put("/api/admin/payment-config", requireAdmin, async (req, res) => {
    const body = req.body;
    const cleanEntries = {};
    const allowedKeys = [
      "activeGateway",
      "pixKey",
      "merchantName",
      "merchantCity",
      "webhookSecret",
      "mpAccessToken",
      "mpPublicKey",
      "mpWebhookSecret",
      "asaasApiKey",
      "asaasEnvironment",
      "asaasWebhookToken",
      "stripeSecretKey",
      "stripePublishableKey",
      "stripeWebhookSecret"
    ];
    for (const k of allowedKeys) {
      if (body[k] !== void 0) {
        cleanEntries[k] = String(body[k]).trim();
      }
    }
    await savePaymentSettingsMap(cleanEntries);
    const config = await getPaymentConfigStatus();
    res.json({ config });
  });
  app.post("/api/admin/payments/:id/settle", requireAdmin, async (req, res) => {
    const id = String(req.params.id);
    const { status } = req.body;
    const nextStatus = status || "approved";
    const tx = await findPaymentTransactionFlexible(id);
    if (!tx) {
      res.status(404).json({ error: "Transa\xE7\xE3o n\xE3o encontrada." });
      return;
    }
    const outcome = await processPaymentWebhookEvent({
      gateway: tx.gateway,
      eventType: `admin.webhook.${nextStatus}`,
      identifier: tx.id,
      mappedStatus: nextStatus,
      signatureValid: true,
      authorizationCode: nextStatus === "approved" ? `ADM-${Date.now().toString().slice(-6)}` : null,
      rawPayload: { source: "admin_manual_webhook", status: nextStatus }
    });
    res.json({ ok: outcome.ok, payment: outcome.payment, order: outcome.order });
  });
  app.post("/api/admin/products", requireAdmin, async (req, res) => {
    const body = req.body;
    if (!body.name?.trim() || !body.price) {
      res.status(400).json({ error: "Nome e pre\xE7o da pe\xE7a s\xE3o obrigat\xF3rios." });
      return;
    }
    const id = `vc-${Date.now().toString().slice(-5)}`;
    const slug = `${slugify(body.name)}-${id.slice(-3)}`;
    const category = body.category || "vestidos";
    const categoryLabel = CATEGORY_LABELS[category] || "Vestidos";
    try {
      const created = await createProductRecord({
        id,
        slug,
        name: body.name.trim(),
        subtitle: (body.subtitle || "Pe\xE7a autoral com acabamento de atelier VC Closet.").trim(),
        category,
        categoryLabel,
        price: Number(body.price),
        originalPrice: body.originalPrice ? Number(body.originalPrice) : null,
        image: body.image || "/images/prod-vestido-aurora.jpg",
        gallery: Array.isArray(body.gallery) ? body.gallery : [],
        colors: Array.isArray(body.colors) && body.colors.length > 0 ? body.colors : [{ name: "Areia Natural", hex: "#DFD3C3" }],
        fabric: (body.fabric || "Linho Misto & Viscose Certificada").trim(),
        fitNotes: (body.fitNotes || "Caimento fiel \xE0 tabela de medidas VC Closet.").trim(),
        modelInfo: (body.modelInfo || "Modelo mede 1,72m e veste tamanho P.").trim(),
        careInstructions: [
          "Lavar delicadamente \xE0 m\xE3o com sab\xE3o neutro",
          "Secar \xE0 sombra",
          "Passar em temperatura branda"
        ],
        isNew: Boolean(body.isNew),
        isBestSeller: Boolean(body.isBestSeller),
        isLimited: Boolean(body.isLimited),
        isActive: body.isActive !== false,
        stockBySize: body.stockBySize || { PP: 3, P: 5, M: 6, G: 4, GG: 2 }
      });
      res.status(201).json({ product: created });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Erro ao cadastrar produto." });
    }
  });
  app.put("/api/admin/products/:id", requireAdmin, async (req, res) => {
    const id = String(req.params.id);
    const body = req.body;
    const category = body.category || "vestidos";
    const categoryLabel = CATEGORY_LABELS[category] || "Vestidos";
    try {
      const updated = await updateProductRecord(id, {
        name: body.name.trim(),
        subtitle: (body.subtitle || "").trim(),
        category,
        categoryLabel,
        price: Number(body.price),
        originalPrice: body.originalPrice ? Number(body.originalPrice) : null,
        image: body.image,
        gallery: Array.isArray(body.gallery) ? body.gallery : [],
        colors: body.colors || [{ name: "Padr\xE3o", hex: "#DFD3C3" }],
        fabric: (body.fabric || "").trim(),
        fitNotes: (body.fitNotes || "").trim(),
        modelInfo: (body.modelInfo || "").trim(),
        isNew: Boolean(body.isNew),
        isBestSeller: Boolean(body.isBestSeller),
        isLimited: Boolean(body.isLimited),
        isActive: Boolean(body.isActive),
        stockBySize: body.stockBySize
      });
      res.json({ product: updated });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Erro ao atualizar produto." });
    }
  });
  app.patch(
    "/api/admin/products/:id/inventory",
    requireAdmin,
    async (req, res) => {
      const id = String(req.params.id);
      const { stockBySize } = req.body;
      if (!stockBySize) {
        res.status(400).json({ error: "Grade de estoque n\xE3o informada." });
        return;
      }
      try {
        const updated = await updateProductInventoryRecord(id, stockBySize);
        res.json({ product: updated });
      } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Falha ao atualizar estoque." });
      }
    }
  );
  app.patch(
    "/api/admin/products/:id/toggle-active",
    requireAdmin,
    async (req, res) => {
      const id = String(req.params.id);
      const updated = await toggleProductActiveRecord(id);
      res.json({ product: updated });
    }
  );
  app.delete("/api/admin/products/:id", requireAdmin, async (req, res) => {
    const id = String(req.params.id);
    await deleteProductRecord(id);
    res.json({ ok: true });
  });
  app.get("/api/admin/orders", requireAdmin, async (_req, res) => {
    const orders2 = await getOrders();
    res.json({ orders: orders2 });
  });
  app.patch("/api/admin/orders/:id", requireAdmin, async (req, res) => {
    const id = String(req.params.id);
    const { status, trackingCode, notes } = req.body;
    try {
      const updated = await updateOrderAtomic(id, {
        status,
        trackingCode,
        notes
      });
      if (!updated) {
        res.status(404).json({ error: "Pedido n\xE3o encontrado." });
        return;
      }
      res.json({ order: updated });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: "Erro ao atualizar pedido." });
    }
  });
  app.get("/api/admin/coupons", requireAdmin, async (_req, res) => {
    const coupons2 = await getCoupons(false);
    res.json({ coupons: coupons2 });
  });
  app.post("/api/admin/coupons", requireAdmin, async (req, res) => {
    const { code, discountPercent, minSubtotal, description } = req.body;
    const cleanCode = (code || "").trim().toUpperCase().replace(/\s+/g, "");
    if (!cleanCode || !discountPercent) {
      res.status(400).json({ error: "Informe c\xF3digo e percentual de desconto." });
      return;
    }
    try {
      const coupons2 = await createCouponRecord({
        code: cleanCode,
        discountPercent: Math.min(80, Math.max(1, Number(discountPercent))),
        minSubtotal: Math.max(0, Number(minSubtotal || 0)),
        description: (description || `${discountPercent}% OFF promocional`).trim()
      });
      res.status(201).json({ coupons: coupons2 });
    } catch {
      res.status(409).json({ error: "J\xE1 existe um cupom com este c\xF3digo." });
    }
  });
  app.patch("/api/admin/coupons/:code/toggle", requireAdmin, async (req, res) => {
    const code = String(req.params.code);
    const coupons2 = await toggleCouponRecord(code);
    res.json({ coupons: coupons2 });
  });
  app.delete("/api/admin/coupons/:code", requireAdmin, async (req, res) => {
    const code = String(req.params.code);
    const coupons2 = await deleteCouponRecord(code);
    res.json({ coupons: coupons2 });
  });
  app.get("/api/admin/restock-requests", requireAdmin, async (_req, res) => {
    const requests = await getRestockRequests();
    res.json({ requests });
  });
  app.patch("/api/admin/restock-requests/:id", requireAdmin, async (req, res) => {
    const id = Number(String(req.params.id));
    const requests = await markRestockNotifiedRecord(id);
    res.json({ requests });
  });
  app.all("/api/{*splat}", (req, res) => {
    res.status(404).json({ error: `Rota de API n\xE3o encontrada: ${req.method} ${req.path}` });
  });
  app.use(
    (err, _req, res, _next) => {
      console.error("Unhandled API Error:", err);
      if (!res.headersSent) {
        const message = err instanceof Error ? err.message : "Erro interno no servidor.";
        res.status(500).json({ error: message });
      }
    }
  );
  return app;
}
async function startStandaloneServer() {
  const app = await buildApiExpressApp();
  const httpServer = http.createServer(app);
  if (!IS_PROD) {
    const vitePkg = "vite";
    const { createServer: createViteServer } = await import(vitePkg);
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: {
          server: httpServer
        }
      },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path2.resolve(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("{*splat}", (_req, res) => {
      res.sendFile(path2.join(distPath, "index.html"));
    });
  }
  httpServer.listen(PORT, "0.0.0.0", () => {
    const dbInfo = getDatabaseStatus();
    console.log(
      `\u2728 VC Closet Full-Stack Server running on http://0.0.0.0:${PORT} [Engine: ${dbInfo.activeEngine}]`
    );
  });
}
var entryScript = process.argv[1] ? path2.resolve(process.argv[1]) : "";
var isDirectServerEntry = !process.env.VERCEL && process.env.VCCLOSET_SERVERLESS !== "1" && /server[\\/]index\.[jt]s$/i.test(entryScript);
if (isDirectServerEntry) {
  startStandaloneServer().catch((err) => {
    console.error("Failed to start server:", err);
    process.exit(1);
  });
}

// server/vercel-entry.ts
process.env.VCCLOSET_SERVERLESS = "1";
var appPromise = null;
function normalizeVercelRequestUrl(req) {
  const rawUrl = req.url || "/";
  try {
    if (rawUrl.startsWith("/api/index")) {
      const parsed = new URL(rawUrl, "http://localhost");
      const subPath = parsed.searchParams.get("__vcpath") || "";
      parsed.searchParams.delete("__vcpath");
      const qs = parsed.searchParams.toString();
      req.url = `/api/${subPath.replace(/^\/+/, "")}${qs ? `?${qs}` : ""}`;
      return;
    }
    if (!rawUrl.startsWith("/api")) {
      req.url = `/api${rawUrl.startsWith("/") ? "" : "/"}${rawUrl}`;
    }
    if (req.url && req.url.includes("__vcpath=")) {
      const parsed = new URL(req.url, "http://localhost");
      parsed.searchParams.delete("__vcpath");
      const qs = parsed.searchParams.toString();
      req.url = `${parsed.pathname}${qs ? `?${qs}` : ""}`;
    }
  } catch {
  }
}
async function handler(req, res) {
  try {
    normalizeVercelRequestUrl(req);
    if (!appPromise) {
      appPromise = buildApiExpressApp().catch((err) => {
        appPromise = null;
        throw err;
      });
    }
    const app = await appPromise;
    return app(req, res);
  } catch (err) {
    console.error("Vercel Serverless Handler Error:", err);
    if (!res.headersSent) {
      res.statusCode = 500;
      res.setHeader("Content-Type", "application/json; charset=utf-8");
      res.end(
        JSON.stringify({
          error: err instanceof Error ? `Falha na inicializa\xE7\xE3o da API: ${err.message}` : "Erro interno na fun\xE7\xE3o serverless."
        })
      );
    }
  }
}
export {
  handler as default
};
