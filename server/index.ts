import 'dotenv/config';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import express, { NextFunction, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import {
  createCouponRecord,
  createExchangeRequestRecord,
  createOrderAtomic,
  createProductRecord,
  createRestockRequestRecord,
  deleteCouponRecord,
  deleteMediaAssetRecord,
  deleteProductRecord,
  findAdminByEmail,
  findPaymentTransactionFlexible,
  getAllProducts,
  getCoupons,
  getDatabaseStatus,
  getMediaAssetBinary,
  getNeonSchemaSql,
  getOrders,
  getPaymentByOrderId,
  getRestockRequests,
  initDatabase,
  listMediaAssets,
  listPaymentTransactions,
  listWebhookEvents,
  lookupCustomerOrders,
  markRestockNotifiedRecord,
  retryNeonConnection,
  savePaymentSettingsMap,
  saveStorageSettingsMap,
  toggleCouponRecord,
  toggleProductActiveRecord,
  updateExchangeRequestStatusRecord,
  updateOrderAtomic,
  updateProductInventoryRecord,
  updateProductRecord,
} from './db';
import {
  CardPaymentInput,
  getPaymentConfigStatus,
  initiateOrderPayment,
  processPaymentWebhookEvent,
  resolvePaymentConfig,
  verifyInternalWebhookSignature,
  verifyMercadoPagoSignature,
  verifyStripeWebhookSignature,
} from './payments';
import {
  getStorageConfigStatus,
  uploadProductMedia,
} from './storage';
import { CATEGORY_LABELS } from '../src/data/catalog';
import { readAdminSeedFromEnv } from './admin-seed';
import {
  ALL_SIZES,
  AdminDashboardStats,
  CategorySlug,
  OrderStatus,
  PaymentTransactionStatus,
  SizeCode,
} from '../src/types/shop';

function requireSecret(name: string): string {
  const value = process.env[name] || '';
  if (value.length < 32) {
    throw new Error(
      `${name} ausente ou curto demais (mínimo 32 caracteres). Defina-o no ambiente (ex.: openssl rand -hex 32); não há valor padrão.`
    );
  }
  return value;
}

const JWT_SECRET = requireSecret('JWT_SECRET');
// Validated at startup too: internal Pix webhooks must never run unsigned.
requireSecret('PAYMENT_WEBHOOK_SECRET');
// Throws if ADMIN_EMAIL/ADMIN_PASSWORD are half-configured or too weak.
readAdminSeedFromEnv();
const PORT = Number(process.env.PORT || 5173);
const IS_PROD = process.env.NODE_ENV === 'production';

interface AuthPayload {
  adminId: number;
  email: string;
  name: string;
  role: string;
}

function requireAdmin(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Não autorizado. Faça login no painel.' });
    return;
  }
  const token = authHeader.slice(7);
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as AuthPayload;
    (req as Request & { admin?: AuthPayload }).admin = decoded;
    next();
  } catch {
    res.status(401).json({ error: 'Sessão expirada. Faça login novamente.' });
  }
}

function slugify(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
}

