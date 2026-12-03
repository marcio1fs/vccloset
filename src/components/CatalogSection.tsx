import React, { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  Columns3,
  Grid2x2,
  Heart,
  RotateCcw,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import { CATEGORIES } from '../data/catalog';
import { useShop } from '../context/ShopContext';
import { CategorySlug, SizeCode, SortOption } from '../types/shop';
import { ProductCard } from './ProductCard';

interface CatalogSectionProps {
  selectedCategory: CategorySlug;
  onSelectCategory: (cat: CategorySlug) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  showOnlyFavorites: boolean;
  onToggleFavoritesView: () => void;
}

export const CatalogSection: React.FC<CatalogSectionProps> = ({
  selectedCategory,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  showOnlyFavorites,
  onToggleFavoritesView,
}) => {
  const { products, wishlistIds, recommendedSize } = useShop();

  const [sortBy, setSortBy] = useState<SortOption>('destaques');
  const [selectedSizes, setSelectedSizes] = useState<SizeCode[]>([]);
  const [maxPrice, setMaxPrice] = useState<number>(700);
  const [onlyOffers, setOnlyOffers] = useState<boolean>(false);
  const [isFilterDrawerOpen, setIsFilterDrawerOpen] = useState<boolean>(false);
  const [desktopCols, setDesktopCols] = useState<3 | 4>(4);

  const toggleSizeFilter = (size: SizeCode) => {
    setSelectedSizes((prev) =>
      prev.includes(size) ? prev.filter((s) => s !== size) : [...prev, size]
    );
  };

  const resetAllFilters = () => {
    onSelectCategory('todos');
    onSearchChange('');
    if (showOnlyFavorites) onToggleFavoritesView();
    setSelectedSizes([]);
    setMaxPrice(700);
    setOnlyOffers(false);
    setSortBy('destaques');
  };

  const activeFilterCount =
    selectedSizes.length +
    (maxPrice < 700 ? 1 : 0) +
    (onlyOffers ? 1 : 0) +
    (showOnlyFavorites ? 1 : 0);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = products.filter((p) => {
      if (showOnlyFavorites && !wishlistIds.includes(p.id)) return false;
      if (selectedCategory !== 'todos' && p.category !== selectedCategory) {
        return false;
      }
      if (q) {
        const haystack =
          `${p.name} ${p.subtitle} ${p.categoryLabel} ${p.fabric} ${p.colors
            .map((c) => c.name)
            .join(' ')}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      if (selectedSizes.length > 0) {
        const hasAnySelectedSize = selectedSizes.some(
          (sz) => p.sizes.includes(sz) && !p.outOfStockSizes?.includes(sz)
        );
        if (!hasAnySelectedSize) return false;
      }
      if (p.price > maxPrice) return false;
      if (onlyOffers && !p.originalPrice) return false;
      return true;
    });

    const sorted = [...list];
    switch (sortBy) {
      case 'menor-preco':
        sorted.sort((a, b) => a.price - b.price);
        break;
      case 'maior-preco':
        sorted.sort((a, b) => b.price - a.price);
        break;
      case 'melhor-avaliados':
        sorted.sort((a, b) => b.rating - a.rating || b.reviewCount - a.reviewCount);
        break;
      case 'lancamentos':
        sorted.sort((a, b) => Number(Boolean(b.isNew)) - Number(Boolean(a.isNew)));
        break;
      default:
        sorted.sort(
          (a, b) =>
            Number(Boolean(b.isBestSeller)) - Number(Boolean(a.isBestSeller))
        );
    }

    return sorted;
  }, [
    products,
    showOnlyFavorites,
    wishlistIds,
    selectedCategory,
    searchQuery,
    selectedSizes,
    maxPrice,
    onlyOffers,
    sortBy,
  ]);

  return (
    <section
      id="colecao"
      className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16 scroll-mt-20"
    >
      {/* Section Heading */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-6 sm:mb-8">
        <div>
          <span className="text-[11px] uppercase tracking-[0.24em] text-[#9E533E] font-semibold block mb-1.5">
            {showOnlyFavorites ? 'Sua Curadoria Pessoal' : 'Curadoria Autoral'}
          </span>
          <h2 className="font-editorial text-3xl sm:text-4xl lg:text-[42px] font-medium text-[#1B1715] leading-tight">
            {showOnlyFavorites
              ? 'Minhas Peças Favoritas'
              : CATEGORIES.find((c) => c.slug === selectedCategory)?.label ||
                'Toda a Coleção'}
          </h2>
        </div>

        <p className="text-xs sm:text-sm text-[#6E655F]">
          Exibindo <strong className="text-[#1B1715]">{filteredProducts.length}</strong>{' '}
          {filteredProducts.length === 1 ? 'peça exclusiva' : 'peças exclusivas'}
          {recommendedSize && (
            <span className="ml-2 inline-flex items-center px-2.5 py-0.5 rounded-full bg-[#F3EDE4] text-[#9E533E] font-medium text-xs">
              Seu tamanho: {recommendedSize}
            </span>
          )}
        </p>
      </div>

      {/* Swipeable Category Pills (Mobile, Tablet & Desktop) */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar pb-2 -mx-4 px-4 sm:mx-0 sm:px-0 mb-5">
        {CATEGORIES.map((cat) => {
          const active = !showOnlyFavorites && selectedCategory === cat.slug;
          return (
            <button
              key={cat.slug}
              type="button"
              onClick={() => {
                if (showOnlyFavorites) onToggleFavoritesView();
                onSelectCategory(cat.slug);
              }}
              className={`shrink-0 px-4 py-2.5 rounded-full text-xs sm:text-sm font-medium transition-all min-h-[40px] ${
                active
                  ? 'bg-[#1B1715] text-[#FAF7F2] shadow-xs'
                  : 'bg-white hover:bg-[#F3EDE4] text-[#1B1715] border border-[#E6DDD0]'
              }`}
            >
              {cat.label}
            </button>
          );
        })}

        <button
          type="button"
          onClick={onToggleFavoritesView}
          className={`shrink-0 inline-flex items-center gap-1.5 px-4 py-2.5 rounded-full text-xs sm:text-sm font-medium transition-all min-h-[40px] ${
            showOnlyFavorites
              ? 'bg-[#9E533E] text-white shadow-xs'
              : 'bg-white hover:bg-[#F3EDE4] text-[#1B1715] border border-[#E6DDD0]'
          }`}
        >
          <Heart
            className={`w-3.5 h-3.5 ${
              showOnlyFavorites ? 'fill-white text-white' : 'text-[#9E533E]'
            }`}
          />
          <span>Favoritos ({wishlistIds.length})</span>
        </button>
      </div>

      {/* Filter & Sort Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 py-3 px-3.5 sm:px-4 rounded-2xl bg-white border border-[#E6DDD0] mb-6 sm:mb-8">
        <div className="flex items-center gap-2 sm:gap-3 flex-wrap">
          <button
            type="button"
            onClick={() => setIsFilterDrawerOpen(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-[#F3EDE4] hover:bg-[#E6DDD0] text-xs sm:text-sm font-semibold text-[#1B1715] transition-colors min-h-[40px]"
          >
            <SlidersHorizontal className="w-4 h-4 text-[#9E533E]" />
            <span>Filtros</span>
            {activeFilterCount > 0 && (
              <span className="w-5 h-5 rounded-full bg-[#9E533E] text-white text-[11px] flex items-center justify-center">
                {activeFilterCount}
              </span>
            )}
          </button>

          {/* Desktop Quick Size Pills */}
          <div className="hidden md:flex items-center gap-1.5 pl-2 border-l border-[#E6DDD0]">
            <span className="text-xs text-[#6E655F] mr-1">Tamanho:</span>
            {(['PP', 'P', 'M', 'G', 'GG'] as SizeCode[]).map((sz) => {
              const selected = selectedSizes.includes(sz);
              return (
                <button
                  key={sz}
                  type="button"
                  onClick={() => toggleSizeFilter(sz)}
                  className={`w-8 h-8 rounded-lg text-xs font-semibold transition-colors ${
                    selected
                      ? 'bg-[#9E533E] text-white'
                      : 'bg-[#FAF7F2] hover:bg-[#F3EDE4] text-[#1B1715] border border-[#E6DDD0]'
                  }`}
                >
                  {sz}
                </button>
              );
            })}
          </div>

          {activeFilterCount > 0 && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#9E533E] hover:underline px-2 py-1"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Limpar</span>
            </button>
          )}
        </div>

        {/* Right: Sort Select + Desktop Column Switcher */}
        <div className="flex items-center gap-3 ml-auto">
          <div className="relative flex items-center">
            <ArrowUpDown className="w-3.5 h-3.5 text-[#6E655F] absolute left-3 pointer-events-none" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Ordenar produtos"
              className="pl-8 pr-7 py-2 rounded-xl bg-[#FAF7F2] border border-[#E6DDD0] text-xs sm:text-sm font-medium text-[#1B1715] outline-none focus:border-[#9E533E] min-h-[40px]"
            >
              <option value="destaques">Ordenar: Destaques</option>
              <option value="lancamentos">Mais Recentes</option>
              <option value="menor-preco">Menor Preço</option>
              <option value="maior-preco">Maior Preço</option>
              <option value="melhor-avaliados">Melhor Avaliados</option>
            </select>
          </div>

          {/* Desktop Grid Density Toggle */}
          <div className="hidden lg:flex items-center bg-[#FAF7F2] p-1 rounded-xl border border-[#E6DDD0]">
            <button
              type="button"
              onClick={() => setDesktopCols(3)}
              title="Visualização editorial (3 colunas)"
              className={`p-1.5 rounded-lg transition-colors ${
                desktopCols === 3
                  ? 'bg-white text-[#1B1715] shadow-2xs'
                  : 'text-[#6E655F] hover:text-[#1B1715]'
              }`}
            >
              <Columns3 className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setDesktopCols(4)}
              title="Visualização vitrine (4 colunas)"
              className={`p-1.5 rounded-lg transition-colors ${
                desktopCols === 4
                  ? 'bg-white text-[#1B1715] shadow-2xs'
                  : 'text-[#6E655F] hover:text-[#1B1715]'
              }`}
            >
              <Grid2x2 className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Product Responsive Grid:
          - Smartphone: 2 columns (grid-cols-2 gap-3)
          - Tablet: 3 columns (md:grid-cols-3 gap-5)
          - Desktop: 3 or 4 columns (lg:grid-cols-4 gap-6) */}
      {filteredProducts.length > 0 ? (
        <div
          className={`grid grid-cols-2 md:grid-cols-3 ${
            desktopCols === 4 ? 'lg:grid-cols-4' : 'lg:grid-cols-3'
          } gap-3 sm:gap-5 lg:gap-6`}
        >
          {filteredProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      ) : (
        <div className="bg-white rounded-3xl border border-[#E6DDD0] p-8 sm:p-12 text-center max-w-lg mx-auto my-8">
          <p className="font-editorial text-2xl sm:text-3xl text-[#1B1715] mb-2">
            Nenhuma peça encontrada com esses filtros
          </p>
          <p className="text-sm text-[#6E655F] mb-6">
            Experimente remover algum filtro de tamanho ou faixa de preço para
            explorar toda a coleção VC Closet.
          </p>
          <button
            type="button"
            onClick={resetAllFilters}
            className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#1B1715] text-white text-sm font-medium hover:bg-[#9E533E] transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Limpar todos os filtros</span>
          </button>
        </div>
      )}

      {/* Slide-over / Bottom-sheet Filter Drawer */}
      {isFilterDrawerOpen && (
        <div
          className="fixed inset-0 z-50 flex justify-end"
          role="dialog"
          aria-modal="true"
          aria-label="Filtros da coleção"
        >
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
            onClick={() => setIsFilterDrawerOpen(false)}
          />
          <div className="relative w-full sm:max-w-md bg-[#FAF7F2] h-full shadow-2xl flex flex-col justify-between z-10 animate-slide-right">
            <div className="p-5 sm:p-6 overflow-y-auto">
              <div className="flex items-center justify-between pb-4 border-b border-[#E6DDD0]">
                <div>
                  <h3 className="font-editorial text-2xl font-semibold text-[#1B1715]">
                    Refinar Busca
                  </h3>
                  <p className="text-xs text-[#6E655F]">
                    Personalize sua vitrine por tamanho e valor
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setIsFilterDrawerOpen(false)}
                  className="w-10 h-10 rounded-full bg-[#F3EDE4] flex items-center justify-center text-[#1B1715]"
                  aria-label="Fechar filtros"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Sizes */}
              <div className="mt-6">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#1B1715] mb-3">
                  Tamanhos Disponíveis
                </p>
                <div className="grid grid-cols-5 gap-2">
                  {(['PP', 'P', 'M', 'G', 'GG'] as SizeCode[]).map((sz) => {
                    const active = selectedSizes.includes(sz);
                    return (
                      <button
                        key={sz}
                        type="button"
                        onClick={() => toggleSizeFilter(sz)}
                        className={`py-3 rounded-xl text-sm font-semibold transition-all ${
                          active
                            ? 'bg-[#1B1715] text-white shadow-xs'
                            : 'bg-white border border-[#E6DDD0] text-[#1B1715] hover:border-[#9E533E]'
                        }`}
                      >
                        {sz}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Price Range Slider */}
              <div className="mt-7">
                <div className="flex items-center justify-between mb-2">
                  <label
                    htmlFor="price-range"
                    className="text-xs font-semibold uppercase tracking-wider text-[#1B1715]"
                  >
                    Preço Máximo
                  </label>
                  <span className="text-sm font-bold text-[#9E533E]">
                    Até R$ {maxPrice}
                  </span>
                </div>
                <input
                  id="price-range"
                  type="range"
                  min={300}
                  max={700}
                  step={20}
                  value={maxPrice}
                  onChange={(e) => setMaxPrice(Number(e.target.value))}
                  className="w-full accent-[#9E533E] h-2 bg-[#E6DDD0] rounded-lg cursor-pointer"
                />
                <div className="flex justify-between text-[11px] text-[#6E655F] mt-1">
                  <span>R$ 300</span>
                  <span>R$ 500</span>
                  <span>R$ 700</span>
                </div>
              </div>

              {/* Offers Toggle */}
              <div className="mt-7 pt-5 border-t border-[#E6DDD0]">
                <label className="flex items-center justify-between cursor-pointer py-2">
                  <div>
                    <p className="text-sm font-semibold text-[#1B1715]">
                      Apenas Peças em Oferta
                    </p>
                    <p className="text-xs text-[#6E655F]">
                      Mostrar itens com desconto especial ativo
                    </p>
                  </div>
                  <input
                    type="checkbox"
                    checked={onlyOffers}
                    onChange={(e) => setOnlyOffers(e.target.checked)}
                    className="w-5 h-5 accent-[#9E533E] rounded"
                  />
                </label>
              </div>
            </div>

            <div className="p-5 bg-white border-t border-[#E6DDD0] flex items-center gap-3 pb-safe">
              <button
                type="button"
                onClick={resetAllFilters}
                className="px-4 py-3.5 rounded-full border border-[#E6DDD0] text-xs font-semibold text-[#1B1715] hover:bg-[#F3EDE4] transition-colors"
              >
                Limpar
              </button>
              <button
                type="button"
                onClick={() => setIsFilterDrawerOpen(false)}
                className="flex-1 py-3.5 px-6 rounded-full bg-[#1B1715] hover:bg-[#9E533E] text-white text-sm font-semibold transition-colors"
              >
                Ver {filteredProducts.length}{' '}
                {filteredProducts.length === 1 ? 'peça' : 'peças'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
