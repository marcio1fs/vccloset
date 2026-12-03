import React from 'react';
import {
  AlertTriangle,
  ArrowRight,
  BellRing,
  CheckCircle2,
  Copy,
  Database,
  DollarSign,
  Layers,
  Package,
  Plus,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
} from 'lucide-react';
import {
  AdminDashboardStats,
  DatabaseStatusDTO,
  OrderDTO,
  OrderStatus,
  SizeCode,
} from '../types/shop';
import { formatBRL } from '../utils/formatters';

interface AdminOverviewTabProps {
  stats: AdminDashboardStats | null;
  dbStatus: DatabaseStatusDTO | null;
  neonSchemaSql: string;
  onReconnectDb: () => Promise<void>;
  onCopySqlSuccess: () => void;
  recentOrders: OrderDTO[];
  onQuickRestock: (productId: string, size: SizeCode, addQty: number) => Promise<void>;
  onNavigateTab: (
    tab:
      | 'visao-geral'
      | 'produtos'
      | 'estoque'
      | 'pedidos'
      | 'pagamentos'
      | 'midia'
      | 'cupons'
  ) => void;
}

const STATUS_META: Record<OrderStatus, { label: string; badge: string }> = {
  pendente: { label: 'Pendente', badge: 'bg-amber-100 text-amber-900' },
  pago: { label: 'Pago', badge: 'bg-emerald-100 text-emerald-900' },
  separacao: { label: 'Em Separação', badge: 'bg-blue-100 text-blue-900' },
  enviado: { label: 'Enviado', badge: 'bg-indigo-100 text-indigo-900' },
  entregue: { label: 'Entregue', badge: 'bg-[#EAF4EE] text-[#2D6A4F]' },
  cancelado: { label: 'Cancelado', badge: 'bg-red-100 text-red-800' },
};

