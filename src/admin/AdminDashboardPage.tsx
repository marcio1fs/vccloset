import React, { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Cloud,
  CreditCard,
  ExternalLink,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  RefreshCw,
  ShoppingBag,
  Tag,
  X,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import {
  AdminDashboardStats,
  CouponItem,
  DatabaseStatusDTO,
  MediaAssetDTO,
  OrderDTO,
  OrderStatus,
  PaymentConfigStatusDTO,
  PaymentTransactionDTO,
  Product,
  RestockRequestDTO,
  SizeCode,
  StorageConfigStatusDTO,
  WebhookEventDTO,
} from '../types/shop';
import { AdminCouponsTab } from './AdminCouponsTab';
import { AdminInventoryTab } from './AdminInventoryTab';
import { AdminLogin } from './AdminLogin';
import { AdminMediaTab } from './AdminMediaTab';
import { AdminOrdersTab } from './AdminOrdersTab';
import { AdminOverviewTab } from './AdminOverviewTab';
import { AdminPaymentsTab } from './AdminPaymentsTab';
import { AdminProductModal } from './AdminProductModal';
import { AdminProductsTab } from './AdminProductsTab';

type AdminTab =
  | 'visao-geral'
  | 'produtos'
  | 'estoque'
  | 'pedidos'
  | 'pagamentos'
  | 'midia'
  | 'cupons';

const ADMIN_TOKEN_KEY = 'vccloset_admin_token_v1';
const ADMIN_USER_KEY = 'vccloset_admin_user_v1';

export const AdminDashboardPage: React.FC = () => {
  const { refreshStorefront } = useShop();

  const [token, setToken] = useState<string | null>(() =>
    localStorage.getItem(ADMIN_TOKEN_KEY)
  );
  const [adminUser, setAdminUser] = useState<{
    name: string;
    email: string;
    role: string;
  } | null>(() => {
    try {
      const raw = localStorage.getItem(ADMIN_USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });

  const [activeTab, setActiveTab] = useState<AdminTab>('visao-geral');
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const [stats, setStats] = useState<AdminDashboardStats | null>(null);
  const [dbStatus, setDbStatus] = useState<DatabaseStatusDTO | null>(null);
  const [neonSchemaSql, setNeonSchemaSql] = useState<string>('');
  const [adminProducts, setAdminProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<OrderDTO[]>([]);
  const [coupons, setCoupons] = useState<CouponItem[]>([]);
  const [restockRequests, setRestockRequests] = useState<RestockRequestDTO[]>(
    []
  );
  const [mediaAssets, setMediaAssets] = useState<MediaAssetDTO[]>([]);
  const [storageConfig, setStorageConfig] =
    useState<StorageConfigStatusDTO | null>(null);
  const [paymentTransactions, setPaymentTransactions] = useState<
    PaymentTransactionDTO[]
  >([]);
  const [webhookEvents, setWebhookEvents] = useState<WebhookEventDTO[]>([]);
  const [paymentConfig, setPaymentConfig] =
    useState<PaymentConfigStatusDTO | null>(null);
  const [isSyncing, setIsSyncing] = useState(false);
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);

  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const notify = (msg: string) => {
    setBannerNotice(msg);
    setTimeout(() => {
      setBannerNotice((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const handleLogout = useCallback(() => {
    localStorage.removeItem(ADMIN_TOKEN_KEY);
    localStorage.removeItem(ADMIN_USER_KEY);
    setToken(null);
    setAdminUser(null);
  }, []);

  const fetchAllAdminData = useCallback(async () => {
    if (!token) return;
    setIsSyncing(true);
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [
        statsRes,
        prodRes,
        ordRes,
        coupRes,
        restockRes,
        dbRes,
        mediaRes,
        payRes,
      ] = await Promise.all([
        fetch('/api/admin/stats', { headers }),
        fetch('/api/admin/products', { headers }),
        fetch('/api/admin/orders', { headers }),
        fetch('/api/admin/coupons', { headers }),
        fetch('/api/admin/restock-requests', { headers }),
        fetch('/api/admin/db-status', { headers }),
        fetch('/api/admin/media', { headers }),
        fetch('/api/admin/payments', { headers }),
      ]);

      if (statsRes.status === 401) {
        handleLogout();
        return;
      }

      const [
        statsData,
        prodData,
        ordData,
        coupData,
        restockData,
        dbData,
        mediaData,
        payData,
      ] = await Promise.all([
        statsRes.json(),
        prodRes.json(),
        ordRes.json(),
        coupRes.json(),
        restockRes.json(),
        dbRes.json(),
        mediaRes.json(),
        payRes.json(),
      ]);

      setStats(statsData);
      setAdminProducts(prodData.products || []);
      setOrders(ordData.orders || []);
      setCoupons(coupData.coupons || []);
      setRestockRequests(restockData.requests || []);
      setDbStatus(dbData.status || null);
      setNeonSchemaSql(dbData.neonSchemaSql || '');
      setMediaAssets(mediaData.assets || []);
      setStorageConfig(mediaData.config || null);
      setPaymentTransactions(payData.transactions || []);
      setWebhookEvents(payData.webhooks || []);
      setPaymentConfig(payData.config || null);
    } catch {
      notify('Falha ao sincronizar dados com o servidor.');
    } finally {
      setIsSyncing(false);
    }
  }, [token, handleLogout]);

  useEffect(() => {
    if (token) {
      void fetchAllAdminData();
    }
  }, [token, fetchAllAdminData]);

  if (!token) {
    return (
      <AdminLogin
        onLoginSuccess={(tok, adm) => {
          localStorage.setItem(ADMIN_TOKEN_KEY, tok);
          localStorage.setItem(ADMIN_USER_KEY, JSON.stringify(adm));
          setToken(tok);
          setAdminUser(adm);
        }}
      />
    );
  }

  const handleQuickRestock = async (
    productId: string,
    size: SizeCode,
    addQty: number
  ) => {
    const prod = adminProducts.find((p) => p.id === productId);
    if (!prod) return;
    const nextStock = {
      PP: prod.stockBySize?.PP ?? 0,
      P: prod.stockBySize?.P ?? 0,
      M: prod.stockBySize?.M ?? 0,
      G: prod.stockBySize?.G ?? 0,
      GG: prod.stockBySize?.GG ?? 0,
      [size]: (prod.stockBySize?.[size] ?? 0) + addQty,
    };
    await handleSaveInventory(productId, nextStock);
  };

  const handleSaveInventory = async (
    productId: string,
    stockBySize: Record<SizeCode, number>
  ) => {
    const res = await fetch(`/api/admin/products/${productId}/inventory`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ stockBySize }),
    });
    if (res.ok) {
      notify('Grade de estoque atualizada na loja!');
      await Promise.all([fetchAllAdminData(), refreshStorefront()]);
    }
  };

  const handleToggleProductActive = async (productId: string) => {
    const res = await fetch(`/api/admin/products/${productId}/toggle-active`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      notify('Visibilidade da peça atualizada!');
      await Promise.all([fetchAllAdminData(), refreshStorefront()]);
    }
  };

  const handleDeleteProduct = async (product: Product) => {
    if (!window.confirm(`Deseja realmente excluir "${product.name}"?`)) return;
    const res = await fetch(`/api/admin/products/${product.id}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    if (res.ok) {
      notify('Peça removida do catálogo.');
      await Promise.all([fetchAllAdminData(), refreshStorefront()]);
    }
  };

  const handleUpdateOrder = async (
    orderId: string,
    payload: { status: OrderStatus; trackingCode: string | null }
  ) => {
    const res = await fetch(`/api/admin/orders/${orderId}`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      notify(`Pedido #${orderId} atualizado com sucesso!`);
      await Promise.all([fetchAllAdminData(), refreshStorefront()]);
    }
  };

  const handleCreateCoupon = async (payload: {
    code: string;
    discountPercent: number;
    minSubtotal: number;
    description: string;
  }) => {
    const res = await fetch('/api/admin/coupons', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    if (res.ok) {
      notify(`Cupom ${payload.code} criado e liberado na sacola!`);
      await Promise.all([fetchAllAdminData(), refreshStorefront()]);
    } else {
      const data = await res.json();
      notify(data.error || 'Erro ao criar cupom.');
    }
  };

  const handleToggleCoupon = async (code: string) => {
    await fetch(`/api/admin/coupons/${code}/toggle`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
    });
    notify(`Status do cupom ${code} alterado.`);
    await Promise.all([fetchAllAdminData(), refreshStorefront()]);
  };

  const handleDeleteCoupon = async (code: string) => {
    await fetch(`/api/admin/coupons/${code}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${token}` },
    });
    notify(`Cupom ${code} removido.`);
    await Promise.all([fetchAllAdminData(), refreshStorefront()]);
  };

  const handleMarkRestockNotified = async (id: number) => {
    await fetch(`/api/admin/restock-requests/${id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${token}` },
    });
    notify('Cliente marcada como avisada!');
    await fetchAllAdminData();
  };

  const navItems: {
    id: AdminTab;
    label: string;
    shortLabel: string;
    icon: React.FC<{ className?: string }>;
    badge?: number;
  }[] = [
    {
      id: 'visao-geral',
      label: 'Visão Geral',
      shortLabel: 'Resumo',
      icon: LayoutDashboard,
    },
    {
      id: 'produtos',
      label: 'Produtos & Coleções',
      shortLabel: 'Produtos',
      icon: Layers,
      badge: adminProducts.length,
    },
    {
      id: 'estoque',
      label: 'Grade de Estoque (PP–GG)',
      shortLabel: 'Estoque',
      icon: Package,
      badge: stats?.lowStockAlerts.length || undefined,
    },
    {
      id: 'pedidos',
      label: 'Pedidos & Expedição',
      shortLabel: 'Pedidos',
      icon: ShoppingBag,
      badge:
        orders.filter(
          (o) =>
            o.status === 'pendente' ||
            o.status === 'pago' ||
            o.status === 'separacao'
        ).length || undefined,
    },
    {
      id: 'pagamentos',
      label: 'Pagamentos & Webhooks',
      shortLabel: 'PIX/Cartão',
      icon: CreditCard,
      badge:
        paymentTransactions.filter((t) => t.status === 'pending').length ||
        undefined,
    },
    {
      id: 'midia',
      label: 'Mídia & Nuvem (CDN)',
      shortLabel: 'Nuvem',
      icon: Cloud,
      badge: mediaAssets.length || undefined,
    },
    {
      id: 'cupons',
      label: 'Cupons Promocionais',
      shortLabel: 'Cupons',
      icon: Tag,
      badge: coupons.filter((c) => c.isActive).length,
    },
  ];

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#1B1715] flex flex-col lg:grid lg:grid-cols-[260px_1fr]">
      {/* Desktop Sidebar (≥ 1024px) */}
      <aside className="hidden lg:flex flex-col justify-between bg-[#1B1715] text-[#FAF7F2] p-6 sticky top-0 h-screen">
        <div>
          <div className="pb-6 border-b border-white/10">
            <span className="font-editorial text-2xl font-semibold tracking-[0.18em] block">
              VC CLOSET
            </span>
            <span className="text-[10px] uppercase tracking-[0.26em] text-[#C5A47E] mt-1 block">
              Gestão & Estoque
            </span>
          </div>

          <nav className="mt-6 space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full px-3.5 py-3 rounded-xl text-xs font-semibold flex items-center justify-between transition-colors ${
                    active
                      ? 'bg-[#9E533E] text-white'
                      : 'text-[#FAF7F2]/75 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <span className="flex items-center gap-2.5">
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                  </span>
                  {item.badge !== undefined && item.badge > 0 && (
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        active
                          ? 'bg-white text-[#9E533E]'
                          : 'bg-white/15 text-[#E8D2B5]'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="space-y-3 pt-6 border-t border-white/10">
          <Link
            to="/"
            onClick={() => void refreshStorefront()}
            className="w-full py-3 px-4 rounded-xl bg-[#C5A47E] hover:bg-[#d4b692] text-[#1B1715] text-xs font-bold flex items-center justify-center gap-2 transition-colors"
          >
            <ExternalLink className="w-3.5 h-3.5" />
            <span>Ver Loja ao Vivo</span>
          </Link>

          <div className="flex items-center justify-between text-xs text-[#FAF7F2]/70 pt-1">
            <div className="truncate pr-2">
              <p className="font-semibold text-white truncate">
                {adminUser?.name || 'Administradora'}
              </p>
              <p className="text-[10px] truncate">{adminUser?.email}</p>
            </div>
            <button
              type="button"
              onClick={handleLogout}
              title="Sair do painel"
              className="p-2 rounded-lg hover:bg-white/10 text-[#FAF7F2]/80 hover:text-white"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 pb-20 md:pb-8">
        {/* Top Sticky Header */}
        <header className="sticky top-0 z-30 bg-[#FAF7F2]/95 backdrop-blur-md border-b border-[#E6DDD0] px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setMobileDrawerOpen(true)}
              className="lg:hidden w-10 h-10 -ml-2 rounded-full hover:bg-[#F3EDE4] flex items-center justify-center text-[#1B1715]"
              aria-label="Abrir menu administrativo"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div>
              <h1 className="font-editorial text-xl sm:text-2xl font-semibold text-[#1B1715] leading-none">
                {navItems.find((n) => n.id === activeTab)?.label}
              </h1>
              <p className="text-[11px] text-[#6E655F] hidden sm:block mt-0.5">
                {dbStatus?.connectedToNeon
                  ? `Neon PostgreSQL conectado (${dbStatus.database})`
                  : 'Neon PostgreSQL configurado (.env) • Sincronização ativa'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void fetchAllAdminData()}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full bg-white border border-[#E6DDD0] hover:bg-[#F3EDE4] text-xs font-semibold text-[#1B1715]"
              title="Atualizar dados"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`}
              />
              <span className="hidden sm:inline">Atualizar</span>
            </button>

            <Link
              to="/"
              onClick={() => void refreshStorefront()}
              className="lg:hidden inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#1B1715] text-white text-xs font-semibold"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Ver Loja</span>
            </Link>
          </div>
        </header>

        {/* Tablet Horizontal Navigation Pills (Visible md to lg) */}
        <div className="hidden md:flex lg:hidden items-center gap-2 px-6 py-3 bg-white border-b border-[#E6DDD0] overflow-x-auto no-scrollbar">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`shrink-0 px-4 py-2 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 ${
                  active
                    ? 'bg-[#1B1715] text-white'
                    : 'bg-[#FAF7F2] text-[#1B1715] border border-[#E6DDD0]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Main Tab Content */}
        <main className="p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto flex-1">
          {activeTab === 'visao-geral' && (
            <AdminOverviewTab
              stats={stats}
              dbStatus={dbStatus}
              neonSchemaSql={neonSchemaSql}
              onReconnectDb={async () => {
                const res = await fetch('/api/admin/db-reconnect', {
                  method: 'POST',
                  headers: { Authorization: `Bearer ${token}` },
                });
                if (res.ok) {
                  const data = await res.json();
                  setDbStatus(data.status);
                  notify(
                    data.status.connectedToNeon
                      ? 'Conectado ao Neon PostgreSQL!'
                      : 'Neon verificado (espelho local ativo neste container).'
                  );
                }
              }}
              onCopySqlSuccess={() =>
                notify('Script SQL do Neon copiado para a área de transferência!')
              }
              recentOrders={orders}
              onQuickRestock={handleQuickRestock}
              onNavigateTab={setActiveTab}
            />
          )}

          {activeTab === 'produtos' && (
            <AdminProductsTab
              products={adminProducts}
              onOpenCreate={() => {
                setEditingProduct(null);
                setIsProductModalOpen(true);
              }}
              onOpenEdit={(prod) => {
                setEditingProduct(prod);
                setIsProductModalOpen(true);
              }}
              onToggleActive={handleToggleProductActive}
              onDeleteProduct={handleDeleteProduct}
            />
          )}

          {activeTab === 'estoque' && (
            <AdminInventoryTab
              products={adminProducts}
              restockRequests={restockRequests}
              onSaveInventory={handleSaveInventory}
              onMarkRestockNotified={handleMarkRestockNotified}
            />
          )}

          {activeTab === 'pedidos' && (
            <AdminOrdersTab
              orders={orders}
              onUpdateOrder={handleUpdateOrder}
              onUpdateExchangeStatus={async (exId, status) => {
                const res = await fetch(
                  `/api/admin/exchange-requests/${exId}`,
                  {
                    method: 'PATCH',
                    headers: {
                      'Content-Type': 'application/json',
                      Authorization: `Bearer ${token}`,
                    },
                    body: JSON.stringify({ status }),
                  }
                );
                if (res.ok) {
                  notify(`Solicitação #${exId} atualizada para ${status}!`);
                  await fetchAllAdminData();
                }
              }}
            />
          )}

          {activeTab === 'pagamentos' && (
            <AdminPaymentsTab
              transactions={paymentTransactions}
              webhooks={webhookEvents}
              paymentConfig={paymentConfig}
              token={token}
              onRefresh={async () => {
                await Promise.all([fetchAllAdminData(), refreshStorefront()]);
              }}
              onNotify={notify}
            />
          )}

          {activeTab === 'midia' && (
            <AdminMediaTab
              assets={mediaAssets}
              storageConfig={storageConfig}
              token={token}
              onRefreshMedia={fetchAllAdminData}
              onNotify={notify}
            />
          )}

          {activeTab === 'cupons' && (
            <AdminCouponsTab
              coupons={coupons}
              onCreateCoupon={handleCreateCoupon}
              onToggleCoupon={handleToggleCoupon}
              onDeleteCoupon={handleDeleteCoupon}
            />
          )}
        </main>
      </div>

      {/* Mobile Slide-Over Admin Menu */}
      {mobileDrawerOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileDrawerOpen(false)}
          />
          <div className="relative z-10 w-72 bg-[#1B1715] text-[#FAF7F2] h-full p-5 flex flex-col justify-between animate-slide-left">
            <div>
              <div className="flex items-center justify-between pb-5 border-b border-white/10">
                <div>
                  <span className="font-editorial text-xl font-semibold tracking-[0.16em] block">
                    VC CLOSET
                  </span>
                  <span className="text-[10px] uppercase tracking-widest text-[#C5A47E]">
                    Painel Lojista
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileDrawerOpen(false)}
                  className="w-9 h-9 rounded-full bg-white/10 flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <nav className="mt-5 space-y-1.5">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const active = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setActiveTab(item.id);
                        setMobileDrawerOpen(false);
                      }}
                      className={`w-full px-3.5 py-3 rounded-xl text-xs font-semibold flex items-center justify-between ${
                        active
                          ? 'bg-[#9E533E] text-white'
                          : 'text-[#FAF7F2]/80 hover:bg-white/10'
                      }`}
                    >
                      <span className="flex items-center gap-2.5">
                        <Icon className="w-4 h-4" />
                        <span>{item.label}</span>
                      </span>
                      {item.badge ? (
                        <span className="px-2 py-0.5 rounded-full bg-white/15 text-[10px]">
                          {item.badge}
                        </span>
                      ) : null}
                    </button>
                  );
                })}
              </nav>
            </div>

            <button
              type="button"
              onClick={handleLogout}
              className="w-full py-3 px-4 rounded-xl bg-white/10 text-xs font-semibold flex items-center justify-center gap-2"
            >
              <LogOut className="w-4 h-4" />
              <span>Encerrar Sessão</span>
            </button>
          </div>
        </div>
      )}

      {/* Smartphone Bottom Navigation Bar (< 768px) — Top 5 Core Tabs + Menu Drawer for All 7 */}
      <nav
        aria-label="Navegação rápida do painel"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#1B1715] text-[#FAF7F2] border-t border-white/10 pb-safe"
      >
        <div className="grid grid-cols-5 h-14">
          {navItems.slice(0, 5).map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
                  active ? 'text-[#E8D2B5]' : 'text-[#FAF7F2]/60'
                }`}
              >
                <Icon className="w-[18px] h-[18px]" />
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Product Create/Edit Modal */}
      <AdminProductModal
        isOpen={isProductModalOpen}
        editingProduct={editingProduct}
        mediaAssets={mediaAssets}
        token={token}
        onClose={() => setIsProductModalOpen(false)}
        onSaved={async () => {
          notify(
            editingProduct
              ? 'Peça atualizada com sucesso!'
              : 'Nova peça publicada na vitrine!'
          );
          await Promise.all([fetchAllAdminData(), refreshStorefront()]);
        }}
      />

      {/* Toast Notification Banner */}
      {bannerNotice && (
        <div className="fixed top-20 right-4 left-4 sm:left-auto sm:max-w-sm z-50 bg-[#1B1715] text-[#FAF7F2] px-4 py-3 rounded-2xl shadow-xl border border-white/15 flex items-center gap-2.5 animate-fade-in">
          <CheckCircle2 className="w-4 h-4 text-[#C5A47E] shrink-0" />
          <span className="text-xs font-semibold">{bannerNotice}</span>
        </div>
      )}
    </div>
  );
};
