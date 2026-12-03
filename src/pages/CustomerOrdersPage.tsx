import React, { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRightLeft,
  Check,
  Clock,
  Copy,
  CreditCard,
  FileText,
  HelpCircle,
  Mail,
  MapPin,
  Package,
  PackageCheck,
  Phone,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Truck,
  UserCheck,
  X,
} from 'lucide-react';
import { CartDrawer } from '../components/CartDrawer';
import { CheckoutModal } from '../components/CheckoutModal';
import { ToastAndFloatingActions } from '../components/ToastNotification';
import { useShop } from '../context/ShopContext';
import {
  ALL_SIZES,
  OrderDTO,
  OrderItemDTO,
  OrderStatus,
  SizeCode,
} from '../types/shop';
import {
  CUSTOMER_LOOKUP_STORAGE_KEY,
  formatBRL,
  formatCpfMask,
  formatPhoneMask,
} from '../utils/formatters';

type LookupMode = 'auto' | 'email' | 'cpf' | 'whatsapp' | 'pedido';

const STATUS_BADGE_MAP: Record<
  OrderStatus,
  { label: string; bg: string; dot: string }
> = {
  pendente: {
    label: 'Aguardando Pagamento',
    bg: 'bg-amber-100 text-amber-900 border-amber-200',
    dot: 'bg-amber-500',
  },
  pago: {
    label: 'Pagamento Aprovado',
    bg: 'bg-emerald-100 text-emerald-900 border-emerald-200',
    dot: 'bg-emerald-600',
  },
  separacao: {
    label: 'Em Curadoria no Atelier',
    bg: 'bg-blue-100 text-blue-900 border-blue-200',
    dot: 'bg-blue-600',
  },
  enviado: {
    label: 'Em Trânsito',
    bg: 'bg-[#F3EDE4] text-[#9E533E] border-[#C5A47E]',
    dot: 'bg-[#9E533E]',
  },
  entregue: {
    label: 'Pedido Entregue',
    bg: 'bg-[#EAF4EE] text-[#2D6A4F] border-[#2D6A4F]/30',
    dot: 'bg-[#2D6A4F]',
  },
  cancelado: {
    label: 'Pedido Cancelado',
    bg: 'bg-red-100 text-red-800 border-red-200',
    dot: 'bg-red-600',
  },
};

