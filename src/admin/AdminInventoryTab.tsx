import React, { useEffect, useState } from 'react';
import {
  BellRing,
  Check,
  MessageCircle,
  Minus,
  Plus,
  Save,
  Search,
} from 'lucide-react';
import { ALL_SIZES, Product, RestockRequestDTO, SizeCode } from '../types/shop';

interface AdminInventoryTabProps {
  products: Product[];
  restockRequests: RestockRequestDTO[];
  onSaveInventory: (
    productId: string,
    stockBySize: Record<SizeCode, number>
  ) => Promise<void>;
  onMarkRestockNotified: (id: number) => Promise<void>;
}

export const AdminInventoryTab: React.FC<AdminInventoryTabProps> = ({
  products,
  restockRequests,
  onSaveInventory,
  onMarkRestockNotified,
}) => {
  const [drafts, setDrafts] = useState<
    Record<string, Record<SizeCode, number>>
  >({});
  const [dirtyIds, setDirtyIds] = useState<Record<string, boolean>>({});
  const [savingId, setSavingId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const [onlyLowStock, setOnlyLowStock] = useState(false);

  useEffect(() => {
    const initial: Record<string, Record<SizeCode, number>> = {};
    for (const p of products) {
      initial[p.id] = {
        PP: p.stockBySize?.PP ?? 0,
        P: p.stockBySize?.P ?? 0,
        M: p.stockBySize?.M ?? 0,
        G: p.stockBySize?.G ?? 0,
        GG: p.stockBySize?.GG ?? 0,
      };
    }
    setDrafts(initial);
    setDirtyIds({});
  }, [products]);

  const adjustCell = (productId: string, size: SizeCode, nextVal: number) => {
    const clean = Math.max(0, Math.floor(nextVal));
    setDrafts((prev) => ({
      ...prev,
      [productId]: {
        ...(prev[productId] || { PP: 0, P: 0, M: 0, G: 0, GG: 0 }),
        [size]: clean,
      },
    }));
    setDirtyIds((prev) => ({ ...prev, [productId]: true }));
  };

  const handleSaveRow = async (productId: string) => {
    const row = drafts[productId];
    if (!row) return;
    setSavingId(productId);
    try {
      await onSaveInventory(productId, row);
      setDirtyIds((prev) => ({ ...prev, [productId]: false }));
    } finally {
      setSavingId(null);
    }
  };

  const filteredProducts = products.filter((p) => {
    if (query.trim()) {
      const match = p.name.toLowerCase().includes(query.trim().toLowerCase());
      if (!match) return false;
    }
    if (onlyLowStock) {
      const row = drafts[p.id] || p.stockBySize;
      if (!row) return false;
      return ALL_SIZES.some((sz) => (row[sz] ?? 0) <= 2);
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {/* Filter Toolbar */}
      <div className="bg-white p-4 rounded-2xl border border-[#E6DDD0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#6E655F] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filtrar peça para ajuste de grade..."
            className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6DDD0] text-xs sm:text-sm outline-none focus:border-[#9E533E]"
          />
        </div>

        <label className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-[#1B1715] cursor-pointer">
          <input
            type="checkbox"
            checked={onlyLowStock}
            onChange={(e) => setOnlyLowStock(e.target.checked)}
            className="w-4 h-4 accent-[#9E533E]"
          />
          <span>Mostrar apenas grade baixa ou esgotada (≤ 2 un.)</span>
        </label>
      </div>

      {/* Desktop & Tablet Landscape Inline Matrix Table */}
      <div className="hidden md:block bg-white rounded-2xl border border-[#E6DDD0] overflow-x-auto">
        <table className="w-full text-left text-xs border-collapse">
          <thead>
            <tr className="border-b border-[#E6DDD0] bg-[#FAF7F2] text-[#6E655F] uppercase tracking-wider text-[11px]">
              <th className="py-3.5 px-4">Peça</th>
              {ALL_SIZES.map((sz) => (
                <th key={sz} className="py-3.5 px-2 text-center">
                  Tam {sz}
                </th>
              ))}
              <th className="py-3.5 px-3 text-center">Total</th>
              <th className="py-3.5 px-4 text-right">Ação</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#F3EDE4]">
            {filteredProducts.map((prod) => {
              const row = drafts[prod.id] || {
                PP: 0,
                P: 0,
                M: 0,
                G: 0,
                GG: 0,
              };
              const total = ALL_SIZES.reduce((acc, s) => acc + (row[s] ?? 0), 0);
              const isDirty = Boolean(dirtyIds[prod.id]);

              return (
                <tr key={prod.id} className="hover:bg-[#FAF7F2]/60">
                  <td className="py-3 px-4">
                    <div className="flex items-center gap-3">
                      <img
                        src={prod.image}
                        alt={prod.name}
                        className="w-10 h-13 rounded-lg object-cover object-top shrink-0"
                      />
                      <div className="min-w-0 max-w-[220px]">
                        <p className="font-semibold text-[#1B1715] truncate">
                          {prod.name}
                        </p>
                        <p className="text-[11px] text-[#6E655F]">
                          {prod.categoryLabel}
                        </p>
                      </div>
                    </div>
                  </td>

                  {ALL_SIZES.map((sz) => {
                    const val = row[sz] ?? 0;
                    return (
                      <td key={sz} className="py-3 px-2 text-center">
                        <div className="inline-flex items-center rounded-xl border border-[#E6DDD0] bg-[#FAF7F2] p-0.5">
                          <button
                            type="button"
                            onClick={() => adjustCell(prod.id, sz, val - 1)}
                            className="w-6 h-7 flex items-center justify-center text-[#6E655F] hover:text-[#1B1715]"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <input
                            type="number"
                            min={0}
                            value={val}
                            onChange={(e) =>
                              adjustCell(prod.id, sz, Number(e.target.value))
                            }
                            className={`w-10 text-center font-bold text-xs bg-transparent outline-none ${
                              val === 0
                                ? 'text-red-600'
                                : val <= 2
                                ? 'text-amber-700'
                                : 'text-[#1B1715]'
                            }`}
                          />
                          <button
                            type="button"
                            onClick={() => adjustCell(prod.id, sz, val + 1)}
                            className="w-6 h-7 flex items-center justify-center text-[#6E655F] hover:text-[#1B1715]"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </td>
                    );
                  })}

                  <td className="py-3 px-3 text-center font-bold text-sm text-[#1B1715]">
                    {total}
                  </td>

                  <td className="py-3 px-4 text-right">
                    <button
                      type="button"
                      disabled={!isDirty || savingId === prod.id}
                      onClick={() => void handleSaveRow(prod.id)}
                      className={`px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 transition-all ${
                        isDirty
                          ? 'bg-[#1B1715] hover:bg-[#2D6A4F] text-white shadow-xs'
                          : 'bg-[#F3EDE4] text-[#6E655F] opacity-60 cursor-default'
                      }`}
                    >
                      <Save className="w-3.5 h-3.5" />
                      <span>
                        {savingId === prod.id
                          ? 'Salvando...'
                          : isDirty
                          ? 'Salvar'
                          : 'Salvo'}
                      </span>
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Smartphone Stacked Touch Cards (< 768px) */}
      <div className="md:hidden space-y-3">
        {filteredProducts.map((prod) => {
          const row = drafts[prod.id] || { PP: 0, P: 0, M: 0, G: 0, GG: 0 };
          const isDirty = Boolean(dirtyIds[prod.id]);
          return (
            <div
              key={prod.id}
              className="bg-white rounded-2xl border border-[#E6DDD0] p-4 space-y-3"
            >
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0">
                  <img
                    src={prod.image}
                    alt={prod.name}
                    className="w-12 h-15 rounded-xl object-cover object-top shrink-0"
                  />
                  <div className="min-w-0">
                    <h3 className="text-xs font-semibold text-[#1B1715] line-clamp-2">
                      {prod.name}
                    </h3>
                    <p className="text-[11px] text-[#6E655F]">
                      {prod.categoryLabel}
                    </p>
                  </div>
                </div>

                {isDirty && (
                  <button
                    type="button"
                    onClick={() => void handleSaveRow(prod.id)}
                    className="px-3 py-2 rounded-xl bg-[#2D6A4F] text-white text-xs font-semibold shrink-0"
                  >
                    Salvar
                  </button>
                )}
              </div>

              <div className="grid grid-cols-5 gap-1.5">
                {ALL_SIZES.map((sz) => {
                  const val = row[sz] ?? 0;
                  return (
                    <div
                      key={sz}
                      className={`p-2 rounded-xl border text-center ${
                        val === 0
                          ? 'bg-red-50/70 border-red-200'
                          : val <= 2
                          ? 'bg-amber-50/70 border-amber-200'
                          : 'bg-[#FAF7F2] border-[#E6DDD0]'
                      }`}
                    >
                      <span className="text-[10px] font-bold text-[#6E655F] block">
                        {sz}
                      </span>
                      <span className="text-sm font-bold text-[#1B1715] block my-1">
                        {val}
                      </span>
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => adjustCell(prod.id, sz, val - 1)}
                          className="w-6 h-6 rounded bg-white border border-[#E6DDD0] flex items-center justify-center text-xs font-bold"
                        >
                          -
                        </button>
                        <button
                          type="button"
                          onClick={() => adjustCell(prod.id, sz, val + 1)}
                          className="w-6 h-6 rounded bg-white border border-[#E6DDD0] flex items-center justify-center text-xs font-bold"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>

      {/* Customer Waitlist ("Avise-me Quando Chegar") */}
      <div className="bg-white rounded-2xl border border-[#E6DDD0] p-5 sm:p-6">
        <div className="flex items-center gap-2 mb-4">
          <BellRing className="w-5 h-5 text-[#9E533E]" />
          <div>
            <h3 className="font-editorial text-xl sm:text-2xl font-semibold text-[#1B1715]">
              Fila de Clientes &ldquo;Avise-me Quando Chegar&rdquo;
            </h3>
            <p className="text-xs text-[#6E655F]">
              Clientes aguardando reposição de tamanhos esgotados na vitrine
            </p>
          </div>
        </div>

        {restockRequests.length === 0 ? (
          <p className="text-xs text-[#6E655F]">
            Nenhuma solicitação de reposição registrada até o momento.
          </p>
        ) : (
          <div className="space-y-2.5">
            {restockRequests.map((req) => {
              const digits = req.customerContact.replace(/\D/g, '');
              const waHref =
                digits.length >= 10
                  ? `https://wa.me/55${digits}?text=${encodeURIComponent(
                      `Olá! Ótima notícia da VC Closet: a peça "${req.productName}" no tamanho ${req.size} acabou de voltar ao nosso estoque!`
                    )}`
                  : undefined;

              return (
                <div
                  key={req.id}
                  className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                    req.notified
                      ? 'bg-[#FAF7F2] border-[#E6DDD0] opacity-65'
                      : 'bg-amber-50/50 border-amber-200'
                  }`}
                >
                  <div>
                    <p className="text-xs sm:text-sm font-semibold text-[#1B1715]">
                      {req.productName} •{' '}
                      <span className="text-[#9E533E]">Tam {req.size}</span>
                    </p>
                    <p className="text-xs text-[#6E655F] mt-0.5">
                      Contato: <strong>{req.customerContact}</strong>
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    {waHref && (
                      <a
                        href={waHref}
                        target="_blank"
                        rel="noreferrer"
                        className="px-3 py-2 rounded-xl bg-[#2D6A4F] text-white text-xs font-semibold inline-flex items-center gap-1.5"
                      >
                        <MessageCircle className="w-3.5 h-3.5" />
                        <span>Avisar no WhatsApp</span>
                      </a>
                    )}
                    {!req.notified ? (
                      <button
                        type="button"
                        onClick={() => void onMarkRestockNotified(req.id)}
                        className="px-3 py-2 rounded-xl bg-white border border-[#E6DDD0] hover:border-[#1B1715] text-xs font-semibold text-[#1B1715] inline-flex items-center gap-1"
                      >
                        <Check className="w-3.5 h-3.5 text-[#2D6A4F]" />
                        <span>Marcar Avisada</span>
                      </button>
                    ) : (
                      <span className="text-xs font-semibold text-[#2D6A4F]">
                        ✓ Já avisada
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
