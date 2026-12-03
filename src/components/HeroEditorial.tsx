import React from 'react';
import {
  ArrowRight,
  CreditCard,
  RefreshCw,
  Ruler,
  ShieldCheck,
  Sparkles,
  Truck,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { formatBRL, getPixPrice } from '../utils/formatters';

export const HeroEditorial: React.FC = () => {
  const { products, setActiveProduct, setIsFittingRoomOpen, recommendedSize } = useShop();
  const featuredHeroProduct =
    products.find((p) => p.id === 'vc-02') || products[0];

  return (
    <section id="topo" className="relative overflow-hidden">
      {/* Main Hero Container */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-8 lg:pt-10 pb-8 sm:pb-12">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-8 lg:gap-10 items-center">
          {/* Editorial Copy Column (Order 2 on Mobile so visual impact comes first, Order 1 on Desktop) */}
          <div className="order-2 lg:order-1 lg:col-span-5 flex flex-col items-start">
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#F3EDE4] border border-[#E6DDD0] text-[11px] uppercase tracking-[0.22em] text-[#9E533E] font-semibold mb-4 sm:mb-5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Coleção Cápsula • Solare &apos;26</span>
            </div>

            <h1 className="font-editorial text-[36px] sm:text-5xl xl:text-[58px] leading-[1.06] font-medium text-[#1B1715] tracking-tight">
              A leveza do linho encontra o{' '}
              <span className="italic font-normal text-[#9E533E]">
                corte de atelier.
              </span>
            </h1>

            <p className="mt-4 sm:mt-5 text-sm sm:text-base text-[#6E655F] leading-relaxed max-w-xl">
              Peças autorais desenhadas para o clima brasileiro: alfaiataria
              respirável, seda luminosa e vestidos com caimento fluido que
              acompanham você do trabalho aos momentos especiais.
            </p>

            {/* Responsive CTAs */}
            <div className="mt-6 sm:mt-8 w-full sm:w-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <a
                href="#colecao"
                className="inline-flex items-center justify-center gap-2.5 px-7 py-4 rounded-full bg-[#1B1715] hover:bg-[#9E533E] text-[#FAF7F2] text-sm font-medium tracking-wide transition-all shadow-sm min-h-[48px]"
              >
                <span>Explorar Coleção</span>
                <ArrowRight className="w-4 h-4" />
              </a>

              <button
                type="button"
                onClick={() => setIsFittingRoomOpen(true)}
                className="inline-flex items-center justify-center gap-2 px-6 py-4 rounded-full bg-white hover:bg-[#F3EDE4] text-[#1B1715] border border-[#E6DDD0] text-sm font-medium transition-colors min-h-[48px]"
              >
                <Ruler className="w-4 h-4 text-[#9E533E]" />
                <span>
                  {recommendedSize
                    ? `Meu Tamanho: ${recommendedSize}`
                    : 'Descobrir Meu Tamanho'}
                </span>
              </button>
            </div>

            {/* Social Proof Summary */}
            <div className="mt-7 pt-6 border-t border-[#E6DDD0] w-full grid grid-cols-3 gap-4">
              <div>
                <p className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1B1715]">
                  4.9/5
                </p>
                <p className="text-[11px] sm:text-xs text-[#6E655F]">
                  +2.400 clientes satisfeitas
                </p>
              </div>
              <div>
                <p className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1B1715]">
                  100%
                </p>
                <p className="text-[11px] sm:text-xs text-[#6E655F]">
                  Tecidos nobres selecionados
                </p>
              </div>
              <div>
                <p className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1B1715]">
                  24h
                </p>
                <p className="text-[11px] sm:text-xs text-[#6E655F]">
                  Envio ágil com seguro
                </p>
              </div>
            </div>
          </div>

          {/* Editorial Hero Image Column (Order 1 on Mobile, Order 2 on Desktop) */}
          <div className="order-1 lg:order-2 lg:col-span-7 relative">
            <div className="relative rounded-2xl sm:rounded-3xl overflow-hidden bg-[#EFE8DC] shadow-[0_20px_50px_rgba(27,23,21,0.09)] aspect-[16/11] sm:aspect-[16/10]">
              <img
                src="/images/hero-editorial.jpg"
                alt="Editorial VC Closet — Modelo vestindo conjunto de alfaiataria em linho off-white e blusa terracota"
                className="w-full h-full object-cover object-top transition-transform duration-700 hover:scale-[1.02]"
                fetchPriority="high"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-black/35 via-transparent to-transparent pointer-events-none sm:hidden" />

              {/* Floating Shoppable Featured Piece Card */}
              {featuredHeroProduct && (
              <button
                type="button"
                onClick={() => setActiveProduct(featuredHeroProduct)}
                className="group absolute bottom-3 left-3 right-3 sm:right-auto sm:bottom-5 sm:left-5 sm:max-w-xs bg-[#FAF7F2]/95 backdrop-blur-md p-2.5 sm:p-3 rounded-2xl border border-white/60 shadow-lg flex items-center gap-3 text-left hover:bg-white transition-all"
              >
                <img
                  src={featuredHeroProduct.image}
                  alt={featuredHeroProduct.name}
                  className="w-12 h-14 sm:w-14 sm:h-16 rounded-xl object-cover object-top shrink-0"
                />
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-[#9E533E] block">
                    Destaque da Campanha
                  </span>
                  <p className="text-xs sm:text-sm font-semibold text-[#1B1715] truncate group-hover:text-[#9E533E] transition-colors">
                    {featuredHeroProduct.name}
                  </p>
                  <p className="text-xs text-[#2D6A4F] font-semibold mt-0.5">
                    {formatBRL(getPixPrice(featuredHeroProduct.price))} no PIX
                  </p>
                </div>
                <span className="w-8 h-8 rounded-full bg-[#1B1715] text-white flex items-center justify-center shrink-0 group-hover:bg-[#9E533E] transition-colors">
                  <ArrowRight className="w-3.5 h-3.5" />
                </span>
              </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Responsive Benefits Strip (2x2 on Smartphone, 4 cols on Tablet/Desktop) */}
      <div className="border-y border-[#E6DDD0] bg-[#F3EDE4]/65">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 sm:py-5">
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
            <div className="flex items-start sm:items-center gap-2.5 sm:gap-3.5">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white border border-[#E6DDD0] flex items-center justify-center text-[#9E533E] shrink-0">
                <ShieldCheck className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div>
                <p className="text-xs sm:text-sm font-semibold text-[#1B1715]">
                  5% OFF no PIX
                </p>
                <p className="text-[11px] sm:text-xs text-[#6E655F]">
                  Desconto imediato no checkout
                </p>
              </div>
            </div>

            <div className="flex items-start sm:items-center gap-2.5 sm:gap-3.5">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white border border-[#E6DDD0] flex items-center justify-center text-[#9E533E] shrink-0">
                <CreditCard className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div>
                <p className="text-xs sm:text-sm font-semibold text-[#1B1715]">
                  Até 6x Sem Juros
                </p>
                <p className="text-[11px] sm:text-xs text-[#6E655F]">
                  Em todos os cartões de crédito
                </p>
              </div>
            </div>

            <div className="flex items-start sm:items-center gap-2.5 sm:gap-3.5">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white border border-[#E6DDD0] flex items-center justify-center text-[#9E533E] shrink-0">
                <Truck className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div>
                <p className="text-xs sm:text-sm font-semibold text-[#1B1715]">
                  Frete Grátis Brasil
                </p>
                <p className="text-[11px] sm:text-xs text-[#6E655F]">
                  Nas compras acima de R$ 399
                </p>
              </div>
            </div>

            <div className="flex items-start sm:items-center gap-2.5 sm:gap-3.5">
              <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white border border-[#E6DDD0] flex items-center justify-center text-[#9E533E] shrink-0">
                <RefreshCw className="w-4 h-4 sm:w-5 sm:h-5" />
              </div>
              <div>
                <p className="text-xs sm:text-sm font-semibold text-[#1B1715]">
                  1ª Troca Grátis
                </p>
                <p className="text-[11px] sm:text-xs text-[#6E655F]">
                  Até 30 dias com logística reversa
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
