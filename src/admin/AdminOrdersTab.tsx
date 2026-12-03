import React, { useMemo, useState } from 'react';
import {
  MapPin,
  MessageCircle,
  PackageCheck,
  Search,
  Truck,
} from 'lucide-react';
import { OrderDTO, OrderStatus } from '../types/shop';
import { formatBRL } from '../utils/formatters';

interface AdminOrdersTabProps {
  orders: OrderDTO[];
  onUpdateOrder: (
    orderId: string,
    payload: { status: OrderStatus; trackingCode: string | null }
  ) => Promise<void>;
  onUpdateExchangeStatus?: (
    exchangeId: string,
    status: 'solicitado' | 'aprovado' | 'concluido'
  ) => Promise<void>;
}

const ORDER_STATUS_OPTIONS: {
  value: OrderStatus;
  label: string;
  badge: string;
}[] = [
  { value: 'pendente', label: 'Pendente', badge: 'bg-amber-100 text-amber-900' },
  { value: 'pago', label: 'Pago', badge: 'bg-emerald-100 text-emerald-900' },
  {
    value: 'separacao',
    label: 'Em Separação',
    badge: 'bg-blue-100 text-blue-900',
  },
  { value: 'enviado', label: 'Enviado', badge: 'bg-indigo-100 text-indigo-900' },
  {
    value: 'entregue',
    label: 'Entregue',
    badge: 'bg-[#EAF4EE] text-[#2D6A4F]',
  },
  {
    value: 'cancelado',
    label: 'Cancelado (Estorna Estoque)',
    badge: 'bg-red-100 text-red-800',
  },
];

