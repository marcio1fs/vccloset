import crypto from 'node:crypto';
import QRCode from 'qrcode';
import {
  getPaymentSettingsMap,
  recordWebhookEvent,
  savePaymentTransactionRecord,
  settlePaymentWebhookAtomic,
} from './db';
import {
  OrderDTO,
  PaymentConfigStatusDTO,
  PaymentGatewayProvider,
  PaymentTransactionDTO,
  PaymentTransactionStatus,
} from '../src/types/shop';

// =============================================================================
// BANCO CENTRAL DO BRASIL (BCB) EMVCo BR CODE + CRC16-CCITT GENERATOR
// =============================================================================

function normalizeAscii(input: string, maxLen: number): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-Za-z0-9 ./-]/g, '')
    .trim()
    .toUpperCase()
    .slice(0, maxLen);
}

function emvField(id: string, value: string): string {
  const len = value.length.toString().padStart(2, '0');
  return `${id}${len}${value}`;
}

function computeCrc16Ccitt(payload: string): string {
  let crc = 0xffff;
  for (let i = 0; i < payload.length; i += 1) {
    crc ^= payload.charCodeAt(i) << 8;
    for (let bit = 0; bit < 8; bit += 1) {
      if ((crc & 0x8000) !== 0) {
        crc = ((crc << 1) ^ 0x1021) & 0xffff;
      } else {
        crc = (crc << 1) & 0xffff;
      }
    }
  }
  return crc.toString(16).toUpperCase().padStart(4, '0');
}

export function generateBcbPixBrCode(params: {
  pixKey: string;
  merchantName: string;
  merchantCity: string;
  amount: number;
  txid: string;
  description?: string;
}): string {
  const cleanKey = params.pixKey.trim();
  const cleanName =
    normalizeAscii(params.merchantName || 'VC CLOSET MODA', 25) ||
    'VC CLOSET MODA';
  const cleanCity =
    normalizeAscii(params.merchantCity || 'ITAPETINGA', 15) || 'ITAPETINGA';
  const cleanTxid =
    params.txid.replace(/[^A-Za-z0-9]/g, '').slice(0, 25) || 'VCCLOSET01';

  const gui = emvField('00', 'br.gov.bcb.pix');
  const keyField = emvField('01', cleanKey);
  const descField = params.description
    ? emvField('02', normalizeAscii(params.description, 30))
    : '';
  const merchantAccountInfo = emvField('26', `${gui}${keyField}${descField}`);

  const amountStr = Math.max(0.01, params.amount).toFixed(2);
  const additionalData = emvField('62', emvField('05', cleanTxid));

  const withoutCrc = [
    emvField('00', '01'), // Payload Format Indicator
    emvField('01', '12'), // Point of Initiation Method (12 = Dynamic/Single-use QR)
    merchantAccountInfo,
    emvField('52', '0000'), // Merchant Category Code
    emvField('53', '986'), // Currency BRL (ISO 4217)
    emvField('54', amountStr),
    emvField('58', 'BR'),
    emvField('59', cleanName),
    emvField('60', cleanCity),
    additionalData,
    '6304',
  ].join('');

  const crc = computeCrc16Ccitt(withoutCrc);
  return `${withoutCrc}${crc}`;
}

function detectBrandServer(cardNumber?: string): string {
  const d = (cardNumber || '').replace(/\D/g, '');
  if (/^4/.test(d)) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(d)) return 'Mastercard';
  if (
    /^(4011|4312|4389|4514|4576|5041|5067|5090|6277|6362|6363|650|6516|6550)/.test(
      d
    )
  ) {
    return 'Elo';
  }
  if (/^3[47]/.test(d)) return 'Amex';
  if (/^(606282|3841)/.test(d)) return 'Hipercard';
  return 'Mastercard';
}

// =============================================================================
// RESOLVED GATEWAY CONFIGURATION (ENV + NEON PAYMENT_SETTINGS)
// =============================================================================

interface ResolvedPaymentConfig {
  activeGateway: PaymentGatewayProvider;
  configuredViaEnv: boolean;
  pixKey: string;
  merchantName: string;
  merchantCity: string;
  webhookSecret: string;
  mpAccessToken: string;
  mpPublicKey: string;
  mpWebhookSecret: string;
  asaasApiKey: string;
  asaasEnvironment: 'sandbox' | 'production';
  asaasWebhookToken: string;
  stripeSecretKey: string;
  stripePublishableKey: string;
  stripeWebhookSecret: string;
}