export async function buildApiExpressApp() {
  await initDatabase();

  const app = express();

  const jsonParser = express.json({
    limit: '10mb',
    verify: (req, _res, buf) => {
      (req as Request & { rawBody?: string }).rawBody = buf.toString('utf8');
    },
  });

  // Serverless-safe JSON body normalizer (handles pre-parsed Vercel `@vercel/node` req.body + Express 5 undefined body)
  app.use((req, res, next) => {
    const incoming = req as Request & { rawBody?: string; body?: unknown };
    if (
      incoming.body !== undefined &&
      incoming.body !== null &&
      typeof incoming.body === 'object' &&
      !Buffer.isBuffer(incoming.body)
    ) {
      if (!incoming.rawBody) {
        try {
          incoming.rawBody = JSON.stringify(incoming.body);
        } catch {
          incoming.rawBody = '';
        }
      }
      next();
      return;
    }

    if (Buffer.isBuffer(incoming.body) || typeof incoming.body === 'string') {
      const raw = Buffer.isBuffer(incoming.body)
        ? incoming.body.toString('utf8')
        : incoming.body;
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
        res.status(400).json({ error: 'Corpo JSON da requisição inválido.' });
        return;
      }
      if (req.body === undefined) {
        req.body = {};
      }
      next();
    });
  });

  try {
    const uploadsDir = path.resolve(process.cwd(), 'public/uploads');
    if (fs.existsSync(uploadsDir)) {
      app.use('/uploads', express.static(uploadsDir));
    }
  } catch {
    // Ignore static check in serverless bundles
  }

  // =========================================================================
  // PUBLIC SERVERLESS MEDIA CDN ENDPOINT (NEON POSTGRESQL VAULT)
  // =========================================================================

  app.get('/api/media/:rawId', async (req, res) => {
    const rawId = String(req.params.rawId || '');
    const assetId = rawId.replace(/\.[a-z0-9]+$/i, '');
    const etag = `"${assetId}"`;

    if (req.headers['if-none-match'] === etag) {
      res.status(304).end();
      return;
    }

    try {
      const media = await getMediaAssetBinary(assetId);
      if (!media) {
        res.status(404).send('Imagem não encontrada.');
        return;
      }

      res.setHeader('Content-Type', media.mimeType);
      res.setHeader('Content-Length', String(media.buffer.byteLength));
      res.setHeader('ETag', etag);
      res.setHeader(
        'Cache-Control',
        'public, max-age=31536000, s-maxage=31536000, immutable'
      );
      res.send(media.buffer);
    } catch (err) {
      console.error(err);
      res.status(500).send('Erro ao carregar mídia.');
    }
  });

  // =========================================================================
  // PUBLIC STOREFRONT API
  // =========================================================================

  app.get('/api/storefront', async (_req, res) => {
    try {
      const [products, coupons] = await Promise.all([
        getAllProducts(true),
        getCoupons(true),
      ]);
      res.json({ products, coupons });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Erro ao carregar vitrine.' });
    }
  });

  app.post('/api/restock-requests', async (req, res) => {
    const { productId, productName, size, customerContact } = req.body as {
      productId?: string;
      productName?: string;
      size?: SizeCode;
      customerContact?: string;
    };

    if (!productId || !size || !customerContact?.trim()) {
      res.status(400).json({ error: 'Informe seu WhatsApp ou e-mail.' });
      return;
    }

    try {
      await createRestockRequestRecord({
        productId,
        productName: productName || 'Peça VC Closet',
        size,
        customerContact: customerContact.trim(),
      });
      res.status(201).json({
        ok: true,
        message: 'Aviso registrado! Avisaremos assim que este tamanho voltar.',
      });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Erro ao salvar aviso de reposição.' });
    }
  });

  app.post('/api/orders', async (req, res) => {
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
      items,
    } = req.body as {
      customerName: string;
      customerPhone?: string;
      customerEmail?: string;
      customerCpf?: string;
      customerCep?: string;
      customerAddress: string;
      paymentMethod: 'pix' | 'cartao';
      shippingMethod?: string;
      shippingCost?: number;
      couponCode?: string | null;
      card?: CardPaymentInput;
      items: {
        productId: string;
        size: SizeCode;
        colorName: string;
        quantity: number;
      }[];
    };

    if (!customerName?.trim() || !customerAddress?.trim() || !items?.length) {
      res
        .status(400)
        .json({ error: 'Preencha nome, endereço e adicione itens à sacola.' });
      return;
    }

    if (paymentMethod === 'cartao') {
      const digits = (card?.cardNumber || '').replace(/\D/g, '');
      if (digits.length < 13 || !card?.holderName?.trim() || !card?.cvv) {
        res.status(400).json({
          error:
            'Preencha número válido do cartão, nome impresso, validade e CVV.',
        });
        return;
      }
    }

    try {
      const result = await createOrderAtomic({
        customerName,
        customerPhone: customerPhone || 'Não informado',
        customerEmail,
        customerCpf,
        customerCep: customerCep || '00000-000',
        customerAddress,
        paymentMethod,
        shippingMethod: shippingMethod || 'Entrega Padrão',
        shippingCost: shippingCost || 0,
        couponCode,
        initialStatus: 'pendente',
        items,
      });

      if (!result.ok) {
        res.status(result.status).json({ error: result.error });
        return;
      }

      const payResult = await initiateOrderPayment({
        order: result.order,
        card,
      });

      let finalOrder = result.order;
      if (
        payResult.synchronouslyApproved &&
        payResult.payment.status === 'approved'
      ) {
        const updated = await updateOrderAtomic(result.order.id, {
          status: 'pago',
        });
        if (updated) finalOrder = updated;
      } else if (payResult.payment.status === 'rejected') {
        // Card not confirmed by any gateway: cancel (restocks) instead of
        // leaving a "paid-looking" or stock-holding order behind.
        const updated = await updateOrderAtomic(result.order.id, {
          status: 'cancelado',
        });
        if (updated) finalOrder = updated;
        res.status(402).json({
          error:
            payResult.gatewayWarning ||
            'Pagamento não aprovado. O pedido não foi pago.',
          order: { ...finalOrder, payment: payResult.payment },
          payment: payResult.payment,
          gatewayWarning: payResult.gatewayWarning,
        });
        return;
      }

      res.status(201).json({
        order: { ...finalOrder, payment: payResult.payment },
        payment: payResult.payment,
        gatewayWarning: payResult.gatewayWarning,
      });
    } catch (err) {
      console.error('Order creation error:', err);
      res.status(500).json({ error: 'Erro interno ao processar o pedido.' });
    }
  });

  // =========================================================================
  // REAL-TIME PAYMENT POLLING & MULTI-GATEWAY WEBHOOK ENDPOINTS
  // =========================================================================

  app.get('/api/orders/:id/payment', async (req, res) => {
    const orderId = String(req.params.id);
    try {
      const all = await getOrders();
      const order = all.find((o) => o.id === orderId);
      if (!order) {
        res.status(404).json({ error: 'Pedido não encontrado.' });
        return;
      }

      let payment = await getPaymentByOrderId(orderId);
      if (!payment && order.status === 'pendente' && order.paymentMethod === 'pix') {
        const generated = await initiateOrderPayment({ order });
        payment = generated.payment;
      }

      res.json({
        orderId: order.id,
        orderStatus: order.status,
        payment,
      });
    } catch (err) {
      console.error('Payment status error:', err);
      res.status(500).json({ error: 'Erro ao consultar status do pagamento.' });
    }
  });

  // (Removed) There is no public payment simulator: a Pix order is only
  // approved by a signed gateway webhook or by an authenticated admin.

  // Unified Signed Payment Webhook (POST /api/webhooks/payment)
  app.post('/api/webhooks/payment', async (req, res) => {
    const rawBody =
      (req as Request & { rawBody?: string }).rawBody ||
      JSON.stringify(req.body || {});
    const sig = req.headers['x-vccloset-signature'] as string | undefined;
    const valid = await verifyInternalWebhookSignature(rawBody, sig);

    const body = req.body as {
      event?: string;
      transactionId?: string;
      externalId?: string;
      orderId?: string;
      status?: PaymentTransactionStatus;
    };
    const identifier =
      body.transactionId || body.externalId || body.orderId || '';
    const allowedStatuses: PaymentTransactionStatus[] = [
      'pending',
      'approved',
      'rejected',
      'refunded',
      'expired',
    ];
    const mappedStatus: PaymentTransactionStatus =
      valid && body.status && allowedStatuses.includes(body.status)
        ? body.status
        : 'pending';

    const outcome = await processPaymentWebhookEvent({
      gateway: 'atelier-pix',
      eventType: body.event || 'payment.updated',
      identifier,
      mappedStatus,
      signatureValid: valid,
      rawPayload: body,
    });

    if (!valid) {
      res.status(401).json({ error: 'Assinatura HMAC inválida.' });
      return;
    }
    res.json({ received: true, orderStatus: outcome.order?.status });
  });

  // Mercado Pago Official Webhook (POST /api/webhooks/mercadopago)
  app.post('/api/webhooks/mercadopago', async (req, res) => {
    const cfg = await resolvePaymentConfig();
    const body = req.body as {
      action?: string;
      type?: string;
      data?: { id?: string | number };
      status?: string;
    };
    const dataId = String(
      body.data?.id || (req.query['data.id'] as string) || ''
    );
    const sigValid = verifyMercadoPagoSignature({
      xSignature: req.headers['x-signature'] as string | undefined,
      xRequestId: req.headers['x-request-id'] as string | undefined,
      dataId,
      secret: cfg.mpWebhookSecret,
    });

    let mappedStatus: PaymentTransactionStatus = 'pending';
    if (cfg.mpAccessToken && dataId && sigValid) {
      try {
        const mpCheck = await fetch(
          `https://api.mercadopago.com/v1/payments/${dataId}`,
          { headers: { Authorization: `Bearer ${cfg.mpAccessToken}` } }
        );
        if (mpCheck.ok) {
          const mpData = (await mpCheck.json()) as { status?: string };
          if (mpData.status === 'approved') mappedStatus = 'approved';
          else if (
            mpData.status === 'rejected' ||
            mpData.status === 'cancelled'
          ) {
            mappedStatus = 'rejected';
          } else if (mpData.status === 'refunded') {
            mappedStatus = 'refunded';
          } else {
            mappedStatus = 'pending';
          }
        }
      } catch {
        // Provider API unreachable: stay 'pending', never trust the payload.
      }
    }

    const outcome = await processPaymentWebhookEvent({
      gateway: 'mercadopago',
      eventType: body.action || body.type || 'payment.updated',
      identifier: dataId,
      mappedStatus,
      signatureValid: sigValid,
      rawPayload: body,
    });

    if (!sigValid) {
      res.status(401).json({ error: 'Assinatura Mercado Pago inválida.' });
      return;
    }
    res.status(200).json({ received: true, ok: outcome.ok });
  });

  // Asaas Official Webhook (POST /api/webhooks/asaas)
  app.post('/api/webhooks/asaas', async (req, res) => {
    const cfg = await resolvePaymentConfig();
    const headerToken = req.headers['asaas-access-token'] as string | undefined;
    const sigValid = Boolean(cfg.asaasWebhookToken) &&
      headerToken === cfg.asaasWebhookToken;

    const body = req.body as {
      event?: string;
      payment?: { id?: string; externalReference?: string };
    };
    const event = body.event || 'PAYMENT_CONFIRMED';
    let mappedStatus: PaymentTransactionStatus = 'pending';
    if (event === 'PAYMENT_RECEIVED' || event === 'PAYMENT_CONFIRMED') {
      mappedStatus = 'approved';
    } else if (event === 'PAYMENT_REFUNDED') {
      mappedStatus = 'refunded';
    } else if (event === 'PAYMENT_DELETED' || event === 'PAYMENT_OVERDUE') {
      mappedStatus = 'expired';
    }

    const identifier =
      body.payment?.id || body.payment?.externalReference || '';
    const outcome = await processPaymentWebhookEvent({
      gateway: 'asaas',
      eventType: event,
      identifier,
      mappedStatus,
      signatureValid: sigValid,
      rawPayload: body,
    });

    if (!sigValid) {
      res.status(401).json({ error: 'Token Asaas inválido.' });
      return;
    }
    res.status(200).json({ received: true, ok: outcome.ok });
  });

  // Stripe Official Webhook (POST /api/webhooks/stripe)
  app.post('/api/webhooks/stripe', async (req, res) => {
    const cfg = await resolvePaymentConfig();
    const rawBody =
      (req as Request & { rawBody?: string }).rawBody ||
      JSON.stringify(req.body || {});
    const sigValid = verifyStripeWebhookSignature({
      rawBody,
      stripeSignature: req.headers['stripe-signature'] as string | undefined,
      secret: cfg.stripeWebhookSecret,
    });

    const body = req.body as {
      type?: string;
      data?: {
        object?: {
          id?: string;
          metadata?: { order_id?: string; tx_id?: string };
        };
      };
    };
    const eventType = body.type || 'payment_intent.succeeded';
    let mappedStatus: PaymentTransactionStatus = 'pending';
    if (
      eventType === 'payment_intent.succeeded' ||
      eventType === 'checkout.session.completed'
    ) {
      mappedStatus = 'approved';
    } else if (eventType === 'payment_intent.payment_failed') {
      mappedStatus = 'rejected';
    } else if (eventType === 'charge.refunded') {
      mappedStatus = 'refunded';
    }

    const identifier =
      body.data?.object?.metadata?.tx_id ||
      body.data?.object?.id ||
      body.data?.object?.metadata?.order_id ||
      '';

    const outcome = await processPaymentWebhookEvent({
      gateway: 'stripe',
      eventType,
      identifier,
      mappedStatus,
      signatureValid: sigValid,
      rawPayload: body,
    });

    if (!sigValid) {
      res.status(400).json({ error: 'Stripe-Signature inválida.' });
      return;
    }
    res.status(200).json({ received: true, ok: outcome.ok });
  });

  // =========================================================================
  // CUSTOMER SELF-SERVICE ("MEUS PEDIDOS & RASTREAMENTO" + 1ª TROCA GRÁTIS)
  // =========================================================================

  app.post('/api/customer/orders/lookup', async (req, res) => {
    const { query } = req.body as { query?: string };
    if (!query || query.trim().length < 4) {
      res.status(400).json({
        error:
          'Informe seu e-mail, CPF, WhatsApp ou código do pedido (ex: VC-8421).',
      });
      return;
    }

    try {
      const result = await lookupCustomerOrders(query);
      res.json(result);
    } catch (err) {
      console.error('Customer lookup error:', err);
      res
        .status(500)
        .json({ error: 'Erro ao consultar pedidos no banco de dados.' });
    }
  });

  app.post('/api/customer/orders/:id/exchange', async (req, res) => {
    const orderId = String(req.params.id);
    const { productName, currentSize, desiredSize, requestType, reason } =
      req.body as {
        productName?: string;
        currentSize?: SizeCode;
        desiredSize?: SizeCode | null;
        requestType?: 'troca_tamanho' | 'devolucao';
        reason?: string;
      };

    if (!productName || !currentSize || !reason?.trim()) {
      res.status(400).json({
        error: 'Selecione a peça, o tamanho e informe o motivo da solicitação.',
      });
      return;
    }

    try {
      const result = await createExchangeRequestRecord({
        orderId,
        productName,
        currentSize,
        desiredSize:
          requestType === 'troca_tamanho' ? desiredSize || 'M' : null,
        requestType: requestType || 'troca_tamanho',
        reason,
      });

      if (!result.ok) {
        res.status(400).json({ error: result.error });
        return;
      }

      res.status(201).json({ exchange: result.exchange });
    } catch (err) {
      console.error('Exchange request error:', err);
      res
        .status(500)
        .json({ error: 'Não foi possível registrar a solicitação de troca.' });
    }
  });

  app.patch(
    '/api/admin/exchange-requests/:id',
    requireAdmin,
    async (req, res) => {
      const id = String(req.params.id);
      const { status } = req.body as {
        status?: 'solicitado' | 'aprovado' | 'concluido';
      };
      if (status) {
        await updateExchangeRequestStatusRecord(id, status);
      }
      const orders = await getOrders();
      res.json({ orders });
    }
  );

  // =========================================================================
  // ADMIN AUTHENTICATION
  // =========================================================================

  app.post('/api/auth/login', async (req, res) => {
    const { email, password } = req.body as {
      email?: string;
      password?: string;
    };

    if (!email || !password) {
      res.status(400).json({ error: 'Informe e-mail e senha.' });
      return;
    }

    try {
      const admin = await findAdminByEmail(email);
      if (!admin || !bcrypt.compareSync(password, admin.password_hash)) {
        res.status(401).json({ error: 'Credenciais inválidas.' });
        return;
      }

      const payload: AuthPayload = {
        adminId: admin.id,
        email: admin.email,
        name: admin.name,
        role: admin.role,
      };

      const token = jwt.sign(payload, JWT_SECRET, { expiresIn: '7d' });
      res.json({ token, admin: payload });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Falha ao autenticar.' });
    }
  });

  app.get('/api/auth/me', requireAdmin, (req, res) => {
    const admin = (req as Request & { admin?: AuthPayload }).admin;
    res.json({ admin });
  });

  // =========================================================================
  // PROTECTED ADMIN DATABASE DIAGNOSTICS (NEON POSTGRESQL)
  // =========================================================================

  app.get('/api/admin/db-status', requireAdmin, (_req, res) => {
    res.json({
      status: getDatabaseStatus(),
      neonSchemaSql: getNeonSchemaSql(),
    });
  });

  app.post('/api/admin/db-reconnect', requireAdmin, async (_req, res) => {
    const status = await retryNeonConnection();
    res.json({ status });
  });

  // =========================================================================
  // PROTECTED ADMIN ENDPOINTS
  // =========================================================================

  app.get('/api/admin/stats', requireAdmin, async (_req, res) => {
    try {
      const [products, orders, restocks] = await Promise.all([
        getAllProducts(false),
        getOrders(),
        getRestockRequests(),
      ]);

      const approvedStatuses = new Set<OrderStatus>([
        'pago',
        'separacao',
        'enviado',
        'entregue',
      ]);

      let approvedRevenue = 0;
      let pendingRevenue = 0;
      let validOrdersCount = 0;

      const ordersByStatus: Record<OrderStatus, number> = {
        pendente: 0,
        pago: 0,
        separacao: 0,
        enviado: 0,
        entregue: 0,
        cancelado: 0,
      };

      const prodCategoryMap = new Map<string, string>();
      for (const p of products) {
        prodCategoryMap.set(p.id, p.categoryLabel);
      }

      const categoryTotals = new Map<
        string,
        { categoryLabel: string; revenue: number; units: number }
      >();

      for (const o of orders) {
        ordersByStatus[o.status] = (ordersByStatus[o.status] || 0) + 1;
        if (approvedStatuses.has(o.status)) {
          approvedRevenue += o.total;
          validOrdersCount += 1;
        } else if (o.status === 'pendente') {
          pendingRevenue += o.total;
          validOrdersCount += 1;
        }

        if (o.status !== 'cancelado') {
          for (const item of o.items) {
            const catLabel =
              prodCategoryMap.get(item.productId) || 'Outras Peças';
            const curr = categoryTotals.get(catLabel) || {
              categoryLabel: catLabel,
              revenue: 0,
              units: 0,
            };
            curr.revenue += item.unitPrice * item.quantity;
            curr.units += item.quantity;
            categoryTotals.set(catLabel, curr);
          }
        }
      }

      const activeProducts = products.filter((p) => p.isActive);
      const totalUnitsInStock = activeProducts.reduce(
        (acc, p) => acc + (p.totalStock || 0),
        0
      );

      const lowStockAlerts: AdminDashboardStats['lowStockAlerts'] = [];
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
              stock: qty,
            });
          }
        }
      }
      lowStockAlerts.sort((a, b) => a.stock - b.stock);

      const stats: AdminDashboardStats = {
        approvedRevenue: Number(approvedRevenue.toFixed(2)),
        pendingRevenue: Number(pendingRevenue.toFixed(2)),
        totalOrders: validOrdersCount,
        averageTicket:
          validOrdersCount > 0
            ? Number(
                ((approvedRevenue + pendingRevenue) / validOrdersCount).toFixed(
                  2
                )
              )
            : 0,
        activeProductsCount: activeProducts.length,
        totalUnitsInStock,
        lowStockAlerts: lowStockAlerts.slice(0, 12),
        ordersByStatus,
        salesByCategory: Array.from(categoryTotals.values()).sort(
          (a, b) => b.revenue - a.revenue
        ),
        pendingRestockCount: restocks.filter((r) => !r.notified).length,
      };

      res.json(stats);
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Erro ao calcular estatísticas.' });
    }
  });

  app.get('/api/admin/products', requireAdmin, async (_req, res) => {
    const products = await getAllProducts(false);
    res.json({ products });
  });

  app.post('/api/admin/upload', requireAdmin, async (req, res) => {
    const { filename, dataUrl, width, height } = req.body as {
      filename?: string;
      dataUrl?: string;
      width?: number | null;
      height?: number | null;
    };

    if (!dataUrl || !dataUrl.startsWith('data:image/')) {
      res.status(400).json({ error: 'Formato de imagem inválido.' });
      return;
    }

    try {
      const { asset, fallbackWarning } = await uploadProductMedia({
        filename: filename || 'peca-vccloset',
        dataUrl,
        width: width ?? null,
        height: height ?? null,
      });

      res.status(201).json({
        url: asset.url,
        asset,
        fallbackWarning,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Erro no upload.';
      res.status(400).json({ error: msg });
    }
  });

  app.get('/api/admin/media', requireAdmin, async (_req, res) => {
    try {
      const [assets, config] = await Promise.all([
        listMediaAssets(),
        getStorageConfigStatus(),
      ]);
      res.json({ assets, config });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Erro ao listar biblioteca de mídia.' });
    }
  });

  app.delete('/api/admin/media/:id', requireAdmin, async (req, res) => {
    const id = String(req.params.id);
    await deleteMediaAssetRecord(id);
    const [assets, config] = await Promise.all([
      listMediaAssets(),
      getStorageConfigStatus(),
    ]);
    res.json({ assets, config });
  });

  app.put('/api/admin/storage-config', requireAdmin, async (req, res) => {
    const body = req.body as Record<string, string | undefined>;
    const cleanEntries: Record<string, string> = {};
    const allowedKeys = [
      'preferredProvider',
      'cloudinaryCloudName',
      'cloudinaryApiKey',
      'cloudinaryApiSecret',
      'cloudinaryUploadPreset',
      's3Endpoint',
      's3Region',
      's3Bucket',
      's3AccessKeyId',
      's3SecretAccessKey',
      's3PublicUrl',
      'vercelBlobToken',
    ];
    for (const k of allowedKeys) {
      if (body[k] !== undefined) {
        cleanEntries[k] = String(body[k]).trim();
      }
    }
    await saveStorageSettingsMap(cleanEntries);
    const config = await getStorageConfigStatus();
    res.json({ config });
  });

  app.get('/api/admin/payments', requireAdmin, async (_req, res) => {
    try {
      const [transactions, webhooks, config] = await Promise.all([
        listPaymentTransactions(40),
        listWebhookEvents(25),
        getPaymentConfigStatus(),
      ]);
      res.json({ transactions, webhooks, config });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Erro ao carregar dados de pagamentos.' });
    }
  });

  app.put('/api/admin/payment-config', requireAdmin, async (req, res) => {
    const body = req.body as Record<string, string | undefined>;
    const cleanEntries: Record<string, string> = {};
    const allowedKeys = [
      'activeGateway',
      'pixKey',
      'merchantName',
      'merchantCity',
      'webhookSecret',
      'mpAccessToken',
      'mpPublicKey',
      'mpWebhookSecret',
      'asaasApiKey',
      'asaasEnvironment',
      'asaasWebhookToken',
      'stripeSecretKey',
      'stripePublishableKey',
      'stripeWebhookSecret',
    ];
    for (const k of allowedKeys) {
      if (body[k] !== undefined) {
        cleanEntries[k] = String(body[k]).trim();
      }
    }
    await savePaymentSettingsMap(cleanEntries);
    const config = await getPaymentConfigStatus();
    res.json({ config });
  });

  app.post('/api/admin/payments/:id/settle', requireAdmin, async (req, res) => {
    const id = String(req.params.id);
    const { status } = req.body as { status?: PaymentTransactionStatus };
    const nextStatus: PaymentTransactionStatus = status || 'approved';
    const tx = await findPaymentTransactionFlexible(id);
    if (!tx) {
      res.status(404).json({ error: 'Transação não encontrada.' });
      return;
    }

    const outcome = await processPaymentWebhookEvent({
      gateway: tx.gateway,
      eventType: `admin.webhook.${nextStatus}`,
      identifier: tx.id,
      mappedStatus: nextStatus,
      signatureValid: true,
      authorizationCode:
        nextStatus === 'approved'
          ? `ADM-${Date.now().toString().slice(-6)}`
          : null,
      rawPayload: { source: 'admin_manual_webhook', status: nextStatus },
    });

    res.json({ ok: outcome.ok, payment: outcome.payment, order: outcome.order });
  });

  app.post('/api/admin/products', requireAdmin, async (req, res) => {
    const body = req.body;
    if (!body.name?.trim() || !body.price) {
      res.status(400).json({ error: 'Nome e preço da peça são obrigatórios.' });
      return;
    }

    const id = `vc-${Date.now().toString().slice(-5)}`;
    const slug = `${slugify(body.name)}-${id.slice(-3)}`;
    const category = (body.category || 'vestidos') as Exclude<
      CategorySlug,
      'todos'
    >;
    const categoryLabel = CATEGORY_LABELS[category] || 'Vestidos';

    try {
      const created = await createProductRecord({
        id,
        slug,
        name: body.name.trim(),
        subtitle: (
          body.subtitle || 'Peça autoral com acabamento de atelier VC Closet.'
        ).trim(),
        category,
        categoryLabel,
        price: Number(body.price),
        originalPrice: body.originalPrice ? Number(body.originalPrice) : null,
        image: body.image || '/images/prod-vestido-aurora.jpg',
        gallery: Array.isArray(body.gallery) ? body.gallery : [],
        colors:
          Array.isArray(body.colors) && body.colors.length > 0
            ? body.colors
            : [{ name: 'Areia Natural', hex: '#DFD3C3' }],
        fabric: (body.fabric || 'Linho Misto & Viscose Certificada').trim(),
        fitNotes: (
          body.fitNotes || 'Caimento fiel à tabela de medidas VC Closet.'
        ).trim(),
        modelInfo: (
          body.modelInfo || 'Modelo mede 1,72m e veste tamanho P.'
        ).trim(),
        careInstructions: [
          'Lavar delicadamente à mão com sabão neutro',
          'Secar à sombra',
          'Passar em temperatura branda',
        ],
        isNew: Boolean(body.isNew),
        isBestSeller: Boolean(body.isBestSeller),
        isLimited: Boolean(body.isLimited),
        isActive: body.isActive !== false,
        stockBySize: body.stockBySize || { PP: 3, P: 5, M: 6, G: 4, GG: 2 },
      });

      res.status(201).json({ product: created });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Erro ao cadastrar produto.' });
    }
  });

  app.put('/api/admin/products/:id', requireAdmin, async (req, res) => {
    const id = String(req.params.id);
    const body = req.body;
    const category = (body.category || 'vestidos') as Exclude<
      CategorySlug,
      'todos'
    >;
    const categoryLabel = CATEGORY_LABELS[category] || 'Vestidos';

    try {
      const updated = await updateProductRecord(id, {
        name: body.name.trim(),
        subtitle: (body.subtitle || '').trim(),
        category,
        categoryLabel,
        price: Number(body.price),
        originalPrice: body.originalPrice ? Number(body.originalPrice) : null,
        image: body.image,
        gallery: Array.isArray(body.gallery) ? body.gallery : [],
        colors: body.colors || [{ name: 'Padrão', hex: '#DFD3C3' }],
        fabric: (body.fabric || '').trim(),
        fitNotes: (body.fitNotes || '').trim(),
        modelInfo: (body.modelInfo || '').trim(),
        isNew: Boolean(body.isNew),
        isBestSeller: Boolean(body.isBestSeller),
        isLimited: Boolean(body.isLimited),
        isActive: Boolean(body.isActive),
        stockBySize: body.stockBySize,
      });
      res.json({ product: updated });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Erro ao atualizar produto.' });
    }
  });

  app.patch(
    '/api/admin/products/:id/inventory',
    requireAdmin,
    async (req, res) => {
      const id = String(req.params.id);
      const { stockBySize } = req.body as {
        stockBySize: Record<SizeCode, number>;
      };

      if (!stockBySize) {
        res.status(400).json({ error: 'Grade de estoque não informada.' });
        return;
      }

      try {
        const updated = await updateProductInventoryRecord(id, stockBySize);
        res.json({ product: updated });
      } catch (err) {
        console.error(err);
        res.status(500).json({ error: 'Falha ao atualizar estoque.' });
      }
    }
  );

  app.patch(
    '/api/admin/products/:id/toggle-active',
    requireAdmin,
    async (req, res) => {
      const id = String(req.params.id);
      const updated = await toggleProductActiveRecord(id);
      res.json({ product: updated });
    }
  );

  app.delete('/api/admin/products/:id', requireAdmin, async (req, res) => {
    const id = String(req.params.id);
    await deleteProductRecord(id);
    res.json({ ok: true });
  });

  // Orders Management
  app.get('/api/admin/orders', requireAdmin, async (_req, res) => {
    const orders = await getOrders();
    res.json({ orders });
  });

  app.patch('/api/admin/orders/:id', requireAdmin, async (req, res) => {
    const id = String(req.params.id);
    const { status, trackingCode, notes } = req.body as {
      status?: OrderStatus;
      trackingCode?: string | null;
      notes?: string | null;
    };

    try {
      const updated = await updateOrderAtomic(id, {
        status,
        trackingCode,
        notes,
      });
      if (!updated) {
        res.status(404).json({ error: 'Pedido não encontrado.' });
        return;
      }
      res.json({ order: updated });
    } catch (err) {
      console.error(err);
      res.status(500).json({ error: 'Erro ao atualizar pedido.' });
    }
  });

  // Coupons Management
  app.get('/api/admin/coupons', requireAdmin, async (_req, res) => {
    const coupons = await getCoupons(false);
    res.json({ coupons });
  });

  app.post('/api/admin/coupons', requireAdmin, async (req, res) => {
    const { code, discountPercent, minSubtotal, description } = req.body as {
      code?: string;
      discountPercent?: number;
      minSubtotal?: number;
      description?: string;
    };

    const cleanCode = (code || '').trim().toUpperCase().replace(/\s+/g, '');
    if (!cleanCode || !discountPercent) {
      res
        .status(400)
        .json({ error: 'Informe código e percentual de desconto.' });
      return;
    }

    try {
      const coupons = await createCouponRecord({
        code: cleanCode,
        discountPercent: Math.min(80, Math.max(1, Number(discountPercent))),
        minSubtotal: Math.max(0, Number(minSubtotal || 0)),
        description: (description || `${discountPercent}% OFF promocional`).trim(),
      });
      res.status(201).json({ coupons });
    } catch {
      res.status(409).json({ error: 'Já existe um cupom com este código.' });
    }
  });

  app.patch('/api/admin/coupons/:code/toggle', requireAdmin, async (req, res) => {
    const code = String(req.params.code);
    const coupons = await toggleCouponRecord(code);
    res.json({ coupons });
  });

  app.delete('/api/admin/coupons/:code', requireAdmin, async (req, res) => {
    const code = String(req.params.code);
    const coupons = await deleteCouponRecord(code);
    res.json({ coupons });
  });

  // Restock Requests Management
  app.get('/api/admin/restock-requests', requireAdmin, async (_req, res) => {
    const requests = await getRestockRequests();
    res.json({ requests });
  });

  app.patch('/api/admin/restock-requests/:id', requireAdmin, async (req, res) => {
    const id = Number(String(req.params.id));
    const requests = await markRestockNotifiedRecord(id);
    res.json({ requests });
  });

  // Return clean JSON 404 for unknown /api/* endpoints
  app.all('/api/{*splat}', (req, res) => {
    res
      .status(404)
      .json({ error: `Rota de API não encontrada: ${req.method} ${req.path}` });
  });

  // Global JSON error handler so API routes never return raw HTML on unexpected exceptions
  app.use(
    (
      err: unknown,
      _req: Request,
      res: Response,
      _next: NextFunction
    ): void => {
      console.error('Unhandled API Error:', err);
      if (!res.headersSent) {
        const message =
          err instanceof Error ? err.message : 'Erro interno no servidor.';
        res.status(500).json({ error: message });
      }
    }
  );

  return app;
}

async function startStandaloneServer() {
  const app = await buildApiExpressApp();
  const httpServer = http.createServer(app);

  // =========================================================================
  // VITE DEV MIDDLEWARE OR PRODUCTION STATIC ASSETS
  // =========================================================================

  if (!IS_PROD) {
    const vitePkg = 'vi' + 'te';
    const { createServer: createViteServer } = await import(vitePkg);
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        allowedHosts: true,
        hmr: {
          server: httpServer,
        },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('{*splat}', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    const dbInfo = getDatabaseStatus();
    console.log(
      `✨ VC Closet Full-Stack Server running on http://0.0.0.0:${PORT} [Engine: ${dbInfo.activeEngine}]`
    );
  });
}

const entryScript = process.argv[1] ? path.resolve(process.argv[1]) : '';
const isDirectServerEntry =
  !process.env.VERCEL &&
  process.env.VCCLOSET_SERVERLESS !== '1' &&
  /server[\\/]index\.[jt]s$/i.test(entryScript);

if (isDirectServerEntry) {
  startStandaloneServer().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}
