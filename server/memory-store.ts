import bcrypt from 'bcryptjs';
import { AdminSeed, readAdminSeedFromEnv } from './admin-seed';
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
  WebhookEventDTO,
} from '../src/types/shop';

// Pure-JS In-Memory Store used ONLY when DATABASE_URL (Neon PostgreSQL) is not
// configured AND the host runs Node < 22.5 without built-in `node:sqlite`.
// Guarantees zero HTTP 500 errors on any serverless runtime (e.g. Vercel Node 20).

interface AdminRow {
  id: number;
  name: string;
  email: string;
  password_hash: string;
  role: string;
}

// No default admin: only an admin defined via ADMIN_EMAIL/ADMIN_PASSWORD exists.
const adminSeed = readAdminSeedFromEnv();
const admins: AdminRow[] = adminSeed
  ? [
      {
        id: 1,
        name: adminSeed.name,
        email: adminSeed.email,
        password_hash: bcrypt.hashSync(adminSeed.password, 10),
        role: 'administradora',
      },
    ]
  : [];

const products: Product[] = PRODUCTS.map((p) => {
  const stockMap: Record<SizeCode, number> = {
    ...(INITIAL_STOCK_BY_PRODUCT[p.id] || {
      PP: 3,
      P: 6,
      M: 8,
      G: 5,
      GG: 2,
    }),
  };
  const outOfStockSizes = ALL_SIZES.filter((s) => (stockMap[s] ?? 0) <= 0);
  const totalStock = ALL_SIZES.reduce(
    (sum, s) => sum + Math.max(0, stockMap[s] ?? 0),
    0
  );
  return {
    ...p,
    slug: p.slug.replace(/\s+/g, '-').toLowerCase(),
    categoryLabel: CATEGORY_LABELS[p.category] || p.categoryLabel,
    gallery: [p.image],
    sizes: ALL_SIZES,
    stockBySize: stockMap,
    outOfStockSizes,
    totalStock,
    isActive: true,
  };
});

let coupons: CouponItem[] = [
  {
    code: 'BEMVINDA10',
    discountPercent: 10,
    minSubtotal: 0,
    description: '10% OFF de boas-vindas na primeira compra',
    isActive: true,
    usageCount: 18,
    createdAt: new Date().toISOString(),
  },
  {
    code: 'ATELIER15',
    discountPercent: 15,
    minSubtotal: 600,
    description: '15% OFF em compras acima de R$ 600',
    isActive: true,
    usageCount: 9,
    createdAt: new Date().toISOString(),
  },
  {
    code: 'SOLARE20',
    discountPercent: 20,
    minSubtotal: 950,
    description: '20% OFF VIP na Coleção Cápsula acima de R$ 950',
    isActive: true,
    usageCount: 4,
    createdAt: new Date().toISOString(),
  },
];

const twoDaysAgo = new Date(Date.now() - 2 * 86400 * 1000).toISOString();
const sixHoursAgo = new Date(Date.now() - 6 * 3600 * 1000).toISOString();
const eighteenDaysAgo = new Date(Date.now() - 18 * 86400 * 1000).toISOString();
const twelveDaysAgo = new Date(Date.now() - 12 * 86400 * 1000).toISOString();