export async function resolvePaymentConfig(): Promise<ResolvedPaymentConfig> {
  const dbMap = await getPaymentSettingsMap();

  const mpAccessToken =
    process.env.MP_ACCESS_TOKEN || dbMap.mpAccessToken || '';
  const mpPublicKey = process.env.MP_PUBLIC_KEY || dbMap.mpPublicKey || '';
  const mpWebhookSecret =
    process.env.MP_WEBHOOK_SECRET || dbMap.mpWebhookSecret || '';

  const asaasApiKey = process.env.ASAAS_API_KEY || dbMap.asaasApiKey || '';
  const asaasEnvironment = ((process.env.ASAAS_ENVIRONMENT ||
    dbMap.asaasEnvironment ||
    'sandbox') === 'production'
    ? 'production'
    : 'sandbox') as 'sandbox' | 'production';
  const asaasWebhookToken =
    process.env.ASAAS_WEBHOOK_TOKEN || dbMap.asaasWebhookToken || '';

  const stripeSecretKey =
    process.env.STRIPE_SECRET_KEY || dbMap.stripeSecretKey || '';
  const stripePublishableKey =
    process.env.STRIPE_PUBLISHABLE_KEY || dbMap.stripePublishableKey || '';
  const stripeWebhookSecret =
    process.env.STRIPE_WEBHOOK_SECRET || dbMap.stripeWebhookSecret || '';

  const pixKey = process.env.PIX_KEY || dbMap.pixKey || '';
  const merchantName =
    process.env.PIX_MERCHANT_NAME ||
    dbMap.merchantName ||
    'VC CLOSET MODA FEMININA';
  const merchantCity =
    process.env.PIX_MERCHANT_CITY || dbMap.merchantCity || 'ITAPETINGA';
  // Internal webhook secret: environment only, no hardcoded/DB fallback.
  const webhookSecret = process.env.PAYMENT_WEBHOOK_SECRET || '';

  const preferred = (dbMap.activeGateway ||
    process.env.PAYMENT_GATEWAY ||
    '') as PaymentGatewayProvider;

  let activeGateway: PaymentGatewayProvider = 'atelier-pix';
  if (preferred === 'mercadopago' && mpAccessToken) {
    activeGateway = 'mercadopago';
  } else if (preferred === 'asaas' && asaasApiKey) {
    activeGateway = 'asaas';
  } else if (preferred === 'stripe' && stripeSecretKey) {
    activeGateway = 'stripe';
  } else if (!preferred) {
    if (mpAccessToken) activeGateway = 'mercadopago';
    else if (asaasApiKey) activeGateway = 'asaas';
    else if (stripeSecretKey) activeGateway = 'stripe';
  }

  const configuredViaEnv = Boolean(
    process.env.MP_ACCESS_TOKEN ||
      process.env.ASAAS_API_KEY ||
      process.env.STRIPE_SECRET_KEY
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
    stripeWebhookSecret,
  };
}

export async function getPaymentConfigStatus(): Promise<PaymentConfigStatusDTO> {
  const cfg = await resolvePaymentConfig();
  return {
    activeGateway: cfg.activeGateway,
    configuredViaEnv: cfg.configuredViaEnv,
    pixKey: cfg.pixKey,
    merchantName: cfg.merchantName,
    merchantCity: cfg.merchantCity,
    hasMercadoPagoToken: Boolean(cfg.mpAccessToken),
    mercadoPagoPublicKey: cfg.mpPublicKey || undefined,
    hasAsaasApiKey: Boolean(cfg.asaasApiKey),
    asaasEnvironment: cfg.asaasEnvironment,
    hasStripeSecretKey: Boolean(cfg.stripeSecretKey),
    stripePublishableKey: cfg.stripePublishableKey || undefined,
    webhookSecretConfigured: Boolean(
      cfg.webhookSecret ||
        cfg.mpWebhookSecret ||
        cfg.asaasWebhookToken ||
        cfg.stripeWebhookSecret
    ),
  };
}

// =============================================================================
// ORDER PAYMENT INITIATION (MERCADO PAGO / ASAAS / STRIPE / ATELIER BCB PIX)
// =============================================================================

export interface CardPaymentInput {
  cardNumber?: string;
  holderName?: string;
  expiry?: string;
  cvv?: string;
  installments?: number;
  cardToken?: string;
}