export const AdminOrdersTab: React.FC<AdminOrdersTabProps> = ({
  orders,
  onUpdateOrder,
  onUpdateExchangeStatus,
}) => {
  const [statusFilter, setStatusFilter] = useState<'todos' | OrderStatus>('todos');
  const [query, setQuery] = useState('');
  const [trackingInputs, setTrackingInputs] = useState<Record<string, string>>(
    {}
  );
  const [statusInputs, setStatusInputs] = useState<Record<string, OrderStatus>>(
    {}
  );
  const [savingId, setSavingId] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return orders.filter((o) => {
      if (statusFilter !== 'todos' && o.status !== statusFilter) return false;
      if (q) {
        return `${o.id} ${o.customerName} ${o.customerAddress} ${o.customerPhone}`
          .toLowerCase()
          .includes(q);
      }
      return true;
    });
  }, [orders, statusFilter, query]);

  const handleSave = async (order: OrderDTO) => {
    const nextStatus = statusInputs[order.id] ?? order.status;
    const nextTracking =
      trackingInputs[order.id] !== undefined
        ? trackingInputs[order.id]
        : order.trackingCode || '';

    setSavingId(order.id);
    try {
      await onUpdateOrder(order.id, {
        status: nextStatus,
        trackingCode: nextTracking.trim() || null,
      });
    } finally {
      setSavingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Search + Status Pills */}
      <div className="bg-white p-4 rounded-2xl border border-[#E6DDD0] space-y-3">
        <div className="relative max-w-md">
          <Search className="w-4 h-4 text-[#6E655F] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar por código #VC, cliente ou cidade..."
            className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6DDD0] text-xs sm:text-sm outline-none focus:border-[#9E533E]"
          />
        </div>

        <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-1">
          <button
            type="button"
            onClick={() => setStatusFilter('todos')}
            className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
              statusFilter === 'todos'
                ? 'bg-[#1B1715] text-white'
                : 'bg-[#FAF7F2] text-[#6E655F] border border-[#E6DDD0]'
            }`}
          >
            Todos ({orders.length})
          </button>
          {ORDER_STATUS_OPTIONS.map((opt) => {
            const count = orders.filter((o) => o.status === opt.value).length;
            return (
              <button
                key={opt.value}
                type="button"
                onClick={() => setStatusFilter(opt.value)}
                className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  statusFilter === opt.value
                    ? 'bg-[#9E533E] text-white'
                    : 'bg-[#FAF7F2] text-[#6E655F] border border-[#E6DDD0]'
                }`}
              >
                {opt.value === 'cancelado' ? 'Cancelado' : opt.label} ({count})
              </button>
            );
          })}
        </div>
      </div>

      {/* Orders List */}
      <div className="space-y-4">
        {filtered.map((order) => {
          const currentStatus = statusInputs[order.id] ?? order.status;
          const currentTracking =
            trackingInputs[order.id] !== undefined
              ? trackingInputs[order.id]
              : order.trackingCode || '';

          const statusMeta =
            ORDER_STATUS_OPTIONS.find((s) => s.value === order.status) ||
            ORDER_STATUS_OPTIONS[0];

          const phoneDigits = order.customerPhone.replace(/\D/g, '');
          const waMsg = [
            `Olá, ${order.customerName}! Aqui é da equipe *VC Closet* ✨`,
            `Atualização do seu pedido *#${order.id}*: *${statusMeta.label}*`,
            currentTracking
              ? `Código de rastreio: *${currentTracking}*`
              : '',
            `Qualquer dúvida estamos à disposição!`,
          ]
            .filter(Boolean)
            .join('\n');

          return (
            <article
              key={order.id}
              className="bg-white rounded-2xl border border-[#E6DDD0] p-4 sm:p-6 space-y-4 shadow-2xs"
            >
              {/* Top Row */}
              <div className="flex flex-wrap items-start justify-between gap-3 pb-3.5 border-b border-[#F3EDE4]">
                <div>
                  <div className="flex items-center gap-2.5 flex-wrap">
                    <span className="text-sm sm:text-base font-bold text-[#1B1715]">
                      Pedido #{order.id}
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${statusMeta.badge}`}
                    >
                      {order.status === 'cancelado'
                        ? 'Cancelado'
                        : statusMeta.label}
                    </span>
                    <span className="text-[11px] text-[#6E655F]">
                      {new Date(order.createdAt).toLocaleString('pt-BR', {
                        dateStyle: 'short',
                        timeStyle: 'short',
                      })}
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm font-semibold text-[#1B1715] mt-1">
                    {order.customerName}{' '}
                    <span className="font-normal text-[#6E655F]">
                      • {order.customerPhone}
                    </span>
                  </p>
                  <p className="text-xs text-[#6E655F] flex items-center gap-1 mt-0.5">
                    <MapPin className="w-3.5 h-3.5 text-[#9E533E] shrink-0" />
                    <span>
                      {order.customerAddress} (CEP {order.customerCep})
                    </span>
                  </p>
                </div>

                <div className="text-left sm:text-right">
                  <p className="text-base sm:text-lg font-bold text-[#1B1715]">
                    {formatBRL(order.total)}
                  </p>
                  <p className="text-[11px] uppercase tracking-wider text-[#6E655F]">
                    {order.paymentMethod === 'pix'
                      ? 'PIX (5% OFF)'
                      : 'Cartão de Crédito'}{' '}
                    • {order.shippingMethod}
                  </p>
                  {order.couponCode && (
                    <span className="inline-block mt-1 px-2 py-0.5 rounded bg-[#EAF4EE] text-[#2D6A4F] text-[10px] font-semibold">
                      Cupom {order.couponCode} (-{formatBRL(order.discountAmount)})
                    </span>
                  )}
                </div>
              </div>

              {/* Purchased Items */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {order.items.map((item, idx) => (
                  <div
                    key={`${order.id}-${idx}`}
                    className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6DDD0] flex items-center gap-3"
                  >
                    <img
                      src={item.productImage}
                      alt={item.productName}
                      className="w-11 h-14 rounded-lg object-cover object-top shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-semibold text-[#1B1715] truncate">
                        {item.quantity}x {item.productName}
                      </p>
                      <p className="text-[11px] text-[#6E655F]">
                        Tam: <strong>{item.size}</strong> • {item.colorName}
                      </p>
                      <p className="text-xs font-bold text-[#9E533E]">
                        {formatBRL(item.unitPrice * item.quantity)}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* Customer Self-Service Exchange / Return Requests */}
              {order.exchangeRequests && order.exchangeRequests.length > 0 && (
                <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200 space-y-2">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-amber-900">
                    Solicitação de Troca / Devolução da Cliente
                  </p>
                  {order.exchangeRequests.map((ex) => (
                    <div
                      key={ex.id}
                      className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 bg-white p-2.5 rounded-lg border border-amber-200/70 text-xs"
                    >
                      <div>
                        <p className="font-bold text-[#1B1715]">
                          #{ex.id} •{' '}
                          {ex.requestType === 'troca_tamanho'
                            ? `Troca (${ex.currentSize} → ${ex.desiredSize})`
                            : 'Devolução'}{' '}
                          — {ex.productName}
                        </p>
                        <p className="text-[11px] text-[#6E655F]">
                          Postagem: <code>{ex.reversePostageCode}</code> • Motivo:{' '}
                          {ex.reason}
                        </p>
                      </div>
                      {onUpdateExchangeStatus && (
                        <select
                          value={ex.status}
                          onChange={(e) =>
                            void onUpdateExchangeStatus(
                              ex.id,
                              e.target.value as
                                | 'solicitado'
                                | 'aprovado'
                                | 'concluido'
                            )
                          }
                          className="px-2.5 py-1.5 rounded-lg bg-[#FAF7F2] border border-[#E6DDD0] text-xs font-semibold"
                        >
                          <option value="solicitado">Solicitado</option>
                          <option value="aprovado">Aprovado</option>
                          <option value="concluido">Concluído</option>
                        </select>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {/* Fulfillment Controls (Responsive Flex/Grid) */}
              <div className="pt-3 border-t border-[#F3EDE4] grid grid-cols-1 md:grid-cols-12 gap-2.5 items-center">
                <div className="md:col-span-4">
                  <label className="text-[10px] font-semibold uppercase tracking-wider text-[#6E655F] block mb-1">
                    Atualizar Status
                  </label>
                  <select
                    value={currentStatus}
                    onChange={(e) =>
                      setStatusInputs((prev) => ({
                        ...prev,
                        [order.id]: e.target.value as OrderStatus,
                      }))
                    }
                    className="w-full px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E6DDD0] text-xs font-semibold text-[#1B1715]"
                  >
                    {ORDER_STATUS_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-4">
                  <label className="text-[10px] font-semibold uppercase tracking-wider text-[#6E655F] block mb-1">
                    Código de Rastreio (Correios / Jadlog)
                  </label>
                  <div className="relative">
                    <Truck className="w-3.5 h-3.5 text-[#6E655F] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      value={currentTracking}
                      onChange={(e) =>
                        setTrackingInputs((prev) => ({
                          ...prev,
                          [order.id]: e.target.value.toUpperCase(),
                        }))
                      }
                      placeholder="Ex: BR492817462BR"
                      className="w-full pl-9 pr-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E6DDD0] text-xs font-mono uppercase text-[#1B1715] outline-none focus:border-[#9E533E]"
                    />
                  </div>
                </div>

                <div className="md:col-span-4 flex items-end gap-2 pt-2 md:pt-4">
                  <button
                    type="button"
                    disabled={savingId === order.id}
                    onClick={() => void handleSave(order)}
                    className="flex-1 py-2.5 px-3.5 rounded-xl bg-[#1B1715] hover:bg-[#9E533E] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 transition-colors min-h-[38px]"
                  >
                    <PackageCheck className="w-3.5 h-3.5" />
                    <span>
                      {savingId === order.id ? 'Salvando...' : 'Salvar'}
                    </span>
                  </button>

                  {phoneDigits.length >= 8 && (
                    <a
                      href={`https://wa.me/55${phoneDigits}?text=${encodeURIComponent(
                        waMsg
                      )}`}
                      target="_blank"
                      rel="noreferrer"
                      title="Enviar atualização no WhatsApp da cliente"
                      className="py-2.5 px-3.5 rounded-xl bg-[#2D6A4F] hover:bg-[#23533D] text-white text-xs font-semibold inline-flex items-center justify-center gap-1.5 min-h-[38px]"
                    >
                      <MessageCircle className="w-3.5 h-3.5" />
                      <span>WhatsApp</span>
                    </a>
                  )}
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </div>
  );
};