export const AdminOverviewTab: React.FC<AdminOverviewTabProps> = ({
  stats,
  dbStatus,
  neonSchemaSql,
  onReconnectDb,
  onCopySqlSuccess,
  recentOrders,
  onQuickRestock,
  onNavigateTab,
}) => {
  const [reconnecting, setReconnecting] = React.useState(false);

  if (!stats) {
    return (
      <div className="p-8 text-center text-sm text-[#6E655F]">
        Carregando indicadores em tempo real...
      </div>
    );
  }

  const maxCategoryRevenue = Math.max(
    1,
    ...stats.salesByCategory.map((c) => c.revenue)
  );

  return (
    <div className="space-y-6">
      {/* Neon PostgreSQL Connection Status Card */}
      {dbStatus && (
        <div
          className={`rounded-2xl border p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 ${
            dbStatus.connectedToNeon
              ? 'bg-[#EAF4EE]/80 border-[#2D6A4F]/30'
              : 'bg-white border-[#E6DDD0]'
          }`}
        >
          <div className="flex items-start gap-3.5 min-w-0">
            <div
              className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
                dbStatus.connectedToNeon
                  ? 'bg-[#2D6A4F] text-white'
                  : 'bg-[#1B1715] text-[#C5A47E]'
              }`}
            >
              <Database className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center flex-wrap gap-2">
                <h3 className="text-xs sm:text-sm font-bold text-[#1B1715]">
                  Neon Serverless PostgreSQL ({dbStatus.database || 'neondb'})
                </h3>
                <span
                  className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                    dbStatus.connectedToNeon
                      ? 'bg-[#2D6A4F] text-white'
                      : 'bg-amber-100 text-amber-900'
                  }`}
                >
                  {dbStatus.connectedToNeon
                    ? 'Conectado ao Neon (Produção)'
                    : 'Configurado (.env) • Espelho Local no Sandbox'}
                </span>
                {dbStatus.sslEnabled && (
                  <span className="px-2 py-0.5 rounded-full bg-[#F3EDE4] text-[#1B1715] text-[10px] font-medium">
                    SSL + SCRAM-SHA-256-PLUS
                  </span>
                )}
              </div>

              {dbStatus.host && (
                <p className="text-[11px] font-mono text-[#6E655F] truncate mt-1">
                  Host: {dbStatus.host} • Usuário: {dbStatus.user}
                </p>
              )}
              {!dbStatus.connectedToNeon && dbStatus.fallbackReason && (
                <p className="text-[11px] text-[#6E655F] mt-1 leading-relaxed">
                  {dbStatus.fallbackReason}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {neonSchemaSql && (
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(neonSchemaSql).catch(() => {});
                  onCopySqlSuccess();
                }}
                className="px-3.5 py-2 rounded-xl bg-[#FAF7F2] hover:bg-[#F3EDE4] border border-[#E6DDD0] text-xs font-semibold text-[#1B1715] inline-flex items-center gap-1.5"
                title="Copiar script SQL completo para colar no Neon SQL Editor se desejar"
              >
                <Copy className="w-3.5 h-3.5 text-[#9E533E]" />
                <span>Copiar SQL Neon</span>
              </button>
            )}

            <button
              type="button"
              disabled={reconnecting}
              onClick={async () => {
                setReconnecting(true);
                try {
                  await onReconnectDb();
                } finally {
                  setReconnecting(false);
                }
              }}
              className="px-3.5 py-2 rounded-xl bg-[#1B1715] hover:bg-[#9E533E] text-white text-xs font-semibold inline-flex items-center gap-1.5"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${reconnecting ? 'animate-spin' : ''}`}
              />
              <span>Testar Conexão</span>
            </button>
          </div>
        </div>
      )}

      {/* KPI Cards: 2 cols on Smartphone/Tablet, 4 cols on Desktop */}
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-5">
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-[#E6DDD0] shadow-2xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-[#6E655F]">
              Receita Aprovada
            </span>
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#EAF4EE] text-[#2D6A4F] flex items-center justify-center">
              <DollarSign className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
          <p className="text-lg sm:text-2xl font-bold text-[#1B1715]">
            {formatBRL(stats.approvedRevenue)}
          </p>
          <p className="text-[11px] text-[#6E655F] mt-1">
            {stats.pendingRevenue > 0
              ? `+ ${formatBRL(stats.pendingRevenue)} aguardando`
              : 'Pagamentos confirmados'}
          </p>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-[#E6DDD0] shadow-2xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-[#6E655F]">
              Pedidos Ativos
            </span>
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#F3EDE4] text-[#9E533E] flex items-center justify-center">
              <ShoppingBag className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
          <p className="text-lg sm:text-2xl font-bold text-[#1B1715]">
            {stats.totalOrders}
          </p>
          <p className="text-[11px] text-[#6E655F] mt-1">
            Ticket médio: <strong>{formatBRL(stats.averageTicket)}</strong>
          </p>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-[#E6DDD0] shadow-2xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-[#6E655F]">
              Acervo & Estoque
            </span>
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-[#F3EDE4] text-[#1B1715] flex items-center justify-center">
              <Layers className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
          <p className="text-lg sm:text-2xl font-bold text-[#1B1715]">
            {stats.totalUnitsInStock} <span className="text-xs font-normal">peças</span>
          </p>
          <p className="text-[11px] text-[#6E655F] mt-1">
            Em {stats.activeProductsCount} modelos ativos na loja
          </p>
        </div>

        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-[#E6DDD0] shadow-2xs">
          <div className="flex items-center justify-between mb-3">
            <span className="text-[11px] sm:text-xs font-semibold uppercase tracking-wider text-[#6E655F]">
              Alertas de Grade
            </span>
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4 sm:w-5 sm:h-5" />
            </div>
          </div>
          <p className="text-lg sm:text-2xl font-bold text-[#9E533E]">
            {stats.lowStockAlerts.length}
          </p>
          <p className="text-[11px] text-[#6E655F] mt-1">
            {stats.pendingRestockCount > 0
              ? `${stats.pendingRestockCount} cliente(s) na fila Avise-me`
              : 'Tamanhos com ≤ 2 unidades'}
          </p>
        </div>
      </div>

      {/* Middle Split: Category Sales + Low Stock Actionable Alerts */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Category Revenue Breakdown */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-[#E6DDD0] p-5 sm:p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-editorial text-xl sm:text-2xl font-semibold text-[#1B1715]">
                Desempenho por Categoria
              </h3>
              <p className="text-xs text-[#6E655F]">
                Volume financeiro acumulado dos pedidos
              </p>
            </div>
            <TrendingUp className="w-5 h-5 text-[#2D6A4F]" />
          </div>

          <div className="space-y-4">
            {stats.salesByCategory.length === 0 ? (
              <p className="text-xs text-[#6E655F]">Ainda sem vendas registradas.</p>
            ) : (
              stats.salesByCategory.map((cat) => {
                const pct = Math.round((cat.revenue / maxCategoryRevenue) * 100);
                return (
                  <div key={cat.categoryLabel}>
                    <div className="flex items-center justify-between text-xs mb-1.5">
                      <span className="font-semibold text-[#1B1715]">
                        {cat.categoryLabel}
                      </span>
                      <span className="text-[#6E655F]">
                        <strong className="text-[#1B1715]">
                          {formatBRL(cat.revenue)}
                        </strong>{' '}
                        ({cat.units} un.)
                      </span>
                    </div>
                    <div className="h-2 rounded-full bg-[#F3EDE4] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#9E533E] transition-all duration-500"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Order Status Pills Summary */}
          <div className="mt-6 pt-5 border-t border-[#F3EDE4]">
            <p className="text-xs font-semibold uppercase tracking-wider text-[#6E655F] mb-3">
              Funil Logístico Atual
            </p>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
              {(Object.keys(STATUS_META) as OrderStatus[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => onNavigateTab('pedidos')}
                  className="p-2 rounded-xl bg-[#FAF7F2] hover:bg-[#F3EDE4] border border-[#E6DDD0] text-center transition-colors"
                >
                  <p className="text-base font-bold text-[#1B1715]">
                    {stats.ordersByStatus[st] || 0}
                  </p>
                  <p className="text-[10px] text-[#6E655F] truncate">
                    {STATUS_META[st].label}
                  </p>
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Low Stock Quick-Replenish Panel */}
        <div className="lg:col-span-6 bg-white rounded-2xl border border-[#E6DDD0] p-5 sm:p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 className="font-editorial text-xl sm:text-2xl font-semibold text-[#1B1715]">
                  Reposição Rápida de Grade
                </h3>
                <p className="text-xs text-[#6E655F]">
                  Tamanhos esgotados ou com últimas unidades
                </p>
              </div>
              {stats.pendingRestockCount > 0 && (
                <button
                  type="button"
                  onClick={() => onNavigateTab('estoque')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-[11px] font-semibold"
                >
                  <BellRing className="w-3 h-3" />
                  <span>{stats.pendingRestockCount} Avise-me</span>
                </button>
              )}
            </div>

            {stats.lowStockAlerts.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#2D6A4F] flex flex-col items-center gap-2">
                <CheckCircle2 className="w-7 h-7" />
                <span>Todas as grades estão com estoque saudável!</span>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[270px] overflow-y-auto pr-1">
                {stats.lowStockAlerts.slice(0, 6).map((alert) => (
                  <div
                    key={`${alert.productId}-${alert.size}`}
                    className="p-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6DDD0] flex items-center justify-between gap-3"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src={alert.productImage}
                        alt={alert.productName}
                        className="w-10 h-12 rounded-lg object-cover object-top shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#1B1715] truncate">
                          {alert.productName}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-[11px] font-bold text-[#1B1715]">
                            Tam {alert.size}
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                              alert.stock === 0
                                ? 'bg-red-100 text-red-800'
                                : 'bg-amber-100 text-amber-900'
                            }`}
                          >
                            {alert.stock === 0
                              ? 'Esgotado'
                              : `Restam ${alert.stock} un.`}
                          </span>
                        </div>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        void onQuickRestock(alert.productId, alert.size, 5)
                      }
                      className="px-3 py-1.5 rounded-lg bg-[#1B1715] hover:bg-[#2D6A4F] text-white text-[11px] font-semibold inline-flex items-center gap-1 shrink-0 transition-colors"
                      title="Adicionar +5 unidades imediatamente"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Repor 5</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => onNavigateTab('estoque')}
            className="mt-4 pt-3 border-t border-[#F3EDE4] text-xs font-semibold text-[#9E533E] hover:underline inline-flex items-center gap-1.5"
          >
            <Package className="w-3.5 h-3.5" />
            <span>Abrir Matriz Completa de Estoque (PP ao GG)</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Recent Orders Preview */}
      <div className="bg-white rounded-2xl border border-[#E6DDD0] p-5 sm:p-6">
        <div className="flex items-center justify-between mb-4">
          <div>
            <h3 className="font-editorial text-xl sm:text-2xl font-semibold text-[#1B1715]">
              Últimos Pedidos Recebidos
            </h3>
            <p className="text-xs text-[#6E655F]">
              Sincronizados em tempo real com o checkout da loja
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('pedidos')}
            className="text-xs font-semibold text-[#9E533E] hover:underline inline-flex items-center gap-1"
          >
            <span>Ver todos</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {/* Mobile Cards + Desktop Table */}
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse">
            <thead>
              <tr className="border-b border-[#E6DDD0] text-[#6E655F] uppercase tracking-wider text-[10px]">
                <th className="py-2.5 pr-3">Pedido</th>
                <th className="py-2.5 pr-3">Cliente</th>
                <th className="py-2.5 pr-3 hidden sm:table-cell">Pagamento</th>
                <th className="py-2.5 pr-3">Status</th>
                <th className="py-2.5 text-right">Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F3EDE4]">
              {recentOrders.slice(0, 5).map((ord) => (
                <tr key={ord.id} className="hover:bg-[#FAF7F2]">
                  <td className="py-3 pr-3 font-bold text-[#1B1715]">{ord.id}</td>
                  <td className="py-3 pr-3">
                    <p className="font-semibold text-[#1B1715]">
                      {ord.customerName}
                    </p>
                    <p className="text-[11px] text-[#6E655F] truncate max-w-[180px]">
                      {ord.items.length}{' '}
                      {ord.items.length === 1 ? 'item' : 'itens'}
                    </p>
                  </td>
                  <td className="py-3 pr-3 hidden sm:table-cell uppercase font-medium text-[#6E655F]">
                    {ord.paymentMethod}
                  </td>
                  <td className="py-3 pr-3">
                    <span
                      className={`px-2.5 py-1 rounded-full text-[10px] font-semibold ${
                        STATUS_META[ord.status]?.badge || 'bg-gray-100'
                      }`}
                    >
                      {STATUS_META[ord.status]?.label || ord.status}
                    </span>
                  </td>
                  <td className="py-3 text-right font-bold text-[#1B1715]">
                    {formatBRL(ord.total)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