export async function initiateOrderPayment(params: {
  order: OrderDTO;
  card?: CardPaymentInput;
}): Promise<{
  payment: PaymentTransactionDTO;
  synchronouslyApproved: boolean;
  gatewayWarning?: string;
}> {
  const cfg = await resolvePaymentConfig();
  const { order, card } = params;
  const txId = `PAY-${Date.now().toString(36).toUpperCase()}-${Math.random()
    .toString(36)
    .slice(2, 6)
    .toUpperCase()}`;
  const installments =
    order.paymentMethod === 'cartao'
      ? Math.min(6, Math.max(1, Number(card?.installments || 1)))
      : 1;

  let gatewayUsed: PaymentGatewayProvider = cfg.activeGateway;
  let gatewayWarning: string | undefined;

  // ---------------------------------------------------------------------------
  // 1. MERCADO PAGO DRIVER (/v1/payments)
  // ---------------------------------------------------------------------------
  if (gatewayUsed === 'mercadopago' && cfg.mpAccessToken) {
    try {
      const [firstName, ...restName] = order.customerName.trim().split(/\s+/);
      const lastName = restName.join(' ') || 'Cliente';
      const cpfDigits = (order.customerCpf || '').replace(/\D/g, '');

      if (order.paymentMethod === 'pix') {
        const mpBody: Record<string, unknown> = {
          transaction_amount: Number(order.total.toFixed(2)),
          description: `Pedido #${order.id} — VC Closet`,
          payment_method_id: 'pix',
          external_reference: order.id,
          payer: {
            email: order.customerEmail || 'cliente@vccloset.com.br',
            first_name: firstName,
            last_name: lastName,
            ...(cpfDigits.length === 11
              ? { identification: { type: 'CPF', number: cpfDigits } }
              : {}),
          },
        };

        const mpRes = await fetch('https://api.mercadopago.com/v1/payments', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${cfg.mpAccessToken}`,
            'Content-Type': 'application/json',
            'X-Idempotency-Key': txId,
          },
          body: JSON.stringify(mpBody),
        });
        const mpJson = (await mpRes.json()) as {
          id?: number | string;
          status?: string;
          date_of_expiration?: string;
          point_of_interaction?: {
            transaction_data?: {
              qr_code?: string;
              qr_code_base64?: string;
            };
          };
          message?: string;
        };

        if (!mpRes.ok || !mpJson.id) {
          throw new Error(mpJson.message || `Mercado Pago HTTP ${mpRes.status}`);
        }

        const copyPaste =
          mpJson.point_of_interaction?.transaction_data?.qr_code || '';
        const rawB64 =
          mpJson.point_of_interaction?.transaction_data?.qr_code_base64 || '';
        const qrDataUrl = rawB64
          ? rawB64.startsWith('data:')
            ? rawB64
            : `data:image/png;base64,${rawB64}`
          : copyPaste
          ? await QRCode.toDataURL(copyPaste, { margin: 1, width: 320 })
          : null;

        const isApproved = mpJson.status === 'approved';
        const saved = await savePaymentTransactionRecord({
          id: txId,
          orderId: order.id,
          gateway: 'mercadopago',
          externalId: String(mpJson.id),
          method: 'pix',
          amount: order.total,
          installments: 1,
          status: isApproved ? 'approved' : 'pending',
          pixQrCodeBase64: qrDataUrl,
          pixCopyPaste: copyPaste,
          pixExpiresAt:
            mpJson.date_of_expiration ||
            new Date(Date.now() + 15 * 60 * 1000).toISOString(),
          isSandbox: cfg.mpAccessToken.startsWith('TEST-'),
          paidAt: isApproved ? new Date().toISOString() : null,
        });

        return { payment: saved, synchronouslyApproved: isApproved };
      }
    } catch (err) {
      gatewayWarning =
        err instanceof Error
          ? `Mercado Pago indisponível (${err.message}); gerado via PIX BCB contingência.`
          : 'Contingência PIX BCB ativada.';
      gatewayUsed = 'atelier-pix';
    }
  }

  // ---------------------------------------------------------------------------
  // 2. ASAAS DRIVER (/v3/customers + /v3/payments + /pixQrCode)
  // ---------------------------------------------------------------------------
  if (gatewayUsed === 'asaas' && cfg.asaasApiKey) {
    try {
      const baseUrl =
        cfg.asaasEnvironment === 'production'
          ? 'https://api.asaas.com/v3'
          : 'https://sandbox.asaas.com/api/v3';
      const cpfDigits =
        (order.customerCpf || '').replace(/\D/g, '') || '24971563792';

      const custRes = await fetch(`${baseUrl}/customers`, {
        method: 'POST',
        headers: {
          access_token: cfg.asaasApiKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: order.customerName,
          email: order.customerEmail || undefined,
          mobilePhone: order.customerPhone.replace(/\D/g, ''),
          cpfCnpj: cpfDigits,
        }),
      });
      const custJson = (await custRes.json()) as { id?: string };
      if (!custRes.ok || !custJson.id) {
        throw new Error(`Asaas Customer HTTP ${custRes.status}`);
      }

      const dueDate = new Date(Date.now() + 86400 * 1000)
        .toISOString()
        .slice(0, 10);

      if (order.paymentMethod === 'pix') {
        const payRes = await fetch(`${baseUrl}/payments`, {
          method: 'POST',
          headers: {
            access_token: cfg.asaasApiKey,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            customer: custJson.id,
            billingType: 'PIX',
            value: Number(order.total.toFixed(2)),
            dueDate,
            externalReference: order.id,
            description: `Pedido #${order.id} — VC Closet`,
          }),
        });
        const payJson = (await payRes.json()) as { id?: string };
        if (!payRes.ok || !payJson.id) {
          throw new Error(`Asaas Payment HTTP ${payRes.status}`);
        }

        const qrRes = await fetch(`${baseUrl}/payments/${payJson.id}/pixQrCode`, {
          headers: { access_token: cfg.asaasApiKey },
        });
        const qrJson = (await qrRes.json()) as {
          encodedImage?: string;
          payload?: string;
          expirationDate?: string;
        };

        const saved = await savePaymentTransactionRecord({
          id: txId,
          orderId: order.id,
          gateway: 'asaas',
          externalId: payJson.id,
          method: 'pix',
          amount: order.total,
          installments: 1,
          status: 'pending',
          pixQrCodeBase64: qrJson.encodedImage
            ? `data:image/png;base64,${qrJson.encodedImage}`
            : null,
          pixCopyPaste: qrJson.payload || null,
          pixExpiresAt:
            qrJson.expirationDate ||
            new Date(Date.now() + 15 * 60 * 1000).toISOString(),
          isSandbox: cfg.asaasEnvironment === 'sandbox',
          paidAt: null,
        });

        return { payment: saved, synchronouslyApproved: false };
      }
    } catch (err) {
      gatewayWarning =
        err instanceof Error
          ? `Asaas indisponível (${err.message}); contingência local ativada.`
          : 'Contingência PIX BCB ativada.';
      gatewayUsed = 'atelier-pix';
    }
  }

  // ---------------------------------------------------------------------------
  // 3. STRIPE DRIVER (/v1/payment_intents)
  // ---------------------------------------------------------------------------
  if (gatewayUsed === 'stripe' && cfg.stripeSecretKey) {
    try {
      const form = new URLSearchParams();
      form.set('amount', String(Math.round(order.total * 100)));
      form.set('currency', 'brl');
      form.set('description', `Pedido #${order.id} — VC Closet`);
      form.set('metadata[order_id]', order.id);
      form.set('metadata[tx_id]', txId);
      if (order.paymentMethod === 'pix') {
        form.append('payment_method_types[]', 'pix');
      } else {
        form.append('payment_method_types[]', 'card');
      }

      const stRes = await fetch('https://api.stripe.com/v1/payment_intents', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${cfg.stripeSecretKey}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: form.toString(),
      });
      const stJson = (await stRes.json()) as {
        id?: string;
        status?: string;
        error?: { message?: string };
      };

      if (!stRes.ok || !stJson.id) {
        throw new Error(stJson.error?.message || `Stripe HTTP ${stRes.status}`);
      }

      if (order.paymentMethod === 'pix') {
        const brCode = cfg.pixKey
          ? generateBcbPixBrCode({
              pixKey: cfg.pixKey,
              merchantName: cfg.merchantName,
              merchantCity: cfg.merchantCity,
              amount: order.total,
              txid: order.id.replace(/[^A-Za-z0-9]/g, ''),
              description: `Pedido ${order.id}`,
            })
          : '';
        const qrDataUrl = brCode
          ? await QRCode.toDataURL(brCode, {
              margin: 1,
              width: 320,
              color: { dark: '#1B1715', light: '#FFFFFF' },
            })
          : null;

        const saved = await savePaymentTransactionRecord({
          id: txId,
          orderId: order.id,
          gateway: 'stripe',
          externalId: stJson.id,
          method: 'pix',
          amount: order.total,
          installments: 1,
          status: stJson.status === 'succeeded' ? 'approved' : 'pending',
          pixQrCodeBase64: qrDataUrl,
          pixCopyPaste: brCode || null,
          pixExpiresAt: new Date(Date.now() + 15 * 60 * 1000).toISOString(),
          isSandbox: cfg.stripeSecretKey.startsWith('sk_test_'),
          paidAt:
            stJson.status === 'succeeded' ? new Date().toISOString() : null,
        });
        return {
          payment: saved,
          synchronouslyApproved: stJson.status === 'succeeded',
        };
      }
    } catch (err) {
      gatewayWarning =
        err instanceof Error
          ? `Stripe indisponível (${err.message}); contingência ativada.`
          : 'Contingência ativada.';
      gatewayUsed = 'atelier-pix';
    }
  }

  // ---------------------------------------------------------------------------
  // 4. BUILT-IN BCB EMVCo BR CODE PIX (real merchant Pix key; confirmation is
  //    manual/admin or via signed webhook — never auto-approved locally)
  // ---------------------------------------------------------------------------
  if (order.paymentMethod === 'pix') {
    const cleanOrderRef = order.id.replace(/[^A-Za-z0-9]/g, '');
    const externalTxId = `E90400888${Date.now().toString().slice(-10)}${cleanOrderRef}`;
    const brCode = cfg.pixKey
      ? generateBcbPixBrCode({
          pixKey: cfg.pixKey,
          merchantName: cfg.merchantName,
          merchantCity: cfg.merchantCity,
          amount: order.total,
          txid: `${cleanOrderRef}${Date.now().toString().slice(-6)}`,
          description: `Pedido ${order.id}`,
        })
      : '';
    if (!cfg.pixKey) {
      gatewayWarning =
        'Chave Pix da loja não configurada (PIX_KEY): pedido registrado como pendente, sem QR Code. Fale com a loja para concluir o pagamento.';
    }

    const qrDataUrl = brCode
      ? await QRCode.toDataURL(brCode, {
          margin: 1,
          width: 320,
          color: { dark: '#1B1715', light: '#FFFFFF' },
        })
      : null;

    const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString();

    const saved = await savePaymentTransactionRecord({
      id: txId,
      orderId: order.id,
      gateway: 'atelier-pix',
      externalId: externalTxId,
      method: 'pix',
      amount: order.total,
      installments: 1,
      status: 'pending',
      pixQrCodeBase64: qrDataUrl,
      pixCopyPaste: brCode || null,
      pixExpiresAt: expiresAt,
      isSandbox: false,
      paidAt: null,
    });

    return {
      payment: saved,
      synchronouslyApproved: false,
      gatewayWarning,
    };
  }

  // Credit card: no gateway above confirmed this charge (gateway missing,
  // failed, or card flow not implemented for it). NEVER approve locally:
  // record the attempt as rejected so the order is not marked as paid.
  const rawDigits = (card?.cardNumber || '').replace(/\D/g, '');
  const cardLast4 = rawDigits.length >= 4 ? rawDigits.slice(-4) : null;
  const cardBrand = detectBrandServer(rawDigits);
  const cardWarning =
    'Pagamento com cartão não aprovado: nenhum gateway confirmou a transação. O pedido não foi pago — pague via Pix ou fale com a loja.';

  const savedCardTx = await savePaymentTransactionRecord({
    id: txId,
    orderId: order.id,
    gateway: gatewayUsed,
    externalId: `CARD-${Date.now().toString(36).toUpperCase()}`,
    method: 'cartao',
    amount: order.total,
    installments,
    status: 'rejected',
    cardBrand,
    cardLast4,
    authorizationCode: null,
    isSandbox: false,
    paidAt: null,
  });

  return {
    payment: savedCardTx,
    synchronouslyApproved: false,
    gatewayWarning: gatewayWarning
      ? `${gatewayWarning} ${cardWarning}`
      : cardWarning,
  };
}

