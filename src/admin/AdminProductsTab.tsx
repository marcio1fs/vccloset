import React, { useMemo, useState } from 'react';
import {
  Eye,
  EyeOff,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { CATEGORIES } from '../data/catalog';
import { ALL_SIZES, CategorySlug, Product } from '../types/shop';
import { formatBRL, getPixPrice } from '../utils/formatters';

interface AdminProductsTabProps {
  products: Product[];
  onOpenCreate: () => void;
  onOpenEdit: (product: Product) => void;
  onToggleActive: (productId: string) => Promise<void>;
  onDeleteProduct: (product: Product) => Promise<void>;
}

export const AdminProductsTab: React.FC<AdminProductsTabProps> = ({
  products,
  onOpenCreate,
  onOpenEdit,
  onToggleActive,
  onDeleteProduct,
}) => {
  const [query, setQuery] = useState('');
  const [catFilter, setCatFilter] = useState<CategorySlug>('todos');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (catFilter !== 'todos' && p.category !== catFilter) return false;
      if (q) {
        return `${p.name} ${p.categoryLabel} ${p.fabric}`
          .toLowerCase()
          .includes(q);
      }
      return true;
    });
  }, [products, query, catFilter]);

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-white p-4 rounded-2xl border border-[#E6DDD0]">
        <div className="flex flex-col sm:flex-row gap-2.5 flex-1">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-[#6E655F] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar peça por nome ou tecido..."
              className="w-full pl-10 pr-3 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6DDD0] text-xs sm:text-sm outline-none focus:border-[#9E533E]"
            />
          </div>

          <select
            value={catFilter}
            onChange={(e) => setCatFilter(e.target.value as CategorySlug)}
            className="px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6DDD0] text-xs sm:text-sm font-medium text-[#1B1715]"
          >
            {CATEGORIES.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        <button
          type="button"
          onClick={onOpenCreate}
          className="py-2.5 px-5 rounded-full bg-[#1B1715] hover:bg-[#9E533E] text-white text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors min-h-[42px]"
        >
          <Plus className="w-4 h-4" />
          <span>Cadastrar Nova Peça</span>
        </button>
      </div>

      {/* Responsive Product List (Cards on Mobile/Tablet, Clean Rows on Desktop) */}
      <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-1 gap-3.5">
        {filtered.map((prod) => {
          const totalStock = prod.totalStock ?? 0;
          return (
            <div
              key={prod.id}
              className={`bg-white rounded-2xl border p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4 transition-all ${
                prod.isActive === false
                  ? 'border-dashed border-[#C5A47E] opacity-75'
                  : 'border-[#E6DDD0]'
              }`}
            >
              <div className="flex items-start sm:items-center gap-3.5 min-w-0">
                <img
                  src={prod.image}
                  alt={prod.name}
                  className="w-16 h-20 sm:w-18 sm:h-22 rounded-xl object-cover object-top shrink-0 bg-[#EFE8DC]"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center flex-wrap gap-1.5 mb-1">
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-[#9E533E]">
                      {prod.categoryLabel}
                    </span>
                    {prod.isActive === false ? (
                      <span className="px-2 py-0.5 rounded-full bg-gray-200 text-gray-700 text-[10px] font-semibold">
                        Pausada na Vitrine
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full bg-[#EAF4EE] text-[#2D6A4F] text-[10px] font-semibold">
                        Ativa
                      </span>
                    )}
                    {prod.isNew && (
                      <span className="px-2 py-0.5 rounded-full bg-[#1B1715] text-white text-[10px]">
                        Novo
                      </span>
                    )}
                  </div>

                  <h3 className="text-sm sm:text-base font-semibold text-[#1B1715] truncate">
                    {prod.name}
                  </h3>

                  <div className="mt-1 flex items-baseline flex-wrap gap-x-2 text-xs">
                    <span className="font-bold text-[#1B1715]">
                      {formatBRL(prod.price)}
                    </span>
                    <span className="text-[#2D6A4F] font-semibold">
                      ({formatBRL(getPixPrice(prod.price))} no PIX)
                    </span>
                    {prod.originalPrice && (
                      <span className="text-[#6E655F] line-through">
                        {formatBRL(prod.originalPrice)}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Size Stock Pills + Actions */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between xl:justify-end gap-3 pt-3 xl:pt-0 border-t xl:border-t-0 border-[#F3EDE4]">
                <div className="flex items-center gap-1.5">
                  {ALL_SIZES.map((sz) => {
                    const qty = prod.stockBySize?.[sz] ?? 0;
                    return (
                      <div
                        key={sz}
                        className={`px-2 py-1 rounded-lg text-center min-w-[38px] border ${
                          qty === 0
                            ? 'bg-red-50 border-red-200 text-red-700'
                            : qty <= 2
                            ? 'bg-amber-50 border-amber-200 text-amber-900'
                            : 'bg-[#FAF7F2] border-[#E6DDD0] text-[#1B1715]'
                        }`}
                      >
                        <span className="block text-[9px] font-bold opacity-70">
                          {sz}
                        </span>
                        <span className="block text-xs font-bold">{qty}</span>
                      </div>
                    );
                  })}
                  <div className="pl-1.5 text-xs text-[#6E655F] hidden sm:block">
                    Total: <strong className="text-[#1B1715]">{totalStock}</strong>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-auto">
                  <button
                    type="button"
                    onClick={() => onOpenEdit(prod)}
                    className="px-3.5 py-2 rounded-xl bg-[#F3EDE4] hover:bg-[#1B1715] hover:text-white text-xs font-semibold text-[#1B1715] inline-flex items-center gap-1.5 transition-colors min-h-[38px]"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Editar</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => void onToggleActive(prod.id)}
                    title={
                      prod.isActive === false
                        ? 'Ativar peça na vitrine'
                        : 'Pausar peça na vitrine'
                    }
                    className="w-9 h-9 rounded-xl border border-[#E6DDD0] hover:bg-[#F3EDE4] flex items-center justify-center text-[#1B1715]"
                  >
                    {prod.isActive === false ? (
                      <Eye className="w-4 h-4 text-[#2D6A4F]" />
                    ) : (
                      <EyeOff className="w-4 h-4 text-[#6E655F]" />
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => void onDeleteProduct(prod)}
                    title="Excluir peça"
                    className="w-9 h-9 rounded-xl border border-[#E6DDD0] hover:bg-red-50 hover:border-red-200 flex items-center justify-center text-[#6E655F] hover:text-red-600"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
