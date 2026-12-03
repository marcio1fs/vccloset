import React, { useState } from 'react';
import { ArrowRight, Check, Plus, ShoppingBag, Sparkles } from 'lucide-react';
import { PRODUCTS } from '../data/catalog';
import { useShop } from '../context/ShopContext';
import { formatBRL, getPixPrice } from '../utils/formatters';

const LOOKBOOK_HOTSPOTS = [
  {
    id: 'spot-1',
    productId: 'vc-02',
    fallbackIndex: 1,
    xPercent: 34,
    yPercent: 46,
    label: 'Look 01 • Alfaiataria Linho',
  },
  {
    id: 'spot-2',
    productId: 'vc-06',
    fallbackIndex: 5,
    xPercent: 68,
    yPercent: 48,
    label: 'Look 02 • Macacão Olívia',
  },
  {
    id: 'spot-3',
    productId: 'vc-03',
    fallbackIndex: 2,
    xPercent: 50,
    yPercent: 76,
    label: 'Terceira Peça • Blazer Siena',
  },
];

export const LookbookEditorial: React.FC = () => {
  const { products, setActiveProduct, addToCart, recommendedSize } = useShop();
  const [activeSpotId, setActiveSpotId] = useState<string>('spot-1');

  const resolveSpotProduct = (productId: string, fallbackIndex: number) =>
    products.find((p) => p.id === productId) ||
    products[fallbackIndex] ||
    PRODUCTS[fallbackIndex];

  const lookProducts = LOOKBOOK_HOTSPOTS.map((s) =>
    resolveSpotProduct(s.productId, s.fallbackIndex)
  );
  const activeSpot =
    LOOKBOOK_HOTSPOTS.find((s) => s.id === activeSpotId) || LOOKBOOK_HOTSPOTS[0];
  const highlightedProduct = resolveSpotProduct(
    activeSpot.productId,
    activeSpot.fallbackIndex
  );

  const handleAddCompleteLook = () => {
    const defaultSize = recommendedSize || 'M';
    lookProducts.slice(0, 2).forEach((prod, index) => {
      const chosenSize =
        prod.sizes.includes(defaultSize) &&
        !prod.outOfStockSizes?.includes(defaultSize)
          ? defaultSize
          : prod.sizes.find((sz) => !prod.outOfStockSizes?.includes(sz)) || 'M';
      addToCart(prod, chosenSize, prod.colors[0], 1, index === 1);
    });
  };

  return (
    <section
      id="lookbook"
      className="bg-[#F3EDE4]/80 border-y border-[#E6DDD0] py-12 sm:py-20 scroll-mt-20"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8 sm:mb-12">
          <div>
            <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.24em] text-[#9E533E] font-semibold mb-2">
              <Sparkles className="w-3.5 h-3.5" />
              Editorial Shop the Look
            </span>
            <h2 className="font-editorial text-3xl sm:text-4xl lg:text-[44px] font-medium text-[#1B1715] leading-tight">
              Toque nos pontos para explorar o editorial
            </h2>
          </div>
          <p className="text-xs sm:text-sm text-[#6E655F] max-w-md">
            Combinações harmônicas pensadas por nossa consultoria de estilo para
            multiplicar seu guarda-roupa cápsula.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-10 items-stretch">
          {/* Interactive Hotspot Photo */}
          <div className="lg:col-span-7 relative rounded-2xl sm:rounded-3xl overflow-hidden bg-[#E6DDD0] shadow-md aspect-[4/3] sm:aspect-[16/11]">
            <img
              src="/images/lookbook-atelier.jpg"
              alt="Editorial VC Closet — Duas modelos em looks contemporâneos de linho e oliva"
              loading="lazy"
              className="w-full h-full object-cover object-top"
            />

            {LOOKBOOK_HOTSPOTS.map((spot, idx) => {
              const isSelected = spot.id === activeSpotId;
              return (
                <button
                  key={spot.id}
                  type="button"
                  onClick={() => setActiveSpotId(spot.id)}
                  style={{ left: `${spot.xPercent}%`, top: `${spot.yPercent}%` }}
                  aria-label={`Selecionar ${spot.label}`}
                  className={`-translate-x-1/2 -translate-y-1/2 absolute w-9 h-9 sm:w-10 sm:h-10 rounded-full flex items-center justify-center font-bold text-xs transition-all shadow-lg ${
                    isSelected
                      ? 'bg-[#9E533E] text-white scale-110 ring-4 ring-white/80'
                      : 'bg-white/95 text-[#1B1715] hover:scale-105 ring-2 ring-black/10'
                  }`}
                >
                  {isSelected ? <Check className="w-4 h-4" /> : idx + 1}
                </button>
              );
            })}

            <div className="absolute bottom-3 left-3 bg-[#1B1715]/80 backdrop-blur-xs text-[#FAF7F2] px-3 py-1.5 rounded-full text-[11px] font-medium">
              Toque nos números 1, 2 ou 3 na imagem
            </div>
          </div>

          {/* Right Panel: Highlighted Piece + Complete Look List */}
          <div className="lg:col-span-5 flex flex-col justify-between bg-white rounded-2xl sm:rounded-3xl border border-[#E6DDD0] p-5 sm:p-7 shadow-xs">
            <div>
              <span className="text-[11px] font-semibold uppercase tracking-widest text-[#9E533E]">
                {activeSpot.label}
              </span>

              <div className="mt-3 p-3.5 rounded-2xl bg-[#FAF7F2] border border-[#E6DDD0] flex items-center gap-4">
                <img
                  src={highlightedProduct.image}
                  alt={highlightedProduct.name}
                  className="w-20 h-24 sm:w-24 sm:h-28 rounded-xl object-cover object-top shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <h3 className="text-sm sm:text-base font-semibold text-[#1B1715] leading-snug">
                    {highlightedProduct.name}
                  </h3>
                  <p className="text-xs text-[#6E655F] line-clamp-2 mt-1">
                    {highlightedProduct.subtitle}
                  </p>
                  <div className="mt-2 flex items-center justify-between gap-2">
                    <span className="text-sm font-bold text-[#2D6A4F]">
                      {formatBRL(getPixPrice(highlightedProduct.price))} no PIX
                    </span>
                    <button
                      type="button"
                      onClick={() => setActiveProduct(highlightedProduct)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#9E533E] hover:underline"
                    >
                      <span>Ver peça</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              <div className="mt-5">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#6E655F] mb-2.5">
                  Peças desta produção:
                </p>
                <div className="space-y-2">
                  {LOOKBOOK_HOTSPOTS.map((spot, idx) => {
                    const p = resolveSpotProduct(
                      spot.productId,
                      spot.fallbackIndex
                    );
                    const selected = spot.id === activeSpotId;
                    return (
                      <div
                        key={spot.id}
                        onClick={() => setActiveSpotId(spot.id)}
                        className={`p-2.5 rounded-xl border flex items-center justify-between gap-3 cursor-pointer transition-colors ${
                          selected
                            ? 'border-[#9E533E] bg-[#9E533E]/5'
                            : 'border-[#E6DDD0] hover:bg-[#FAF7F2]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className={`w-5 h-5 rounded-full text-[11px] font-bold flex items-center justify-center shrink-0 ${
                              selected
                                ? 'bg-[#9E533E] text-white'
                                : 'bg-[#F3EDE4] text-[#1B1715]'
                            }`}
                          >
                            {idx + 1}
                          </span>
                          <span className="text-xs sm:text-sm font-medium text-[#1B1715] truncate">
                            {p.name}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setActiveProduct(p);
                          }}
                          className="w-8 h-8 rounded-lg bg-[#F3EDE4] hover:bg-[#1B1715] hover:text-white flex items-center justify-center text-[#1B1715] shrink-0 transition-colors"
                          title="Escolher tamanho"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={handleAddCompleteLook}
              className="mt-6 w-full py-4 px-5 rounded-full bg-[#1B1715] hover:bg-[#9E533E] text-[#FAF7F2] text-xs sm:text-sm font-semibold tracking-wide flex items-center justify-center gap-2 transition-colors shadow-xs"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>
                Adicionar Dupla Principal à Sacola (Tam {recommendedSize || 'M'})
              </span>
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