const orders: OrderDTO[] =
  process.env.SEED_SAMPLE_DATA === '1' && PRODUCTS.length >= 2
    ? [
        {
          id: 'VC-8421',
          customerName: 'Mariana Alves',
          customerPhone: '(77) 99912-3456',
          customerEmail: 'mariana.alves@email.com',
          customerCpf: '12345678900',
          customerCep: '45700-000',
          customerAddress: 'Av. Cinquentenário, 410, Centro — Itapetinga/BA',
          paymentMethod: 'pix',
          shippingMethod: 'SEDEX Expresso com Seguro',
          shippingCost: 0,
          subtotal: PRODUCTS[0].price,
          discountAmount: 0,
          couponCode: null,
          total: Number((PRODUCTS[0].price * 0.95).toFixed(2)),
          status: 'enviado',
          trackingCode: 'BR849201735BR',
          notes: 'Embalagem presenteável com aroma exclusivo VC Closet.',
          createdAt: twoDaysAgo,
          updatedAt: sixHoursAgo,
          items: [
            {
              id: 1,
              productId: PRODUCTS[0].id,
              productName: PRODUCTS[0].name,
              productImage: PRODUCTS[0].image,
              size: 'M',
              colorName: PRODUCTS[0].colors[0]?.name || 'Padrão',
              unitPrice: PRODUCTS[0].price,
              quantity: 1,
            },
          ],
          exchangeRequests: [],
        },
        {
          id: 'VC-7910',
          customerName: 'Mariana Alves',
          customerPhone: '(77) 99912-3456',
          customerEmail: 'mariana.alves@email.com',
          customerCpf: '12345678900',
          customerCep: '45700-000',
          customerAddress: 'Av. Cinquentenário, 410, Centro — Itapetinga/BA',
          paymentMethod: 'cartao',
          shippingMethod: 'Entrega Padrão (Frete Grátis)',
          shippingCost: 0,
          subtotal: PRODUCTS[1].price,
          discountAmount: Number((PRODUCTS[1].price * 0.1).toFixed(2)),
          couponCode: 'BEMVINDA10',
          total: Number((PRODUCTS[1].price * 0.9).toFixed(2)),
          status: 'entregue',
          trackingCode: 'BR712049812BR',
          notes: null,
          createdAt: eighteenDaysAgo,
          updatedAt: twelveDaysAgo,
          items: [
            {
              id: 2,
              productId: PRODUCTS[1].id,
              productName: PRODUCTS[1].name,
              productImage: PRODUCTS[1].image,
              size: 'P',
              colorName: PRODUCTS[1].colors[0]?.name || 'Padrão',
              unitPrice: PRODUCTS[1].price,
              quantity: 1,
            },
          ],
          exchangeRequests: [],
        },
      ]
    : [];

const restocks: RestockRequestDTO[] = [];
const mediaMap = new Map<
  string,
  { meta: MediaAssetDTO; binaryBase64: string | null }
>();
const storageSettings: Record<string, string> = {};
const paymentSettings: Record<string, string> = {};
const paymentTxList: PaymentTransactionDTO[] = [];
const webhookList: WebhookEventDTO[] = [];

function recomputeProductStock(p: Product): Product {
  const stockBySize = p.stockBySize || { PP: 0, P: 0, M: 0, G: 0, GG: 0 };
  const outOfStockSizes = ALL_SIZES.filter((sz) => (stockBySize[sz] ?? 0) <= 0);
  const totalStock = ALL_SIZES.reduce(
    (acc, sz) => acc + Math.max(0, stockBySize[sz] ?? 0),
    0
  );
  return { ...p, stockBySize, outOfStockSizes, totalStock };
}