// =============================================================================
// CRYPTOGRAPHIC WEBHOOK SIGNATURE VERIFICATION & SETTLEMENT
// =============================================================================

function requireWebhookSecret(secret: string): string {
  if (!secret || secret.length < 32) {
    throw new Error(
      'PAYMENT_WEBHOOK_SECRET ausente ou curto demais (mínimo 32 caracteres). Defina-o no ambiente.'
    );
  }
  return secret;
}

function safeEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf8');
  const bufB = Buffer.from(b, 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export async function signInternalWebhookPayload(
  rawBody: string
): Promise<string> {
  const cfg = await resolvePaymentConfig();
  return crypto
    .createHmac('sha256', requireWebhookSecret(cfg.webhookSecret))
    .update(rawBody)
    .digest('hex');
}

export async function verifyInternalWebhookSignature(
  rawBody: string,
  signatureHeader?: string
): Promise<boolean> {
  if (!signatureHeader) return false;
  try {
    const expected = await signInternalWebhookPayload(rawBody);
    return safeEqual(expected, signatureHeader.trim());
  } catch {
    // No/short PAYMENT_WEBHOOK_SECRET configured: fail closed.
    return false;
  }
}

export function verifyMercadoPagoSignature(params: {
  xSignature?: string;
  xRequestId?: string;
  dataId?: string;
  secret: string;
}): boolean {
  if (!params.secret) return false; // Fail closed: no secret, no webhook
  if (!params.xSignature) return false;

  const parts = Object.fromEntries(
    params.xSignature.split(',').map((kv) => {
      const [k, v] = kv.trim().split('=');
      return [k, v || ''];
    })
  );
  const ts = parts.ts;
  const v1 = parts.v1;
  if (!ts || !v1) return false;

  const manifest = [
    params.dataId ? `id:${params.dataId};` : '',
    params.xRequestId ? `request-id:${params.xRequestId};` : '',
    `ts:${ts};`,
  ].join('');

  const computed = crypto
    .createHmac('sha256', params.secret)
    .update(manifest)
    .digest('hex');
  return safeEqual(computed, v1);
}

export function verifyStripeWebhookSignature(params: {
  rawBody: string;
  stripeSignature?: string;
  secret: string;
}): boolean {
  if (!params.secret) return false; // Fail closed: no secret, no webhook
  if (!params.stripeSignature) return false;

  const pairs = params.stripeSignature.split(',').map((s) => s.trim().split('='));
  const t = pairs.find(([k]) => k === 't')?.[1];
  const v1 = pairs.find(([k]) => k === 'v1')?.[1];
  if (!t || !v1) return false;

  const signedPayload = `${t}.${params.rawBody}`;
  const expected = crypto
    .createHmac('sha256', params.secret)
    .update(signedPayload)
    .digest('hex');
  return safeEqual(expected, v1);
}

export async function processPaymentWebhookEvent(input: {
  gateway: PaymentGatewayProvider;
  eventType: string;
  identifier: string;
  mappedStatus: PaymentTransactionStatus;
  signatureValid: boolean;
  authorizationCode?: string | null;
  rawPayload?: unknown;
}): Promise<{
  ok: boolean;
  payment: PaymentTransactionDTO | null;
  order: OrderDTO | null;
}> {
  if (!input.signatureValid) {
    await recordWebhookEvent({
      gateway: input.gateway,
      eventType: input.eventType,
      externalId: input.identifier,
      orderId: null,
      signatureValid: false,
      processedStatus: 'rejected_invalid_signature',
      payloadJson: JSON.stringify(input.rawPayload || {}),
    });
    return { ok: false, payment: null, order: null };
  }

  const settled = await settlePaymentWebhookAtomic({
    transactionId: input.identifier,
    newStatus: input.mappedStatus,
    authorizationCode: input.authorizationCode,
  });

  await recordWebhookEvent({
    gateway: input.gateway,
    eventType: input.eventType,
    externalId: settled.payment?.externalId || input.identifier,
    orderId: settled.order?.id || settled.payment?.orderId || null,
    signatureValid: true,
    processedStatus: settled.payment
      ? `order_${settled.order?.status || 'synced'}`
      : 'tx_not_found',
    payloadJson: JSON.stringify(input.rawPayload || {}),
  });

  return {
    ok: Boolean(settled.payment),
    payment: settled.payment,
    order: settled.order,
  };
}