export const CustomerOrdersPage: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();
  const {
    products,
    cartCount,
    setIsCartOpen,
    addToCart,
    showToast,
  } = useShop();

  const [mode, setMode] = useState<LookupMode>('auto');
  const [queryInput, setQueryInput] = useState<string>(() => {
    return (
      searchParams.get('pedido') ||
      searchParams.get('q') ||
      localStorage.getItem(CUSTOMER_LOOKUP_STORAGE_KEY) ||
      ''
    );
  });
  const [rememberDevice, setRememberDevice] = useState<boolean>(true);
  const [loading, setLoading] = useState<boolean>(false);
  const [hasSearched, setHasSearched] = useState<boolean>(false);
  const [matchedBy, setMatchedBy] = useState<string | null>(null);
  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Self-Service Exchange Modal State
  const [exchangeModalOrder, setExchangeModalOrder] =
    useState<OrderDTO | null>(null);
  const [selectedExchangeItemIdx, setSelectedExchangeItemIdx] = useState(0);
  const [requestType, setRequestType] = useState<
    'troca_tamanho' | 'devolucao'
  >('troca_tamanho');
  const [desiredSize, setDesiredSize] = useState<SizeCode>('M');
  const [exchangeReason, setExchangeReason] = useState(
    'Gostaria de trocar por outro tamanho para melhor caimento.'
  );
  const [submittingExchange, setSubmittingExchange] = useState(false);

  // Printable Receipt Modal State
  const [receiptOrder, setReceiptOrder] = useState<OrderDTO | null>(null);

  const performLookup = useCallback(
    async (rawVal: string, silent = false) => {
      const clean = rawVal.trim();
      if (clean.length < 4) {
        if (!silent) {
          showToast(
            'Informe um dado válido',
            'Digite seu E-mail, CPF, WhatsApp ou código do pedido.'
          );
        }
        return;
      }

      setLoading(true);
      try {
        const res = await fetch('/api/customer/orders/lookup', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ query: clean }),
        });
        const data = await res.json();
        setHasSearched(true);

        if (res.ok) {
          setOrders(data.orders || []);
          setMatchedBy(data.matchedBy || null);
          if (rememberDevice && (data.orders || []).length > 0) {
            localStorage.setItem(CUSTOMER_LOOKUP_STORAGE_KEY, clean);
          }
        } else if (!silent) {
          showToast('Atenção', data.error || 'Erro ao consultar pedidos.');
        }
      } catch {
        if (!silent) {
          showToast('Falha de conexão', 'Tente novamente em instantes.');
        }
      } finally {
        setLoading(false);
      }
    },
    [rememberDevice, showToast]
  );

  useEffect(() => {
    const initialQuery =
      searchParams.get('pedido') ||
      searchParams.get('q') ||
      localStorage.getItem(CUSTOMER_LOOKUP_STORAGE_KEY);
    if (initialQuery && initialQuery.trim().length >= 4) {
      setQueryInput(initialQuery);
      void performLookup(initialQuery, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleInputChange = (val: string) => {
    if (mode === 'cpf') {
      setQueryInput(formatCpfMask(val));
    } else if (mode === 'whatsapp') {
      setQueryInput(formatPhoneMask(val));
    } else {
      setQueryInput(val);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (queryInput.trim()) {
      setSearchParams({ q: queryInput.trim() });
    }
    void performLookup(queryInput);
  };

  const handleQuickDemo = (demoQuery: string, demoMode: LookupMode) => {
    setMode(demoMode);
    setQueryInput(demoQuery);
    setSearchParams({ q: demoQuery });
    void performLookup(demoQuery);
  };

  const handleCopy = (text: string, label: string) => {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(text);
    showToast(label, text);
    setTimeout(() => setCopiedKey(null), 2400);
  };

  const handleReorder = (order: OrderDTO) => {
    let added = 0;
    for (const item of order.items) {
      const catalogProd = products.find((p) => p.id === item.productId);
      if (catalogProd) {
        const matchedColor =
          catalogProd.colors.find((c) => c.name === item.colorName) ||
          catalogProd.colors[0];
        addToCart(catalogProd, item.size, matchedColor, item.quantity, false);
        added += 1;
      }
    }

    if (added > 0) {
      setIsCartOpen(true);
      showToast(
        'Peças adicionadas à sacola!',
        'Revise os tamanhos antes de finalizar.'
      );
    } else {
      navigate('/');
      showToast('Redirecionando ao catálogo', 'Explore as peças disponíveis.');
    }
  };

  const openExchangeModal = (order: OrderDTO) => {
    setExchangeModalOrder(order);
    setSelectedExchangeItemIdx(0);
    const firstItem: OrderItemDTO | undefined = order.items[0];
    const nextSuggested =
      ALL_SIZES.find((s) => s !== firstItem?.size) || 'M';
    setDesiredSize(nextSuggested);
    setRequestType('troca_tamanho');
    setExchangeReason(
      'Gostaria de trocar por outro tamanho para melhor caimento.'
    );
  };

  const handleSubmitExchange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!exchangeModalOrder) return;
    const item =
      exchangeModalOrder.items[selectedExchangeItemIdx] ||
      exchangeModalOrder.items[0];
    if (!item) return;

    setSubmittingExchange(true);
    try {
      const res = await fetch(
        `/api/customer/orders/${exchangeModalOrder.id}/exchange`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            productName: item.productName,
            currentSize: item.size,
            desiredSize: requestType === 'troca_tamanho' ? desiredSize : null,
            requestType,
            reason: exchangeReason,
          }),
        }
      );

      const data = await res.json();
      if (!res.ok) {
        showToast('Não foi possível solicitar', data.error || 'Tente novamente.');
        return;
      }

      showToast(
        `Protocolo ${data.exchange.id} gerado!`,
        `Código de postagem gratuita: ${data.exchange.reversePostageCode}`
      );
      setExchangeModalOrder(null);
      await performLookup(queryInput || exchangeModalOrder.id, true);
    } catch {
      showToast('Erro de conexão', 'Tente novamente em instantes.');
    } finally {
      setSubmittingExchange(false);
    }
  };

  const placeholderByMode: Record<LookupMode, string> = {
    auto: 'Digite seu E-mail, CPF, WhatsApp ou Nº do Pedido (#VC-8421)',
    email: 'Ex: mariana.alves@email.com',
    cpf: '000.000.000-00',
    whatsapp: '(77) 99912-3456',
    pedido: 'Ex: VC-8421 ou código BR849201735BR',
  };

  const primaryCustomerName = orders[0]?.customerName;

  return (
    <div className="min-h-screen flex flex-col bg-[#FAF7F2] text-[#1B1715]">
      {/* Top Announcement Strip */}
      <div className="bg-[#1B1715] text-[#FAF7F2] text-[11px] sm:text-xs px-4 py-2">
        <div className="max-w-6xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 truncate">
            <ShieldCheck className="w-3.5 h-3.5 text-[#C5A47E] shrink-0" />
            <span className="truncate">
              Central de Autoatendimento VC Closet • Rastreamento em tempo real &
              1ª Troca Grátis
            </span>
          </div>
          <Link
            to="/admin"
            className="text-[11px] text-[#E8D2B5] hover:underline shrink-0 font-medium"
          >
            Painel Lojista →
          </Link>
        </div>
      </div>

      {/* Responsive Sticky Header */}
      <header className="sticky top-0 z-30 bg-[#FAF7F2]/95 backdrop-blur-md border-b border-[#E6DDD0]">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 sm:h-20 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 sm:gap-5">
            <Link
              to="/"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-[#F3EDE4] hover:bg-[#E6DDD0] text-xs font-semibold text-[#1B1715] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span className="hidden xs:inline">Voltar à Loja</span>
            </Link>

            <Link to="/" className="flex flex-col">
              <span className="font-editorial text-xl sm:text-2xl font-semibold tracking-[0.18em] text-[#1B1715] leading-none">
                VC CLOSET
              </span>
              <span className="text-[9px] sm:text-[10px] uppercase tracking-[0.24em] text-[#9E533E] mt-0.5 font-semibold">
                Área da Cliente
              </span>
            </Link>
          </div>

          <div className="flex items-center gap-2">
            {orders.length > 0 && (
              <button
                type="button"
                onClick={() => void performLookup(queryInput)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white border border-[#E6DDD0] hover:bg-[#F3EDE4] text-xs font-semibold text-[#1B1715]"
                title="Atualizar status em tempo real"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`}
                />
                <span className="hidden sm:inline">Atualizar Status</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setIsCartOpen(true)}
              className="inline-flex items-center gap-2 px-3.5 h-10 rounded-full bg-[#1B1715] hover:bg-[#322B27] text-[#FAF7F2] text-xs font-semibold"
            >
              <ShoppingBag className="w-4 h-4" />
              <span className="hidden sm:inline">Sacola</span>
              {cartCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full bg-[#C5A47E] text-[#1B1715] text-[10px] font-bold">
                  {cartCount}
                </span>
              )}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 space-y-6 sm:space-y-8">
        {/* Hero & Omnichannel Lookup Card */}
        <section className="bg-white rounded-3xl p-5 sm:p-8 border border-[#E6DDD0] shadow-xs">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.22em] text-[#9E533E] font-semibold mb-1.5">
              <Truck className="w-3.5 h-3.5" />
              Meus Pedidos & Rastreamento
            </span>
            <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#1B1715] leading-tight">
              Acompanhe sua entrega sem precisar esperar no suporte
            </h1>
            <p className="text-xs sm:text-sm text-[#6E655F] mt-2 leading-relaxed">
              Consulte o status atualizado da sua compra, código de rastreio dos
              Correios/Transportadora, histórico de peças ou solicite sua{' '}
              <strong className="text-[#1B1715]">1ª Troca Grátis</strong> em
              segundos.
            </p>
          </div>

          {/* Lookup Filter Mode Pills */}
          <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto no-scrollbar mt-5 pb-1">
            {(
              [
                { id: 'auto', label: 'Busca Inteligente', icon: Sparkles },
                { id: 'email', label: 'E-mail', icon: Mail },
                { id: 'cpf', label: 'CPF', icon: UserCheck },
                { id: 'whatsapp', label: 'WhatsApp', icon: Phone },
                { id: 'pedido', label: 'Nº Pedido / Rastreio', icon: Package },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = mode === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    setMode(tab.id);
                    setQueryInput('');
                  }}
                  className={`shrink-0 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold transition-all ${
                    active
                      ? 'bg-[#1B1715] text-white'
                      : 'bg-[#FAF7F2] text-[#6E655F] hover:text-[#1B1715] border border-[#E6DDD0]'
                  }`}
                >
                  <Icon className="w-3.5 h-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {/* Search Form */}
          <form
            onSubmit={handleSubmit}
            className="mt-3.5 flex flex-col sm:flex-row gap-2.5"
          >
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-[#6E655F] absolute left-4 top-1/2 -translate-y-1/2" />
              <input
                type={mode === 'email' ? 'email' : 'text'}
                inputMode={
                  mode === 'cpf' || mode === 'whatsapp' ? 'numeric' : 'text'
                }
                value={queryInput}
                onChange={(e) => handleInputChange(e.target.value)}
                placeholder={placeholderByMode[mode]}
                className="w-full pl-11 pr-10 py-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E6DDD0] focus:border-[#9E533E] focus:bg-white text-sm text-[#1B1715] outline-none min-h-[48px]"
              />
              {queryInput && (
                <button
                  type="button"
                  onClick={() => {
                    setQueryInput('');
                    setOrders([]);
                    setHasSearched(false);
                    localStorage.removeItem(CUSTOMER_LOOKUP_STORAGE_KEY);
                    setSearchParams({});
                  }}
                  aria-label="Limpar busca"
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full hover:bg-[#E6DDD0]/60 flex items-center justify-center text-[#6E655F]"
                >
                  <X className="w-4 h-4" />
                </button>
              )}
            </div>

            <button
              type="submit"
              disabled={loading}
              className="px-7 py-3.5 rounded-2xl bg-[#1B1715] hover:bg-[#9E533E] disabled:opacity-60 text-white text-sm font-semibold transition-colors shrink-0 min-h-[48px] inline-flex items-center justify-center gap-2"
            >
              {loading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Consultando...</span>
                </>
              ) : (
                <>
                  <span>Consultar Pedidos</span>
                </>
              )}
            </button>
          </form>

          {/* Remember Device + Instant Demo Helper */}
          <div className="mt-4 pt-3.5 border-t border-[#F3EDE4] flex flex-col md:flex-row md:items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-[#6E655F] cursor-pointer">
              <input
                type="checkbox"
                checked={rememberDevice}
                onChange={(e) => setRememberDevice(e.target.checked)}
                className="accent-[#9E533E] w-4 h-4 rounded"
              />
              <span>Lembrar meu acesso neste dispositivo</span>
            </label>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="text-[#6E655F] font-medium">
                Demonstração rápida:
              </span>
              <button
                type="button"
                onClick={() =>
                  handleQuickDemo('mariana.alves@email.com', 'email')
                }
                className="px-2.5 py-1 rounded-full bg-[#FAF7F2] hover:bg-[#F3EDE4] border border-[#E6DDD0] font-semibold text-[#1B1715]"
              >
                mariana.alves@email.com
              </button>
              <button
                type="button"
                onClick={() => handleQuickDemo('123.456.789-00', 'cpf')}
                className="px-2.5 py-1 rounded-full bg-[#FAF7F2] hover:bg-[#F3EDE4] border border-[#E6DDD0] font-semibold text-[#1B1715]"
              >
                CPF 123.456.789-00
              </button>
              <button
                type="button"
                onClick={() => handleQuickDemo('(77) 99912-3456', 'whatsapp')}
                className="px-2.5 py-1 rounded-full bg-[#FAF7F2] hover:bg-[#F3EDE4] border border-[#E6DDD0] font-semibold text-[#1B1715]"
              >
                (77) 99912-3456
              </button>
            </div>
          </div>
        </section>

        {/* Customer Greeting Summary Bar when Orders Found */}
        {orders.length > 0 && (
          <div className="p-4 sm:p-5 rounded-2xl bg-[#1B1715] text-[#FAF7F2] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-[#C5A47E]/20 border border-[#C5A47E]/40 text-[#E8D2B5] flex items-center justify-center font-editorial text-xl font-bold shrink-0">
                {(primaryCustomerName || 'C')[0].toUpperCase()}
              </div>
              <div>
                <p className="text-sm sm:text-base font-semibold">
                  Olá, {primaryCustomerName}!
                </p>
                <p className="text-xs text-[#FAF7F2]/70">
                  Localizamos{' '}
                  <strong className="text-[#E8D2B5]">
                    {orders.length}{' '}
                    {orders.length === 1 ? 'pedido vinculado' : 'pedidos vinculados'}
                  </strong>{' '}
                  {matchedBy === 'cpf'
                    ? 'ao seu CPF'
                    : matchedBy === 'whatsapp'
                    ? 'ao seu WhatsApp'
                    : matchedBy === 'email'
                    ? 'ao seu e-mail'
                    : 'à sua busca'}
                  .
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <span className="px-3 py-1.5 rounded-full bg-white/10 text-[#E8D2B5] font-medium">
                Sincronizado em tempo real com o Atelier
              </span>
            </div>
          </div>
        )}

        {/* Empty State if Searched and Nothing Found */}
        {hasSearched && !loading && orders.length === 0 && (
          <div className="bg-white rounded-3xl p-8 sm:p-12 border border-[#E6DDD0] text-center space-y-3">
            <div className="w-14 h-14 rounded-full bg-[#F3EDE4] text-[#9E533E] flex items-center justify-center mx-auto">
              <HelpCircle className="w-7 h-7" />
            </div>
            <h2 className="font-editorial text-2xl font-semibold text-[#1B1715]">
              Nenhum pedido encontrado para &ldquo;{queryInput}&rdquo;
            </h2>
            <p className="text-xs sm:text-sm text-[#6E655F] max-w-md mx-auto">
              Verifique se digitou o mesmo E-mail, CPF ou WhatsApp usado na
              finalização da compra, ou informe o número do pedido (ex:{' '}
              <strong>VC-8421</strong>).
            </p>
          </div>
        )}

        {/* Orders List & Real-Time Logistic Timelines */}
        <section className="space-y-6">
          {orders.map((order) => {
            const meta = STATUS_BADGE_MAP[order.status];
            const canRequestExchange =
              order.status === 'pago' ||
              order.status === 'separacao' ||
              order.status === 'enviado' ||
              order.status === 'entregue';

            return (
              <article
                key={order.id}
                className="bg-white rounded-3xl border border-[#E6DDD0] overflow-hidden shadow-2xs"
              >
                {/* Order Header */}
                <div className="p-5 sm:p-6 bg-[#FAF7F2]/70 border-b border-[#E6DDD0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2.5">
                      <span className="font-editorial text-2xl font-semibold text-[#1B1715]">
                        Pedido #{order.id}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold border ${meta.bg}`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${meta.dot}`}
                        />
                        {meta.label}
                      </span>
                    </div>
                    <p className="text-xs text-[#6E655F]">
                      Realizado em{' '}
                      {new Date(order.createdAt).toLocaleDateString('pt-BR', {
                        day: '2-digit',
                        month: 'long',
                        year: 'numeric',
                      })}{' '}
                      • {order.shippingMethod}
                    </p>
                  </div>

                  <div className="sm:text-right">
                    <span className="text-[11px] uppercase tracking-wider text-[#6E655F] block">
                      Total do Pedido
                    </span>
                    <span className="text-lg sm:text-xl font-bold text-[#1B1715]">
                      {formatBRL(order.total)}
                    </span>
                    <span className="text-[11px] text-[#6E655F] block">
                      {order.paymentMethod === 'pix'
                        ? 'Pago via PIX (5% OFF)'
                        : 'Cartão de Crédito'}
                    </span>
                  </div>
                </div>

                {/* Tracking Code & Estimated Delivery Banner */}
                <div className="px-5 sm:px-6 py-4 bg-[#F3EDE4]/55 border-b border-[#E6DDD0] flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    <Clock className="w-4 h-4 text-[#9E533E] shrink-0" />
                    <span className="text-xs sm:text-sm text-[#1B1715]">
                      {order.status === 'entregue' ? (
                        <>
                          <strong>Entrega concluída!</strong> Esperamos que você
                          ame cada detalhe.
                        </>
                      ) : order.status === 'cancelado' ? (
                        <span>Pedido cancelado e estornado.</span>
                      ) : (
                        <>
                          Previsão estimada de entrega:{' '}
                          <strong className="text-[#9E533E]">
                            {order.estimatedDelivery}
                          </strong>
                        </>
                      )}
                    </span>
                  </div>

                  {order.trackingCode ? (
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-[#6E655F]">Rastreio:</span>
                      <code className="px-2.5 py-1 rounded-lg bg-white border border-[#E6DDD0] text-xs font-mono font-bold text-[#1B1715]">
                        {order.trackingCode}
                      </code>
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(
                            order.trackingCode!,
                            'Código de rastreio copiado!'
                          )
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[#1B1715] hover:bg-[#9E533E] text-white text-xs font-semibold transition-colors"
                      >
                        {copiedKey === order.trackingCode ? (
                          <>
                            <Check className="w-3.5 h-3.5 text-emerald-300" />
                            <span>Copiado</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copiar</span>
                          </>
                        )}
                      </button>
                    </div>
                  ) : (
                    order.status !== 'cancelado' && (
                      <span className="text-xs text-[#6E655F] italic">
                        Código de rastreio liberado assim que o pacote sair do
                        atelier
                      </span>
                    )
                  )}
                </div>

                {/* Pending Dynamic PIX QR Code & Real-Time Webhook Box */}
                {order.status === 'pendente' && (
                  <div className="mx-5 sm:mx-6 mt-5 p-4 sm:p-5 rounded-2xl bg-amber-50/80 border border-amber-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="flex items-start sm:items-center gap-3.5">
                      {order.payment?.pixQrCodeBase64 ? (
                        <img
                          src={order.payment.pixQrCodeBase64}
                          alt={`QR Code PIX ${order.id}`}
                          className="w-20 h-20 rounded-xl border border-amber-200 bg-white p-1 shrink-0"
                        />
                      ) : (
                        <QrCode className="w-6 h-6 text-amber-800 shrink-0 mt-0.5" />
                      )}
                      <div>
                        <p className="text-xs sm:text-sm font-bold text-amber-950">
                          Aguardando compensação do PIX Dinâmico
                        </p>
                        <p className="text-[11px] text-amber-900/80 mt-0.5">
                          Escaneie o QR Code ao lado ou copie o código EMV Banco
                          Central. Assim que o banco confirmar via Webhook, o
                          status muda automaticamente!
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          handleCopy(
                            order.payment?.pixCopyPaste ||
                              '00020126580014br.gov.bcb.pix0125financeiro@vccloset.com.br',
                            'Código PIX EMV Copia e Cola copiado!'
                          )
                        }
                        className="px-4 py-2.5 rounded-xl bg-amber-900 hover:bg-amber-950 text-white text-xs font-semibold"
                      >
                        Copiar PIX Copia e Cola
                      </button>

                      {order.payment?.isSandbox && (
                        <button
                          type="button"
                          onClick={async () => {
                            const r = await fetch(
                              `/api/payments/${order.payment!.id}/simulate-webhook`,
                              { method: 'POST' }
                            );
                            if (r.ok) {
                              showToast(
                                'Webhook PIX confirmado!',
                                `Pedido #${order.id} aprovado automaticamente.`
                              );
                              await performLookup(queryInput || order.id, true);
                            }
                          }}
                          className="px-3.5 py-2.5 rounded-xl bg-[#2D6A4F] hover:bg-[#23533D] text-white text-xs font-semibold"
                        >
                          Simular Webhook Banco
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {/* 5-Stage Responsive Tracking Timeline */}
                {order.trackingSteps && order.trackingSteps.length > 0 && (
                  <div className="p-5 sm:p-6 border-b border-[#E6DDD0]">
                    <h3 className="text-xs font-bold uppercase tracking-wider text-[#6E655F] mb-4">
                      Linha do Tempo da Entrega
                    </h3>

                    {/* Desktop & Tablet Horizontal Stepper (md+) */}
                    <div className="hidden md:grid md:grid-cols-5 gap-3">
                      {order.trackingSteps.map((step, idx) => {
                        const isDone = step.state === 'completed';
                        const isCurr = step.state === 'current';
                        const isCanc = step.state === 'cancelled';

                        return (
                          <div key={step.key} className="relative flex flex-col">
                            <div className="flex items-center mb-2.5">
                              <div
                                className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-bold shrink-0 z-10 ${
                                  isCanc
                                    ? 'bg-red-600 text-white'
                                    : isDone
                                    ? 'bg-[#2D6A4F] text-white'
                                    : isCurr
                                    ? 'bg-[#9E533E] text-white ring-4 ring-[#9E533E]/20'
                                    : 'bg-[#F3EDE4] text-[#6E655F] border border-[#E6DDD0]'
                                }`}
                              >
                                {isDone ? (
                                  <Check className="w-4 h-4" />
                                ) : (
                                  idx + 1
                                )}
                              </div>
                              {idx < order.trackingSteps!.length - 1 && (
                                <div
                                  className={`h-0.5 flex-1 ml-2 rounded-full ${
                                    isDone ? 'bg-[#2D6A4F]' : 'bg-[#E6DDD0]'
                                  }`}
                                />
                              )}
                            </div>

                            <p
                              className={`text-xs font-bold leading-snug ${
                                isDone || isCurr
                                  ? 'text-[#1B1715]'
                                  : 'text-[#6E655F]'
                              }`}
                            >
                              {step.title}
                            </p>
                            <p className="text-[11px] text-[#6E655F] mt-1 leading-relaxed">
                              {step.description}
                            </p>
                            {step.timestamp && (
                              <span className="text-[10px] font-semibold text-[#9E533E] mt-1.5">
                                {step.timestamp}
                              </span>
                            )}
                          </div>
                        );
                      })}
                    </div>

                    {/* Smartphone Vertical Timeline (< 768px) */}
                    <div className="md:hidden space-y-4">
                      {order.trackingSteps.map((step, idx) => {
                        const isDone = step.state === 'completed';
                        const isCurr = step.state === 'current';
                        const isCanc = step.state === 'cancelled';
                        const isLast = idx === order.trackingSteps!.length - 1;

                        return (
                          <div key={step.key} className="relative flex gap-3.5">
                            <div className="flex flex-col items-center">
                              <div
                                className={`w-7 h-7 rounded-full flex items-center justify-center text-[11px] font-bold shrink-0 ${
                                  isCanc
                                    ? 'bg-red-600 text-white'
                                    : isDone
                                    ? 'bg-[#2D6A4F] text-white'
                                    : isCurr
                                    ? 'bg-[#9E533E] text-white ring-4 ring-[#9E533E]/20'
                                    : 'bg-[#F3EDE4] text-[#6E655F] border border-[#E6DDD0]'
                                }`}
                              >
                                {isDone ? (
                                  <Check className="w-3.5 h-3.5" />
                                ) : (
                                  idx + 1
                                )}
                              </div>
                              {!isLast && (
                                <div
                                  className={`w-0.5 flex-1 my-1 ${
                                    isDone ? 'bg-[#2D6A4F]' : 'bg-[#E6DDD0]'
                                  }`}
                                />
                              )}
                            </div>

                            <div className="pb-1 flex-1 min-w-0">
                              <div className="flex items-center justify-between gap-2">
                                <p
                                  className={`text-xs font-bold ${
                                    isDone || isCurr
                                      ? 'text-[#1B1715]'
                                      : 'text-[#6E655F]'
                                  }`}
                                >
                                  {step.title}
                                </p>
                                {step.timestamp && (
                                  <span className="text-[10px] font-semibold text-[#9E533E] shrink-0">
                                    {step.timestamp}
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] text-[#6E655F] mt-0.5 leading-relaxed">
                                {step.description}
                              </p>
                              {step.location && (
                                <p className="text-[10px] text-[#6E655F]/80 mt-0.5 flex items-center gap-1 truncate">
                                  <MapPin className="w-3 h-3 shrink-0" />
                                  <span className="truncate">{step.location}</span>
                                </p>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Purchased Pieces & Delivery Details */}
                <div className="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
                  <div className="lg:col-span-7 space-y-3">
                    <h4 className="text-xs font-bold uppercase tracking-wider text-[#6E655F]">
                      Peças do Pedido ({order.items.length})
                    </h4>
                    <div className="space-y-2.5">
                      {order.items.map((item, i) => (
                        <div
                          key={`${order.id}-${i}`}
                          className="p-3 rounded-2xl bg-[#FAF7F2] border border-[#E6DDD0] flex items-center gap-3.5"
                        >
                          <img
                            src={item.productImage}
                            alt={item.productName}
                            className="w-14 h-18 sm:w-16 sm:h-20 rounded-xl object-cover object-top shrink-0"
                          />
                          <div className="flex-1 min-w-0">
                            <p className="text-xs sm:text-sm font-semibold text-[#1B1715] truncate">
                              {item.productName}
                            </p>
                            <p className="text-[11px] text-[#6E655F] mt-0.5">
                              Tamanho: <strong className="text-[#1B1715]">{item.size}</strong>{' '}
                              • Cor: {item.colorName} • Qtd: {item.quantity}
                            </p>
                            <p className="text-xs font-bold text-[#9E533E] mt-1">
                              {formatBRL(item.unitPrice * item.quantity)}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Delivery Address & Financial Breakdown */}
                  <div className="lg:col-span-5 flex flex-col justify-between gap-4 p-4 rounded-2xl bg-[#FAF7F2] border border-[#E6DDD0]">
                    <div className="space-y-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#6E655F] flex items-center gap-1.5">
                        <MapPin className="w-3.5 h-3.5 text-[#9E533E]" />
                        Endereço de Entrega
                      </span>
                      <p className="text-xs font-semibold text-[#1B1715] leading-relaxed">
                        {order.customerAddress}
                      </p>
                      <p className="text-[11px] text-[#6E655F]">
                        CEP: {order.customerCep}
                        {order.customerCpf ? ` • CPF: ${order.customerCpf}` : ''}
                      </p>
                      {order.notes && (
                        <p className="text-[11px] italic text-[#9E533E] bg-white px-2.5 py-1.5 rounded-lg border border-[#E6DDD0]">
                          &ldquo;{order.notes}&rdquo;
                        </p>
                      )}
                    </div>

                    <div className="pt-3 border-t border-[#E6DDD0] space-y-1 text-xs">
                      <div className="flex justify-between text-[#6E655F]">
                        <span>Subtotal das peças</span>
                        <span>{formatBRL(order.subtotal)}</span>
                      </div>
                      {order.discountAmount > 0 && (
                        <div className="flex justify-between text-[#2D6A4F] font-medium">
                          <span>
                            Cupom {order.couponCode ? `(${order.couponCode})` : ''}
                          </span>
                          <span>-{formatBRL(order.discountAmount)}</span>
                        </div>
                      )}
                      <div className="flex justify-between text-[#6E655F]">
                        <span>Frete</span>
                        <span>
                          {order.shippingCost === 0
                            ? 'Grátis'
                            : formatBRL(order.shippingCost)}
                        </span>
                      </div>
                      <div className="flex justify-between font-bold text-sm text-[#1B1715] pt-1">
                        <span>Total Pago</span>
                        <span>{formatBRL(order.total)}</span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Active Exchange Requests Registered for this Order */}
                {order.exchangeRequests && order.exchangeRequests.length > 0 && (
                  <div className="mx-5 sm:mx-6 mb-5 p-4 rounded-2xl bg-[#EAF4EE]/70 border border-[#2D6A4F]/30 space-y-2">
                    <p className="text-xs font-bold text-[#2D6A4F] flex items-center gap-1.5">
                      <PackageCheck className="w-4 h-4" />
                      <span>Solicitação de Autoatendimento Registrada</span>
                    </p>
                    {order.exchangeRequests.map((ex) => (
                      <div
                        key={ex.id}
                        className="p-3 rounded-xl bg-white border border-[#2D6A4F]/20 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <p className="font-bold text-[#1B1715]">
                            Protocolo #{ex.id} •{' '}
                            {ex.requestType === 'troca_tamanho'
                              ? `Troca de Tamanho (${ex.currentSize} → ${ex.desiredSize})`
                              : 'Devolução / Estorno'}
                          </p>
                          <p className="text-[11px] text-[#6E655F]">
                            {ex.productName} — Status:{' '}
                            <strong className="uppercase text-[#2D6A4F]">
                              {ex.status}
                            </strong>
                          </p>
                        </div>
                        <div className="flex items-center gap-2">
                          <code className="px-2.5 py-1 rounded-lg bg-[#FAF7F2] border border-[#E6DDD0] font-mono font-bold text-[11px]">
                            {ex.reversePostageCode}
                          </code>
                          <button
                            type="button"
                            onClick={() =>
                              handleCopy(
                                ex.reversePostageCode,
                                'Código de postagem reversa copiado!'
                              )
                            }
                            className="text-[11px] font-semibold text-[#9E533E] underline"
                          >
                            Copiar
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Self-Service Footer Actions */}
                <div className="px-5 sm:px-6 py-4 bg-[#FAF7F2] border-t border-[#E6DDD0] flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleReorder(order)}
                      className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-[#1B1715] hover:bg-[#9E533E] text-white text-xs font-semibold transition-colors"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Comprar Novamente</span>
                    </button>

                    {canRequestExchange && (
                      <button
                        type="button"
                        onClick={() => openExchangeModal(order)}
                        className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full bg-white hover:bg-[#F3EDE4] border border-[#E6DDD0] text-xs font-semibold text-[#1B1715] transition-colors"
                      >
                        <ArrowRightLeft className="w-3.5 h-3.5 text-[#9E533E]" />
                        <span>Solicitar 1ª Troca Grátis</span>
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setReceiptOrder(order)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold text-[#6E655F] hover:text-[#1B1715]"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>2ª Via do Comprovante</span>
                  </button>
                </div>
              </article>
            );
          })}
        </section>

        {/* Self-Service FAQ Strip */}
        <section className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2 pb-10">
          <div className="p-5 rounded-2xl bg-white border border-[#E6DDD0]">
            <Truck className="w-5 h-5 text-[#9E533E] mb-2" />
            <h3 className="text-sm font-bold text-[#1B1715]">
              Prazo & Seguro de Entrega
            </h3>
            <p className="text-xs text-[#6E655F] mt-1 leading-relaxed">
              Todos os envios possuem seguro total e embalagem exclusiva. O
              código de rastreio atualiza automaticamente nesta página.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-white border border-[#E6DDD0]">
            <ArrowRightLeft className="w-5 h-5 text-[#2D6A4F] mb-2" />
            <h3 className="text-sm font-bold text-[#1B1715]">
              1ª Troca Grátis em até 30 Dias
            </h3>
            <p className="text-xs text-[#6E655F] mt-1 leading-relaxed">
              Não serviu como imaginava? Gere seu código de postagem reversa dos
              Correios direto no botão &ldquo;Solicitar 1ª Troca Grátis&rdquo;.
            </p>
          </div>

          <div className="p-5 rounded-2xl bg-white border border-[#E6DDD0]">
            <CreditCard className="w-5 h-5 text-[#C5A47E] mb-2" />
            <h3 className="text-sm font-bold text-[#1B1715]">
              Privacidade & Segurança
            </h3>
            <p className="text-xs text-[#6E655F] mt-1 leading-relaxed">
              Seus dados pessoais são protegidos e mascarados de acordo com a
              LGPD em todas as consultas públicas.
            </p>
          </div>
        </section>
      </main>

      {/* Self-Service Exchange / Return Modal */}
      {exchangeModalOrder && (
        <div
          className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-xs"
            onClick={() => setExchangeModalOrder(null)}
          />
          <div className="relative z-10 w-full sm:max-w-lg bg-[#FAF7F2] rounded-t-3xl sm:rounded-3xl shadow-2xl p-5 sm:p-7 space-y-4 animate-slide-up max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-[#E6DDD0]">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-widest text-[#9E533E]">
                  Autoatendimento • Pedido #{exchangeModalOrder.id}
                </span>
                <h3 className="font-editorial text-2xl font-semibold text-[#1B1715]">
                  Solicitar 1ª Troca Grátis
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setExchangeModalOrder(null)}
                className="w-9 h-9 rounded-full bg-[#F3EDE4] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSubmitExchange} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-[#1B1715] block mb-1.5">
                  1. Qual peça deseja trocar ou devolver?
                </label>
                <select
                  value={selectedExchangeItemIdx}
                  onChange={(e) =>
                    setSelectedExchangeItemIdx(Number(e.target.value))
                  }
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E6DDD0] text-xs sm:text-sm"
                >
                  {exchangeModalOrder.items.map((it, idx) => (
                    <option key={idx} value={idx}>
                      {it.productName} (Tam atual: {it.size})
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setRequestType('troca_tamanho')}
                  className={`p-3 rounded-xl border text-left text-xs font-semibold ${
                    requestType === 'troca_tamanho'
                      ? 'border-[#9E533E] bg-white text-[#1B1715]'
                      : 'border-[#E6DDD0] bg-[#FAF7F2] text-[#6E655F]'
                  }`}
                >
                  Trocar Tamanho
                  <span className="block text-[10px] font-normal text-[#2D6A4F] mt-0.5">
                    Frete reverso grátis
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setRequestType('devolucao')}
                  className={`p-3 rounded-xl border text-left text-xs font-semibold ${
                    requestType === 'devolucao'
                      ? 'border-[#9E533E] bg-white text-[#1B1715]'
                      : 'border-[#E6DDD0] bg-[#FAF7F2] text-[#6E655F]'
                  }`}
                >
                  Devolução & Estorno
                  <span className="block text-[10px] font-normal text-[#6E655F] mt-0.5">
                    Prazo legal 7 dias
                  </span>
                </button>
              </div>

              {requestType === 'troca_tamanho' && (
                <div>
                  <label className="text-xs font-semibold text-[#1B1715] block mb-1.5">
                    Novo tamanho desejado:
                  </label>
                  <div className="grid grid-cols-5 gap-2">
                    {ALL_SIZES.map((sz) => (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => setDesiredSize(sz)}
                        className={`py-2.5 rounded-xl text-xs font-bold border ${
                          desiredSize === sz
                            ? 'bg-[#1B1715] text-white border-[#1B1715]'
                            : 'bg-white text-[#1B1715] border-[#E6DDD0]'
                        }`}
                      >
                        {sz}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div>
                <label className="text-xs font-semibold text-[#1B1715] block mb-1">
                  Observação rápida
                </label>
                <textarea
                  rows={2}
                  required
                  value={exchangeReason}
                  onChange={(e) => setExchangeReason(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white border border-[#E6DDD0] text-xs outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={submittingExchange}
                className="w-full py-3.5 rounded-full bg-[#1B1715] hover:bg-[#2D6A4F] text-white text-xs sm:text-sm font-semibold transition-colors min-h-[46px]"
              >
                {submittingExchange
                  ? 'Gerando código de postagem...'
                  : 'Confirmar & Gerar Código de Postagem Grátis'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Printable Receipt Modal */}
      {receiptOrder && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
          role="dialog"
          aria-modal="true"
        >
          <div
            className="fixed inset-0 bg-black/55 backdrop-blur-xs"
            onClick={() => setReceiptOrder(null)}
          />
          <div className="relative z-10 w-full max-w-md bg-white rounded-3xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E6DDD0] pb-3">
              <div>
                <span className="font-editorial text-xl font-bold tracking-widest block">
                  VC CLOSET
                </span>
                <span className="text-[11px] text-[#6E655F]">
                  Comprovante Oficial do Pedido #{receiptOrder.id}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setReceiptOrder(null)}
                className="w-8 h-8 rounded-full bg-[#FAF7F2] flex items-center justify-center"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-2 text-xs">
              <p>
                <strong>Cliente:</strong> {receiptOrder.customerName}
              </p>
              <p>
                <strong>Data:</strong>{' '}
                {new Date(receiptOrder.createdAt).toLocaleString('pt-BR')}
              </p>
              <p>
                <strong>Endereço:</strong> {receiptOrder.customerAddress} (
                {receiptOrder.customerCep})
              </p>
              <p>
                <strong>Status atual:</strong>{' '}
                {STATUS_BADGE_MAP[receiptOrder.status].label}
              </p>
            </div>

            <div className="border-t border-b border-[#E6DDD0] py-3 space-y-1.5 text-xs">
              {receiptOrder.items.map((it, idx) => (
                <div key={idx} className="flex justify-between">
                  <span>
                    {it.quantity}x {it.productName} ({it.size})
                  </span>
                  <span className="font-semibold">
                    {formatBRL(it.unitPrice * it.quantity)}
                  </span>
                </div>
              ))}
            </div>

            <div className="flex items-center justify-between text-sm font-bold">
              <span>Total Pago</span>
              <span>{formatBRL(receiptOrder.total)}</span>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 py-2.5 rounded-full bg-[#1B1715] text-white text-xs font-semibold"
              >
                Imprimir / Salvar PDF
              </button>
              <button
                type="button"
                onClick={() => setReceiptOrder(null)}
                className="px-4 py-2.5 rounded-full border border-[#E6DDD0] text-xs font-semibold"
              >
                Fechar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Keep Cart & Checkout Drawers mounted so "Comprar Novamente" works right from Customer Portal */}
      <CartDrawer />
      <CheckoutModal />
      <ToastAndFloatingActions />
    </div>
  );
};