export const memStore = {
  findAdmin(email: string): AdminRow | null {
    return (
      admins.find(
        (a) => a.email.trim().toLowerCase() === email.trim().toLowerCase()
      ) || null
    );
  },

  upsertAdmin(seed: AdminSeed): void {
    const existing = admins.find(
      (a) => a.email.trim().toLowerCase() === seed.email
    );
    const passwordHash = bcrypt.hashSync(seed.password, 10);
    if (existing) {
      existing.name = seed.name;
      existing.password_hash = passwordHash;
      existing.role = 'administradora';
    } else {
      admins.push({
        id: admins.reduce((max, a) => Math.max(max, a.id), 0) + 1,
        name: seed.name,
        email: seed.email,
        password_hash: passwordHash,
        role: 'administradora',
      });
    }
  },

  getProducts(onlyActive = false): Product[] {
    const list = products.map(recomputeProductStock);
    return onlyActive ? list.filter((p) => p.isActive !== false) : list;
  },

  createProduct(input: {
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
  }): Product {
    const prod = recomputeProductStock({
      id: input.id,
      slug: input.slug,
      name: input.name,
      subtitle: input.subtitle,
      category: input.category,
      categoryLabel: input.categoryLabel,
      price: input.price,
      originalPrice: input.originalPrice ?? undefined,
      image: input.image,
      gallery: Array.from(
        new Set([input.image, ...(input.gallery || [])].filter(Boolean))
      ),
      colors: input.colors,
      sizes: ALL_SIZES,
      stockBySize: { ...input.stockBySize },
      fabric: input.fabric,
      fitNotes: input.fitNotes,
      modelInfo: input.modelInfo,
      careInstructions: input.careInstructions,
      rating: 5.0,
      reviewCount: 1,
      isNew: input.isNew,
      isBestSeller: input.isBestSeller,
      isLimited: input.isLimited,
      isActive: input.isActive,
    });
    products.unshift(prod);
    return prod;
  },

  updateProduct(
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
  ): Product | undefined {
    const idx = products.findIndex((p) => p.id === id);
    if (idx === -1) return undefined;
    const prev = products[idx];
    const updated = recomputeProductStock({
      ...prev,
      name: input.name,
      subtitle: input.subtitle,
      category: input.category,
      categoryLabel: input.categoryLabel,
      price: input.price,
      originalPrice: input.originalPrice ?? undefined,
      image: input.image,
      gallery: Array.from(
        new Set([input.image, ...(input.gallery || [])].filter(Boolean))
      ),
      colors: input.colors,
      fabric: input.fabric,
      fitNotes: input.fitNotes,
      modelInfo: input.modelInfo,
      isNew: input.isNew,
      isBestSeller: input.isBestSeller,
      isLimited: input.isLimited,
      isActive: input.isActive,
      stockBySize: input.stockBySize
        ? { ...input.stockBySize }
        : prev.stockBySize,
    });
    products[idx] = updated;
    return updated;
  },

  updateInventory(
    id: string,
    stockBySize: Record<SizeCode, number>
  ): Product | undefined {
    const idx = products.findIndex((p) => p.id === id);
    if (idx === -1) return undefined;
    products[idx] = recomputeProductStock({
      ...products[idx],
      stockBySize: { ...stockBySize },
    });
    return products[idx];
  },

  toggleProductActive(id: string): Product | undefined {
    const idx = products.findIndex((p) => p.id === id);
    if (idx === -1) return undefined;
    products[idx] = { ...products[idx], isActive: !products[idx].isActive };
    return products[idx];
  },

  deleteProduct(id: string): void {
    const idx = products.findIndex((p) => p.id === id);
    if (idx !== -1) products.splice(idx, 1);
  },

  getCoupons(onlyActive = false): CouponItem[] {
    return onlyActive ? coupons.filter((c) => c.isActive) : [...coupons];
  },

  createCoupon(input: {
    code: string;
    discountPercent: number;
    minSubtotal: number;
    description: string;
  }): CouponItem[] {
    coupons.unshift({
      ...input,
      isActive: true,
      usageCount: 0,
      createdAt: new Date().toISOString(),
    });
    return [...coupons];
  },

  toggleCoupon(code: string): CouponItem[] {
    coupons = coupons.map((c) =>
      c.code === code.toUpperCase() ? { ...c, isActive: !c.isActive } : c
    );
    return [...coupons];
  },

  deleteCoupon(code: string): CouponItem[] {
    coupons = coupons.filter((c) => c.code !== code.toUpperCase());
    return [...coupons];
  },

  getRawOrders(): OrderDTO[] {
    return orders.map((o) => ({
      ...o,
      payment: paymentTxList.find((tx) => tx.orderId === o.id) || null,
    }));
  },

  createOrder(payload: {
    orderId: string;
    customerName: string;
    customerPhone: string;
    customerEmail?: string;
    cleanCpf: string | null;
    customerCep: string;
    customerAddress: string;
    paymentMethod: 'pix' | 'cartao';
    shippingMethod: string;
    shippingCost: number;
    couponCode?: string | null;
    initialStatus: OrderStatus;
    items: {
      productId: string;
      size: SizeCode;
      colorName: string;
      quantity: number;
    }[];
  }):
    | { ok: true; order: OrderDTO }
    | { ok: false; status: number; error: string } {
    const verified: OrderItemDTO[] = [];
    let subtotal = 0;

    for (const item of payload.items) {
      const p = products.find((x) => x.id === item.productId);
      if (!p || p.isActive === false) {
        return {
          ok: false,
          status: 400,
          error: 'Uma das peças não está mais ativa.',
        };
      }
      const curr = p.stockBySize?.[item.size] ?? 0;
      if (curr < item.quantity) {
        return {
          ok: false,
          status: 409,
          error: `Estoque insuficiente para "${p.name}" no tamanho ${item.size}.`,
        };
      }
    }

    for (const item of payload.items) {
      const idx = products.findIndex((x) => x.id === item.productId);
      const p = products[idx];
      const nextStock = {
        ...(p.stockBySize || { PP: 0, P: 0, M: 0, G: 0, GG: 0 }),
      };
      nextStock[item.size] = Math.max(0, (nextStock[item.size] ?? 0) - item.quantity);
      products[idx] = recomputeProductStock({ ...p, stockBySize: nextStock });
      subtotal += p.price * item.quantity;
      verified.push({
        productId: p.id,
        productName: p.name,
        productImage: p.image,
        size: item.size,
        colorName: item.colorName || 'Padrão',
        unitPrice: p.price,
        quantity: item.quantity,
      });
    }

    subtotal = Number(subtotal.toFixed(2));
    let discountAmount = 0;
    let validCoupon: string | null = null;
    if (payload.couponCode) {
      const c = coupons.find(
        (x) =>
          x.code === payload.couponCode!.trim().toUpperCase() && x.isActive
      );
      if (c && subtotal >= c.minSubtotal) {
        discountAmount = Number(((subtotal * c.discountPercent) / 100).toFixed(2));
        validCoupon = c.code;
        c.usageCount += 1;
      }
    }

    const afterCoupon = Math.max(0, subtotal - discountAmount);
    const safeShipping = Number((payload.shippingCost || 0).toFixed(2));
    const merchFinal =
      payload.paymentMethod === 'pix'
        ? Number((afterCoupon * 0.95).toFixed(2))
        : Number(afterCoupon.toFixed(2));
    const total = Number((merchFinal + safeShipping).toFixed(2));
    const now = new Date().toISOString();

    const created: OrderDTO = {
      id: payload.orderId,
      customerName: payload.customerName.trim(),
      customerPhone: payload.customerPhone.trim(),
      customerEmail: payload.customerEmail?.trim() || undefined,
      customerCpf: payload.cleanCpf || undefined,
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
      exchangeRequests: [],
    };
    orders.unshift(created);
    return { ok: true, order: created };
  },

  updateOrder(
    id: string,
    payload: {
      status?: OrderStatus;
      trackingCode?: string | null;
      notes?: string | null;
    }
  ): OrderDTO | null {
    const idx = orders.findIndex((o) => o.id === id);
    if (idx === -1) return null;
    const prev = orders[idx];
    const nextStatus = payload.status || prev.status;

    if (prev.status !== 'cancelado' && nextStatus === 'cancelado') {
      for (const it of prev.items) {
        const pIdx = products.findIndex((p) => p.id === it.productId);
        if (pIdx !== -1 && products[pIdx].stockBySize) {
          const st = { ...products[pIdx].stockBySize! };
          st[it.size] = (st[it.size] ?? 0) + it.quantity;
          products[pIdx] = recomputeProductStock({
            ...products[pIdx],
            stockBySize: st,
          });
        }
      }
    }

    orders[idx] = {
      ...prev,
      status: nextStatus,
      trackingCode:
        payload.trackingCode !== undefined
          ? payload.trackingCode
          : prev.trackingCode,
      notes: payload.notes !== undefined ? payload.notes : prev.notes,
      updatedAt: new Date().toISOString(),
    };
    return orders[idx];
  },

  getRestocks(): RestockRequestDTO[] {
    return [...restocks];
  },

  addRestock(input: {
    productId: string;
    productName: string;
    size: SizeCode;
    customerContact: string;
  }): void {
    restocks.unshift({
      id: Date.now(),
      ...input,
      notified: false,
      createdAt: new Date().toISOString(),
    });
  },

  markRestock(id: number): RestockRequestDTO[] {
    const r = restocks.find((x) => x.id === id);
    if (r) r.notified = true;
    return [...restocks];
  },

  saveMedia(input: {
    id: string;
    filename: string;
    mimeType: string;
    sizeBytes: number;
    width: number | null;
    height: number | null;
    provider: CloudStorageProvider;
    publicUrl: string;
    binaryBase64: string | null;
  }): MediaAssetDTO {
    const meta: MediaAssetDTO = {
      id: input.id,
      filename: input.filename,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
      width: input.width,
      height: input.height,
      provider: input.provider,
      url: input.publicUrl,
      createdAt: new Date().toISOString(),
    };
    mediaMap.set(input.id, { meta, binaryBase64: input.binaryBase64 });
    return meta;
  },

  getMediaBinary(id: string): { mimeType: string; buffer: Buffer } | null {
    const entry = mediaMap.get(id);
    if (!entry || !entry.binaryBase64) return null;
    return {
      mimeType: entry.meta.mimeType,
      buffer: Buffer.from(entry.binaryBase64, 'base64'),
    };
  },

  listMedia(): MediaAssetDTO[] {
    return Array.from(mediaMap.values()).map((v) => v.meta);
  },

  deleteMedia(id: string): void {
    mediaMap.delete(id);
  },

  getStorageSettings(): Record<string, string> {
    return { ...storageSettings };
  },

  saveStorageSettings(entries: Record<string, string>): void {
    Object.assign(storageSettings, entries);
  },

  addExchange(orderId: string, ex: ExchangeRequestDTO): void {
    const ord = orders.find((o) => o.id === orderId);
    if (ord) {
      ord.exchangeRequests = [ex, ...(ord.exchangeRequests || [])];
    }
  },

  updateExchangeStatus(
    id: string,
    status: 'solicitado' | 'aprovado' | 'concluido'
  ): void {
    for (const o of orders) {
      if (o.exchangeRequests) {
        for (const ex of o.exchangeRequests) {
          if (ex.id === id) ex.status = status;
        }
      }
    }
  },

  savePaymentTx(tx: PaymentTransactionDTO): PaymentTransactionDTO {
    paymentTxList.unshift(tx);
    return tx;
  },

  findPaymentTx(key: string): PaymentTransactionDTO | null {
    return (
      paymentTxList.find(
        (t) => t.id === key || t.externalId === key || t.orderId === key
      ) || null
    );
  },

  listPaymentTx(limit = 40): PaymentTransactionDTO[] {
    return paymentTxList.slice(0, limit);
  },

  updatePaymentTx(
    id: string,
    status: PaymentTransactionStatus,
    paidAt: string | null,
    authCode: string | null
  ): PaymentTransactionDTO | null {
    const tx = paymentTxList.find((t) => t.id === id);
    if (!tx) return null;
    tx.status = status;
    tx.paidAt = paidAt;
    tx.authorizationCode = authCode;
    return tx;
  },

  addWebhook(ev: WebhookEventDTO): WebhookEventDTO {
    webhookList.unshift(ev);
    return ev;
  },

  listWebhooks(limit = 25): WebhookEventDTO[] {
    return webhookList.slice(0, limit);
  },

  getPaymentSettings(): Record<string, string> {
    return { ...paymentSettings };
  },

  savePaymentSettings(entries: Record<string, string>): void {
    Object.assign(paymentSettings, entries);
  },
};
