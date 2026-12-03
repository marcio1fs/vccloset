import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  LayoutDashboard,
  Lock,
  MessageCircle,
  QrCode,
  RefreshCw,
  ShieldCheck,
  Truck,
  X,
  Zap,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { PaymentTransactionDTO } from '../types/shop';
import {
  CUSTOMER_LOOKUP_STORAGE_KEY,
  buildWhatsAppStylistUrl,
  detectCardBrand,
  formatBRL,
  formatCardExpiryMask,
  formatCardNumberMask,
  formatCepMask,
  formatCpfMask,
  formatPhoneMask,
} from '../utils/formatters';

export const CheckoutModal: React.FC = () => {
  const {
    cart,
    isCheckoutOpen,
    setIsCheckoutOpen,
    clearCart,
    refreshStorefront,
    cep,
    setCep,
    shippingCost,
    selectedShippingMethodLabel,
    finalTotalCard,
    finalTotalPix,
    appliedCoupon,
    showToast,
  } = useShop();

  const [step, setStep] = useState<
    'dados' | 'pagamento' | 'aguardando-pix' | 'confirmado'
  >('dados');
  const [paymentMethod, setPaymentMethod] = useState<'pix' | 'cartao'>('pix');

  // Customer info
  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerCpf, setCustomerCpf] = useState('');
  const [customerAddress, setCustomerAddress] = useState('');

  // Credit Card fields
  const [cardNumber, setCardNumber] = useState('');
  const [cardHolder, setCardHolder] = useState('');
  const [cardExpiry, setCardExpiry] = useState('');
  const [cardCvv, setCardCvv] = useState('');
  const [installments, setInstallments] = useState<number>(3);

  // Order & Real Payment Transaction state
  const [orderCode, setOrderCode] = useState('VC-8492');
  const [activePayment, setActivePayment] =
    useState<PaymentTransactionDTO | null>(null);
  const [copiedPix, setCopiedPix] = useState(false);
  const [secondsRemaining, setSecondsRemaining] = useState(900);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSimulatingWebhook, setIsSimulatingWebhook] = useState(false);

  // Live 15-minute countdown + Automatic Webhook Polling when waiting for PIX
  useEffect(() => {
    if (!isCheckoutOpen || step !== 'aguardando-pix' || !orderCode) return;

    const countdownId = window.setInterval(() => {
      if (activePayment?.pixExpiresAt) {
        const diff = Math.max(
          0,
          Math.floor((Date.parse(activePayment.pixExpiresAt) - Date.now()) / 1000)
        );
        setSecondsRemaining(diff);
      } else {
        setSecondsRemaining((prev) => Math.max(0, prev - 1));
      }
    }, 1000);

    const pollId = window.setInterval(async () => {
      try {
        const res = await fetch(`/api/orders/${orderCode}/payment`);
        if (!res.ok) return;
        const data = await res.json();
        if (data.payment) {
          setActivePayment(data.payment);
        }
        if (
          data.orderStatus === 'pago' ||
          data.payment?.status === 'approved'
        ) {
          setStep('confirmado');
          showToast(
            'Pagamento PIX confirmado!',
            `Pedido #${orderCode} aprovado automaticamente via Webhook.`
          );
          await refreshStorefront();
        }
      } catch {
        // Ignore transient network poll error
      }
    }, 2500);

    return () => {
      window.clearInterval(countdownId);
      window.clearInterval(pollId);
    };
  }, [
    isCheckoutOpen,
    step,
    orderCode,
    activePayment?.pixExpiresAt,
    refreshStorefront,
    showToast,
  ]);

  if (!isCheckoutOpen) return null;

  const detectedBrand = detectCardBrand(cardNumber);

  const formatCountdown = (sec: number) => {
    const m = Math.floor(sec / 60)
      .toString()
      .padStart(2, '0');
    const s = (sec % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  const handleContinueToPayment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerName.trim() || !customerAddress.trim()) {
      showToast('Preencha nome e endereço', 'Necessário para envio com seguro.');
      return;
    }
    setStep('pagamento');
  };

  const handleConfirmOrder = async () => {
    if (paymentMethod === 'cartao') {
      const digits = cardNumber.replace(/\D/g, '');
      if (digits.length < 13 || !cardHolder.trim() || cardCvv.length < 3) {
        showToast(
          'Dados do cartão incompletos',
          'Informe número válido, titular, validade e CVV.'
        );
        return;
      }
    }

    setIsSubmitting(true);
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          customerName,
          customerPhone,
          customerEmail,
          customerCpf,
          customerCep: cep,
          customerAddress,
          paymentMethod,
          shippingMethod: selectedShippingMethodLabel,
          shippingCost,
          couponCode: appliedCoupon,
          card:
            paymentMethod === 'cartao'
              ? {
                  cardNumber,
                  holderName: cardHolder,
                  expiry: cardExpiry,
                  cvv: cardCvv,
                  installments,
                }
              : undefined,
          items: cart.map((c) => ({
            productId: c.product.id,
            size: c.selectedSize,
            colorName: c.selectedColor.name,
            quantity: c.quantity,
          })),
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        showToast('Atenção', data.error || 'Verifique os dados informados.');
        await refreshStorefront();
        return;
      }

      const newOrderId =
        data.order?.id || `VC-${Math.floor(1000 + Math.random() * 9000)}`;
      setOrderCode(newOrderId);
      setActivePayment(data.payment || null);
      setSecondsRemaining(900);

      const preferredLookup =
        customerEmail.trim() ||
        customerCpf.trim() ||
        customerPhone.trim() ||
        newOrderId;
      localStorage.setItem(CUSTOMER_LOOKUP_STORAGE_KEY, preferredLookup);

      clearCart();
      await refreshStorefront();

      if (
        paymentMethod === 'pix' &&
        data.payment &&
        data.payment.status === 'pending'
      ) {
        setStep('aguardando-pix');
      } else {
        setStep('confirmado');
      }
    } catch {
      showToast('Erro de conexão', 'Tente novamente em instantes.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSimulatePixWebhook = async () => {
    if (!activePayment) return;
    setIsSimulatingWebhook(true);
    try {
      const res = await fetch(
        `/api/payments/${activePayment.id}/simulate-webhook`,
        { method: 'POST' }
      );
      const data = await res.json();
      if (res.ok && data.ok) {
        setActivePayment(data.payment);
        setStep('confirmado');
        showToast(
          'Webhook PIX recebido!',
          `Assinatura HMAC validada • Pedido #${orderCode} aprovado no banco.`
        );
        await refreshStorefront();
      } else {
        showToast('Aviso', data.error || 'Não foi possível simular webhook.');
      }
    } catch {
      showToast('Erro ao disparar webhook', 'Verifique sua conexão.');
    } finally {
      setIsSimulatingWebhook(false);
    }
  };

  const handleCopyPixCode = () => {
    if (!activePayment?.pixCopyPaste) return;
    navigator.clipboard?.writeText(activePayment.pixCopyPaste).catch(() => {});
    setCopiedPix(true);
    showToast('Código PIX Copia e Cola copiado!', 'Cole no app do seu banco.');
    setTimeout(() => setCopiedPix(false), 2600);
  };

  const handleClose = () => {
    setIsCheckoutOpen(false);
    setTimeout(() => {
      setStep('dados');
      setActivePayment(null);
    }, 300);
  };

  const whatsappSummaryText = [
    `Olá! Gostaria de finalizar meu pedido na *VC Closet*:`,
    ...cart.map(
      (i) =>
        `• ${i.quantity}x ${i.product.name} (Tam ${i.selectedSize} - ${i.selectedColor.name})`
    ),
    appliedCoupon ? `Cupom aplicado: ${appliedCoupon}` : '',
    `Total no PIX: ${formatBRL(finalTotalPix)}`,
    customerName ? `Cliente: ${customerName}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Checkout Seguro VC Closet"
    >
      <div
        className="fixed inset-0 bg-black/55 backdrop-blur-xs"
        onClick={handleClose}
      />

      <div className="relative z-10 w-full sm:max-w-xl max-h-[92vh] bg-[#FAF7F2] rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-y-auto animate-slide-up">
        <div className="p-5 sm:p-7">
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-[#E6DDD0]">
            <div className="flex items-center gap-2">
              <Lock className="w-4 h-4 text-[#2D6A4F]" />
              <h2 className="font-editorial text-2xl font-semibold text-[#1B1715]">
                {step === 'confirmado'
                  ? 'Pagamento Confirmado!'
                  : step === 'aguardando-pix'
                  ? `PIX Dinâmico • #${orderCode}`
                  : 'Checkout Seguro'}
              </h2>
            </div>
            <button
              type="button"
              onClick={handleClose}
              className="w-9 h-9 rounded-full bg-[#F3EDE4] flex items-center justify-center text-[#1B1715]"
              aria-label="Fechar checkout"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* STEP 1: DADOS & ENTREGA */}
          {step === 'dados' && (
            <form onSubmit={handleContinueToPayment} className="mt-5 space-y-4">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#9E533E]">
                <span className="w-5 h-5 rounded-full bg-[#9E533E] text-white flex items-center justify-center">
                  1
                </span>
                <span>Identificação & Endereço de Entrega</span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-semibold text-[#1B1715] block mb-1">
                    Nome Completo *
                  </label>
                  <input
                    type="text"
                    required
                    value={customerName}
                    onChange={(e) => setCustomerName(e.target.value)}
                    placeholder="Ex: Ana Clara Souza"
                    className="w-full px-3.5 py-3 rounded-xl bg-white border border-[#E6DDD0] text-sm outline-none focus:border-[#9E533E]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#1B1715] block mb-1">
                    E-mail
                  </label>
                  <input
                    type="email"
                    value={customerEmail}
                    onChange={(e) => setCustomerEmail(e.target.value)}
                    placeholder="ana@email.com"
                    className="w-full px-3.5 py-3 rounded-xl bg-white border border-[#E6DDD0] text-sm outline-none focus:border-[#9E533E]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-semibold text-[#1B1715] block mb-1">
                    WhatsApp / Telefone *
                  </label>
                  <input
                    type="tel"
                    required
                    value={customerPhone}
                    onChange={(e) =>
                      setCustomerPhone(formatPhoneMask(e.target.value))
                    }
                    placeholder="(77) 99999-0000"
                    className="w-full px-3.5 py-3 rounded-xl bg-white border border-[#E6DDD0] text-sm outline-none focus:border-[#9E533E]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#1B1715] block mb-1">
                    CPF (Nota & PIX)
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={customerCpf}
                    onChange={(e) =>
                      setCustomerCpf(formatCpfMask(e.target.value))
                    }
                    placeholder="000.000.000-00"
                    className="w-full px-3.5 py-3 rounded-xl bg-white border border-[#E6DDD0] text-sm outline-none focus:border-[#9E533E]"
                  />
                </div>
                <div>
                  <label className="text-xs font-semibold text-[#1B1715] block mb-1">
                    CEP
                  </label>
                  <input
                    type="text"
                    inputMode="numeric"
                    value={cep}
                    onChange={(e) => setCep(formatCepMask(e.target.value))}
                    placeholder="45700-000"
                    className="w-full px-3.5 py-3 rounded-xl bg-white border border-[#E6DDD0] text-sm outline-none focus:border-[#9E533E]"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-[#1B1715] block mb-1">
                  Endereço Completo (Rua, Número, Bairro, Cidade/UF) *
                </label>
                <input
                  type="text"
                  required
                  value={customerAddress}
                  onChange={(e) => setCustomerAddress(e.target.value)}
                  placeholder="Av. Principal, 240, Centro — Itapetinga/BA"
                  className="w-full px-3.5 py-3 rounded-xl bg-white border border-[#E6DDD0] text-sm outline-none focus:border-[#9E533E]"
                />
              </div>

              <div className="pt-3 flex flex-col sm:flex-row gap-2.5">
                <button
                  type="submit"
                  className="flex-1 py-3.5 px-6 rounded-full bg-[#1B1715] hover:bg-[#9E533E] text-white text-sm font-semibold transition-colors min-h-[48px]"
                >
                  Ir para Pagamento
                </button>
                <a
                  href={buildWhatsAppStylistUrl(whatsappSummaryText)}
                  target="_blank"
                  rel="noreferrer"
                  className="py-3.5 px-5 rounded-full bg-[#2D6A4F] hover:bg-[#23533D] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 min-h-[48px]"
                >
                  <MessageCircle className="w-4 h-4" />
                  <span>Concluir no WhatsApp</span>
                </a>
              </div>
            </form>
          )}

          {/* STEP 2: ESCOLHA DO PAGAMENTO (PIX DINÂMICO OU CARTÃO 6X) */}
          {step === 'pagamento' && (
            <div className="mt-5 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#9E533E]">
                  <span className="w-5 h-5 rounded-full bg-[#9E533E] text-white flex items-center justify-center">
                    2
                  </span>
                  <span>Escolha a Forma de Pagamento</span>
                </div>
                <button
                  type="button"
                  onClick={() => setStep('dados')}
                  className="text-xs text-[#6E655F] underline"
                >
                  Editar entrega
                </button>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setPaymentMethod('pix')}
                  className={`p-3.5 rounded-2xl border text-left transition-all ${
                    paymentMethod === 'pix'
                      ? 'border-[#2D6A4F] bg-[#EAF4EE]/60 shadow-2xs'
                      : 'border-[#E6DDD0] bg-white'
                  }`}
                >
                  <QrCode className="w-5 h-5 text-[#2D6A4F] mb-1.5" />
                  <p className="text-xs sm:text-sm font-bold text-[#1B1715]">
                    PIX Dinâmico (-5%)
                  </p>
                  <p className="text-xs font-semibold text-[#2D6A4F]">
                    {formatBRL(finalTotalPix)}
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => setPaymentMethod('cartao')}
                  className={`p-3.5 rounded-2xl border text-left transition-all ${
                    paymentMethod === 'cartao'
                      ? 'border-[#1B1715] bg-white shadow-2xs'
                      : 'border-[#E6DDD0] bg-white'
                  }`}
                >
                  <CreditCard className="w-5 h-5 text-[#9E533E] mb-1.5" />
                  <p className="text-xs sm:text-sm font-bold text-[#1B1715]">
                    Cartão de Crédito
                  </p>
                  <p className="text-xs text-[#6E655F]">
                    Até 6x de {formatBRL(finalTotalCard / 6)} s/ juros
                  </p>
                </button>
              </div>

              {paymentMethod === 'pix' ? (
                <div className="p-4 rounded-2xl bg-white border border-[#E6DDD0] space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-bold text-[#2D6A4F]">
                    <ShieldCheck className="w-4 h-4 shrink-0" />
                    <span>QR Code Dinâmico Padrão Banco Central + Webhook</span>
                  </div>
                  <p className="text-xs text-[#6E655F] leading-relaxed">
                    Ao clicar abaixo, reservamos imediatamente sua numeração no
                    estoque e geramos o <strong>QR Code PIX exclusivo</strong>{' '}
                    do seu pedido com confirmação automática via Webhook.
                  </p>
                </div>
              ) : (
                <div className="p-4 rounded-2xl bg-white border border-[#E6DDD0] space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-[#1B1715]">
                      Dados do Cartão
                    </span>
                    <span className="px-2 py-0.5 rounded bg-[#FAF7F2] border border-[#E6DDD0] text-[10px] font-bold text-[#9E533E]">
                      {detectedBrand}
                    </span>
                  </div>

                  <input
                    type="text"
                    inputMode="numeric"
                    value={cardNumber}
                    onChange={(e) =>
                      setCardNumber(formatCardNumberMask(e.target.value))
                    }
                    placeholder="0000 0000 0000 0000"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6DDD0] text-xs sm:text-sm font-mono outline-none focus:border-[#9E533E]"
                  />

                  <input
                    type="text"
                    value={cardHolder}
                    onChange={(e) => setCardHolder(e.target.value.toUpperCase())}
                    placeholder="NOME IMPRESSO NO CARTÃO"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6DDD0] text-xs sm:text-sm uppercase outline-none focus:border-[#9E533E]"
                  />

                  <div className="grid grid-cols-2 gap-2.5">
                    <input
                      type="text"
                      inputMode="numeric"
                      value={cardExpiry}
                      onChange={(e) =>
                        setCardExpiry(formatCardExpiryMask(e.target.value))
                      }
                      placeholder="Validade (MM/AA)"
                      className="px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6DDD0] text-xs sm:text-sm outline-none focus:border-[#9E533E]"
                    />
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={4}
                      value={cardCvv}
                      onChange={(e) =>
                        setCardCvv(e.target.value.replace(/\D/g, '').slice(0, 4))
                      }
                      placeholder="CVV (3 ou 4 díg.)"
                      className="px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6DDD0] text-xs sm:text-sm outline-none focus:border-[#9E533E]"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold text-[#6E655F] block mb-1">
                      Parcelamento sem juros:
                    </label>
                    <select
                      value={installments}
                      onChange={(e) => setInstallments(Number(e.target.value))}
                      className="w-full px-3 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6DDD0] text-xs sm:text-sm font-semibold text-[#1B1715]"
                    >
                      {[1, 2, 3, 4, 5, 6].map((n) => (
                        <option key={n} value={n}>
                          {n}x de {formatBRL(finalTotalCard / n)} sem juros (
                          {formatBRL(finalTotalCard)})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              )}

              <button
                type="button"
                disabled={isSubmitting}
                onClick={handleConfirmOrder}
                className="w-full py-4 px-6 rounded-full bg-[#1B1715] hover:bg-[#2D6A4F] disabled:opacity-60 text-white text-sm font-semibold transition-colors min-h-[48px]"
              >
                {isSubmitting
                  ? 'Comunicando com Gateway...'
                  : paymentMethod === 'pix'
                  ? `Gerar QR Code PIX • ${formatBRL(finalTotalPix)}`
                  : `Pagar no Cartão • ${installments}x de ${formatBRL(
                      finalTotalCard / installments
                    )}`}
              </button>
            </div>
          )}

          {/* STEP 3: AGUARDANDO PAGAMENTO PIX DINÂMICO (QR CODE + WEBHOOK LIVE) */}
          {step === 'aguardando-pix' && activePayment && (
            <div className="mt-5 space-y-4 text-center">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-amber-100 text-amber-900 text-xs font-semibold">
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                <span>
                  Aguardando confirmação automática • Expira em{' '}
                  <strong>{formatCountdown(secondsRemaining)}</strong>
                </span>
              </div>

              <div className="bg-white p-5 rounded-3xl border border-[#E6DDD0] space-y-3 shadow-2xs">
                {activePayment.pixQrCodeBase64 && (
                  <img
                    src={activePayment.pixQrCodeBase64}
                    alt={`QR Code PIX do Pedido ${orderCode}`}
                    className="w-48 h-48 sm:w-56 sm:h-56 mx-auto rounded-2xl border border-[#E6DDD0] p-2 bg-white"
                  />
                )}

                <div>
                  <p className="text-xs text-[#6E655F]">Valor exato com 5% OFF</p>
                  <p className="text-2xl font-bold text-[#2D6A4F]">
                    {formatBRL(activePayment.amount)}
                  </p>
                </div>

                {activePayment.pixCopyPaste && (
                  <div className="space-y-2 pt-1">
                    <div className="px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E6DDD0] text-[10px] font-mono text-[#6E655F] break-all line-clamp-2 text-left">
                      {activePayment.pixCopyPaste}
                    </div>

                    <button
                      type="button"
                      onClick={handleCopyPixCode}
                      className="w-full py-3 px-4 rounded-xl bg-[#1B1715] hover:bg-[#2D6A4F] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors min-h-[44px]"
                    >
                      {copiedPix ? (
                        <>
                          <Check className="w-4 h-4 text-emerald-300" />
                          <span>Código PIX Copiado!</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" />
                          <span>Copiar Código PIX Copia e Cola</span>
                        </>
                      )}
                    </button>
                  </div>
                )}
              </div>

              {/* Sandbox Webhook Simulator so Merchant/Customer can test instant auto-approval */}
              {activePayment.isSandbox && (
                <div className="p-3.5 rounded-2xl bg-[#EAF4EE] border border-[#2D6A4F]/30 text-left flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <p className="text-xs font-bold text-[#2D6A4F] flex items-center gap-1">
                      <Zap className="w-3.5 h-3.5" />
                      <span>Modo Homologação / Teste Instantâneo</span>
                    </p>
                    <p className="text-[11px] text-[#1B1715]/80">
                      Dispare um Webhook HMAC assinado para aprovar este PIX em
                      tempo real no banco Neon.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={isSimulatingWebhook}
                    onClick={() => void handleSimulatePixWebhook()}
                    className="px-4 py-2.5 rounded-xl bg-[#2D6A4F] hover:bg-[#23533D] text-white text-xs font-semibold shrink-0 transition-colors"
                  >
                    {isSimulatingWebhook
                      ? 'Validando Webhook...'
                      : 'Simular Pagamento no Banco'}
                  </button>
                </div>
              )}

              <div className="flex items-center justify-center gap-4 text-xs text-[#6E655F] pt-1">
                <Clock className="w-3.5 h-3.5" />
                <span>
                  Sua peça já está reservada. Assim que o banco compensar, esta
                  tela aprova sozinha!
                </span>
              </div>
            </div>
          )}

          {/* STEP 4: PEDIDO & PAGAMENTO CONFIRMADOS */}
          {step === 'confirmado' && (
            <div className="py-6 text-center space-y-4">
              <div className="w-16 h-16 rounded-full bg-[#EAF4EE] text-[#2D6A4F] flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-9 h-9" />
              </div>
              <div>
                <span className="text-xs font-semibold uppercase tracking-widest text-[#2D6A4F]">
                  Pedido #{orderCode} • Pagamento Aprovado
                </span>
                <h3 className="font-editorial text-3xl text-[#1B1715] mt-1">
                  Obrigada, {customerName || 'Cliente Especial'}!
                </h3>
                <p className="text-xs sm:text-sm text-[#6E655F] max-w-md mx-auto mt-2 leading-relaxed">
                  {activePayment?.method === 'cartao'
                    ? `Transação autorizada no cartão ${
                        activePayment.cardBrand || ''
                      } final ${activePayment.cardLast4 || '****'} em ${
                        activePayment.installments
                      }x sem juros (${
                        activePayment.authorizationCode || 'NSU confirmado'
                      }).`
                    : 'Seu PIX foi compensado via Webhook e seu pedido já entrou para preparação e embalagem no Atelier VC Closet!'}
                </p>
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-center gap-2.5 pt-2 flex-wrap">
                <Link
                  to={`/meus-pedidos?pedido=${orderCode}`}
                  onClick={handleClose}
                  className="w-full sm:w-auto px-6 py-3.5 rounded-full bg-[#1B1715] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 hover:bg-[#9E533E] transition-colors"
                >
                  <Truck className="w-4 h-4 text-[#E8D2B5]" />
                  <span>Rastrear Meu Pedido</span>
                </Link>
                <button
                  type="button"
                  onClick={handleClose}
                  className="w-full sm:w-auto px-6 py-3.5 rounded-full bg-white border border-[#E6DDD0] text-[#1B1715] text-xs sm:text-sm font-semibold hover:bg-[#F3EDE4] transition-colors"
                >
                  Continuar na Loja
                </button>
                <Link
                  to="/admin"
                  onClick={handleClose}
                  className="w-full sm:w-auto px-5 py-3.5 rounded-full bg-[#F3EDE4] border border-[#C5A47E] text-[#1B1715] text-xs font-semibold inline-flex items-center justify-center gap-1.5 hover:bg-[#E6DDD0] transition-colors"
                >
                  <LayoutDashboard className="w-3.5 h-3.5 text-[#9E533E]" />
                  <span>Painel Admin</span>
                </Link>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
