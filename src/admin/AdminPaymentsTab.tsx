import React, { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  QrCode,
  Settings2,
  ShieldCheck,
  Webhook,
  Zap,
} from 'lucide-react';
import {
  PaymentConfigStatusDTO,
  PaymentGatewayProvider,
  PaymentTransactionDTO,
  WebhookEventDTO,
} from '../types/shop';
import { formatBRL } from '../utils/formatters';

interface AdminPaymentsTabProps {
  transactions: PaymentTransactionDTO[];
  webhooks: WebhookEventDTO[];
  paymentConfig: PaymentConfigStatusDTO | null;
  token: string;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

const GATEWAY_LABELS: Record<
  PaymentGatewayProvider,
  { name: string; subtitle: string; badge: string }
> = {
  'atelier-pix': {
    name: 'PIX Nativo BCB (EMVCo + Webhook HMAC)',
    subtitle: 'QR Code dinâmico padrão Banco Central pronto sem chaves externas',
    badge: 'bg-emerald-100 text-emerald-900',
  },
  mercadopago: {
    name: 'Mercado Pago',
    subtitle: 'PIX Dinâmico + Checkout Transparente + Webhook IPN',
    badge: 'bg-sky-100 text-sky-900',
  },
  asaas: {
    name: 'Asaas Pagamentos',
    subtitle: 'PIX QR Code + Cartão parcelado 6x + Webhook Automático',
    badge: 'bg-indigo-100 text-indigo-900',
  },
  stripe: {
    name: 'Stripe Brasil',
    subtitle: 'PaymentIntents BRL + Webhook Stripe-Signature',
    badge: 'bg-violet-100 text-violet-900',
  },
};

export const AdminPaymentsTab: React.FC<AdminPaymentsTabProps> = ({
  transactions,
  webhooks,
  paymentConfig,
  token,
  onRefresh,
  onNotify,
}) => {
  const [showConfigForm, setShowConfigForm] = useState(false);
  const [selectedGateway, setSelectedGateway] =
    useState<PaymentGatewayProvider>(
      paymentConfig?.activeGateway || 'atelier-pix'
    );
  const [pixKey, setPixKey] = useState(
    paymentConfig?.pixKey || 'financeiro@vccloset.com.br'
  );
  const [merchantName, setMerchantName] = useState(
    paymentConfig?.merchantName || 'VC CLOSET MODA FEMININA'
  );
  const [merchantCity, setMerchantCity] = useState(
    paymentConfig?.merchantCity || 'ITAPETINGA'
  );

  // External Gateway Credentials
  const [mpAccessToken, setMpAccessToken] = useState('');
  const [mpPublicKey, setMpPublicKey] = useState(
    paymentConfig?.mercadoPagoPublicKey || ''
  );
  const [mpWebhookSecret, setMpWebhookSecret] = useState('');

  const [asaasApiKey, setAsaasApiKey] = useState('');
  const [asaasEnvironment, setAsaasEnvironment] = useState<
    'sandbox' | 'production'
  >(paymentConfig?.asaasEnvironment || 'sandbox');
  const [asaasWebhookToken, setAsaasWebhookToken] = useState('');

  const [stripeSecretKey, setStripeSecretKey] = useState('');
  const [stripeWebhookSecret, setStripeWebhookSecret] = useState('');

  const [savingConfig, setSavingConfig] = useState(false);
  const [settlingId, setSettlingId] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://vccloset.com.br';

  const activeMeta =
    GATEWAY_LABELS[paymentConfig?.activeGateway || 'atelier-pix'];

  const copyText = (val: string, msg: string) => {
    navigator.clipboard?.writeText(val).catch(() => {});
    setCopiedUrl(val);
    onNotify(msg);
    setTimeout(() => setCopiedUrl(null), 2200);
  };

  const handleSaveGateway = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    try {
      const payload: Record<string, string> = {
        activeGateway: selectedGateway,
        pixKey,
        merchantName,
        merchantCity,
        asaasEnvironment,
      };
      if (mpAccessToken.trim()) payload.mpAccessToken = mpAccessToken.trim();
      if (mpPublicKey.trim()) payload.mpPublicKey = mpPublicKey.trim();
      if (mpWebhookSecret.trim())
        payload.mpWebhookSecret = mpWebhookSecret.trim();
      if (asaasApiKey.trim()) payload.asaasApiKey = asaasApiKey.trim();
      if (asaasWebhookToken.trim())
        payload.asaasWebhookToken = asaasWebhookToken.trim();
      if (stripeSecretKey.trim())
        payload.stripeSecretKey = stripeSecretKey.trim();
      if (stripeWebhookSecret.trim())
        payload.stripeWebhookSecret = stripeWebhookSecret.trim();

      const res = await fetch('/api/admin/payment-config', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      if (res.ok) {
        onNotify('Configuração de Gateway & PIX salva no Neon PostgreSQL!');
        setShowConfigForm(false);
        await onRefresh();
      }
    } finally {
      setSavingConfig(false);
    }
  };

  const handleManualWebhookSettle = async (
    txId: string,
    status: 'approved' | 'refunded'
  ) => {
    setSettlingId(txId);
    try {
      const res = await fetch(`/api/admin/payments/${txId}/settle`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        onNotify(
          status === 'approved'
            ? 'Pagamento aprovado e pedido liberado para separação!'
            : 'Pagamento estornado e estoque devolvido!'
        );
        await onRefresh();
      }
    } finally {
      setSettlingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Gateway Status Card */}
      <div className="bg-white rounded-3xl p-5 sm:p-6 border border-[#E6DDD0] shadow-2xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-[#1B1715] text-[#C5A47E] flex items-center justify-center shrink-0">
              <QrCode className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm sm:text-base font-bold text-[#1B1715]">
                  Gateway de Pagamento & PIX Dinâmico
                </h2>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${activeMeta.badge}`}
                >
                  {activeMeta.name}
                </span>
              </div>
              <p className="text-xs text-[#6E655F] mt-1">
                Chave PIX ativa: <strong className="text-[#1B1715]">{paymentConfig?.pixKey}</strong>{' '}
                • Beneficiário: <strong>{paymentConfig?.merchantName}</strong>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setShowConfigForm((p) => !p)}
            className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-full bg-[#FAF7F2] hover:bg-[#F3EDE4] border border-[#E6DDD0] text-xs font-semibold text-[#1B1715]"
          >
            <Settings2 className="w-3.5 h-3.5 text-[#9E533E]" />
            <span>
              {showConfigForm
                ? 'Fechar Configuração'
                : 'Configurar Mercado Pago / Asaas / Stripe'}
            </span>
          </button>
        </div>

        {/* Copyable Webhook Endpoints Strip */}
        <div className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E6DDD0] space-y-2">
          <p className="text-[11px] font-bold uppercase tracking-wider text-[#6E655F] flex items-center gap-1.5">
            <Webhook className="w-3.5 h-3.5 text-[#9E533E]" />
            URLs de Webhook Prontas para Produção (Aprovação Automática)
          </p>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            {[
              { label: 'Mercado Pago', path: '/api/webhooks/mercadopago' },
              { label: 'Asaas', path: '/api/webhooks/asaas' },
              { label: 'Stripe', path: '/api/webhooks/stripe' },
            ].map((wh) => {
              const full = `${origin}${wh.path}`;
              return (
                <button
                  key={wh.path}
                  type="button"
                  onClick={() =>
                    copyText(full, `URL do Webhook ${wh.label} copiada!`)
                  }
                  className="p-2.5 rounded-xl bg-white border border-[#E6DDD0] hover:border-[#9E533E] text-left flex items-center justify-between gap-2 text-xs"
                >
                  <div className="min-w-0">
                    <span className="font-bold text-[#1B1715] block">
                      {wh.label}
                    </span>
                    <span className="text-[10px] font-mono text-[#6E655F] truncate block">
                      {wh.path}
                    </span>
                  </div>
                  {copiedUrl === full ? (
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  ) : (
                    <Copy className="w-3.5 h-3.5 text-[#6E655F] shrink-0" />
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Expandable Gateway Configurator */}
        {showConfigForm && (
          <form
            onSubmit={handleSaveGateway}
            className="pt-4 border-t border-[#E6DDD0] space-y-4"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
              {(Object.keys(GATEWAY_LABELS) as PaymentGatewayProvider[]).map(
                (gw) => (
                  <button
                    key={gw}
                    type="button"
                    onClick={() => setSelectedGateway(gw)}
                    className={`p-3 rounded-2xl border text-left transition-all ${
                      selectedGateway === gw
                        ? 'border-[#9E533E] bg-[#FAF7F2]'
                        : 'border-[#E6DDD0] bg-white'
                    }`}
                  >
                    <p className="text-xs font-bold text-[#1B1715]">
                      {GATEWAY_LABELS[gw].name}
                    </p>
                    <p className="text-[11px] text-[#6E655F] mt-0.5">
                      {GATEWAY_LABELS[gw].subtitle}
                    </p>
                  </button>
                )
              )}
            </div>

            {/* PIX BCB Core Fields */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-2xl bg-[#FAF7F2] border border-[#E6DDD0]">
              <div>
                <label className="text-[11px] font-semibold text-[#1B1715] block mb-1">
                  Chave PIX Oficial (CNPJ, E-mail, Celular ou EVP)
                </label>
                <input
                  type="text"
                  value={pixKey}
                  onChange={(e) => setPixKey(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#E6DDD0] text-xs"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#1B1715] block mb-1">
                  Nome do Recebedor (EMV)
                </label>
                <input
                  type="text"
                  value={merchantName}
                  onChange={(e) => setMerchantName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#E6DDD0] text-xs"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-[#1B1715] block mb-1">
                  Cidade (EMV)
                </label>
                <input
                  type="text"
                  value={merchantCity}
                  onChange={(e) => setMerchantCity(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-white border border-[#E6DDD0] text-xs"
                />
              </div>
            </div>

            {selectedGateway === 'mercadopago' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-2xl bg-[#FAF7F2] border border-[#E6DDD0]">
                <input
                  type="password"
                  autoComplete="new-password"
                  value={mpAccessToken}
                  onChange={(e) => setMpAccessToken(e.target.value)}
                  placeholder="Access Token (APP_USR-... ou TEST-...)"
                  className="px-3 py-2 rounded-xl bg-white border border-[#E6DDD0] text-xs"
                />
                <input
                  type="text"
                  autoComplete="off"
                  value={mpPublicKey}
                  onChange={(e) => setMpPublicKey(e.target.value)}
                  placeholder="Public Key"
                  className="px-3 py-2 rounded-xl bg-white border border-[#E6DDD0] text-xs"
                />
                <input
                  type="password"
                  autoComplete="new-password"
                  value={mpWebhookSecret}
                  onChange={(e) => setMpWebhookSecret(e.target.value)}
                  placeholder="Assinatura Secreta Webhook (Opcional)"
                  className="px-3 py-2 rounded-xl bg-white border border-[#E6DDD0] text-xs"
                />
              </div>
            )}

            {selectedGateway === 'asaas' && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 p-4 rounded-2xl bg-[#FAF7F2] border border-[#E6DDD0]">
                <input
                  type="password"
                  autoComplete="new-password"
                  value={asaasApiKey}
                  onChange={(e) => setAsaasApiKey(e.target.value)}
                  placeholder="Asaas API Key ($aact_...)"
                  className="px-3 py-2 rounded-xl bg-white border border-[#E6DDD0] text-xs"
                />
                <select
                  value={asaasEnvironment}
                  onChange={(e) =>
                    setAsaasEnvironment(
                      e.target.value as 'sandbox' | 'production'
                    )
                  }
                  className="px-3 py-2 rounded-xl bg-white border border-[#E6DDD0] text-xs"
                >
                  <option value="sandbox">Asaas Sandbox</option>
                  <option value="production">Asaas Produção</option>
                </select>
                <input
                  type="password"
                  autoComplete="new-password"
                  value={asaasWebhookToken}
                  onChange={(e) => setAsaasWebhookToken(e.target.value)}
                  placeholder="Token de Autenticação do Webhook"
                  className="px-3 py-2 rounded-xl bg-white border border-[#E6DDD0] text-xs"
                />
              </div>
            )}

            {selectedGateway === 'stripe' && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-4 rounded-2xl bg-[#FAF7F2] border border-[#E6DDD0]">
                <input
                  type="password"
                  autoComplete="new-password"
                  value={stripeSecretKey}
                  onChange={(e) => setStripeSecretKey(e.target.value)}
                  placeholder="Stripe Secret Key (sk_live_... ou sk_test_...)"
                  className="px-3 py-2 rounded-xl bg-white border border-[#E6DDD0] text-xs"
                />
                <input
                  type="password"
                  autoComplete="new-password"
                  value={stripeWebhookSecret}
                  onChange={(e) => setStripeWebhookSecret(e.target.value)}
                  placeholder="Stripe Webhook Secret (whsec_...)"
                  className="px-3 py-2 rounded-xl bg-white border border-[#E6DDD0] text-xs"
                />
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={savingConfig}
                className="px-6 py-2.5 rounded-full bg-[#1B1715] hover:bg-[#9E533E] text-white text-xs font-semibold"
              >
                {savingConfig ? 'Salvando...' : 'Salvar Configuração de Pagamentos'}
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Transactions & Live Webhook Monitor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Transactions List */}
        <div className="lg:col-span-7 bg-white rounded-3xl p-5 sm:p-6 border border-[#E6DDD0] space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm sm:text-base font-bold text-[#1B1715]">
              Transações Recentes ({transactions.length})
            </h3>
            <span className="text-[11px] text-[#6E655F]">
              PIX Dinâmico & Cartão
            </span>
          </div>

          {transactions.length === 0 ? (
            <p className="text-xs text-[#6E655F] py-8 text-center">
              Nenhuma transação registrada ainda. Realize um pedido na loja para
              testar o PIX Dinâmico ou Cartão!
            </p>
          ) : (
            <div className="space-y-3">
              {transactions.map((tx) => (
                <div
                  key={tx.id}
                  className="p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E6DDD0] flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-bold text-[#1B1715]">
                        Pedido #{tx.orderId}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${
                          tx.status === 'approved'
                            ? 'bg-emerald-100 text-emerald-900'
                            : tx.status === 'pending'
                            ? 'bg-amber-100 text-amber-900'
                            : 'bg-red-100 text-red-800'
                        }`}
                      >
                        {tx.status === 'approved'
                          ? 'Aprovado'
                          : tx.status === 'pending'
                          ? 'Aguardando PIX'
                          : tx.status}
                      </span>
                      <span className="text-[10px] text-[#6E655F] font-mono">
                        {tx.id}
                      </span>
                    </div>

                    <p className="text-xs text-[#6E655F] flex items-center gap-1.5">
                      {tx.method === 'pix' ? (
                        <>
                          <QrCode className="w-3.5 h-3.5 text-[#2D6A4F]" />
                          <span>PIX Dinâmico ({tx.gateway})</span>
                        </>
                      ) : (
                        <>
                          <CreditCard className="w-3.5 h-3.5 text-[#9E533E]" />
                          <span>
                            {tx.cardBrand} •••• {tx.cardLast4} ({tx.installments}x)
                          </span>
                        </>
                      )}
                      <span>•</span>
                      <strong className="text-[#1B1715]">
                        {formatBRL(tx.amount)}
                      </strong>
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {tx.status === 'pending' && (
                      <button
                        type="button"
                        disabled={settlingId === tx.id}
                        onClick={() =>
                          void handleManualWebhookSettle(tx.id, 'approved')
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#2D6A4F] hover:bg-[#23533D] text-white text-[11px] font-semibold"
                      >
                        <Zap className="w-3 h-3" />
                        <span>Aprovar PIX</span>
                      </button>
                    )}
                    {tx.status === 'approved' && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2D6A4F]">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Compensado</span>
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Webhook Audit Log */}
        <div className="lg:col-span-5 bg-white rounded-3xl p-5 sm:p-6 border border-[#E6DDD0] space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm sm:text-base font-bold text-[#1B1715] flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-[#2D6A4F]" />
              <span>Log de Webhooks ({webhooks.length})</span>
            </h3>
          </div>

          {webhooks.length === 0 ? (
            <p className="text-xs text-[#6E655F] py-8 text-center">
              Os eventos recebidos dos bancos/gateways aparecerão aqui em tempo
              real com verificação de assinatura HMAC.
            </p>
          ) : (
            <div className="space-y-2.5">
              {webhooks.map((wh) => (
                <div
                  key={wh.id}
                  className="p-3 rounded-2xl bg-[#FAF7F2] border border-[#E6DDD0] text-xs space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-[#1B1715]">
                      {wh.eventType}
                    </span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                        wh.signatureValid
                          ? 'bg-emerald-100 text-emerald-900'
                          : 'bg-red-100 text-red-800'
                      }`}
                    >
                      {wh.signatureValid ? 'HMAC Válido' : 'Rejeitado'}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#6E655F]">
                    Gateway: <strong>{wh.gateway}</strong>
                    {wh.orderId ? ` • Pedido #${wh.orderId}` : ''} • Resultado:{' '}
                    <code>{wh.processedStatus}</code>
                  </p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
