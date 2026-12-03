import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Check,
  Copy,
  Heart,
  LayoutDashboard,
  Menu,
  Package,
  Ruler,
  Search,
  ShoppingBag,
  Sparkles,
  X,
  MessageCircle,
  ClipboardCheck,
  Home,
  LayoutGrid,
} from 'lucide-react';
import { CATEGORIES } from '../data/catalog';
import { useShop } from '../context/ShopContext';
import { CategorySlug } from '../types/shop';
import { buildWhatsAppStylistUrl, formatBRL } from '../utils/formatters';

interface HeaderProps {
  selectedCategory: CategorySlug;
  onSelectCategory: (cat: CategorySlug) => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  showOnlyFavorites: boolean;
  onToggleFavoritesView: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  selectedCategory,
  onSelectCategory,
  searchQuery,
  onSearchChange,
  showOnlyFavorites,
  onToggleFavoritesView,
}) => {
  const {
    cartCount,
    subtotalAfterDiscount,
    wishlistIds,
    recommendedSize,
    setIsCartOpen,
    isMobileMenuOpen,
    setIsMobileMenuOpen,
    setIsFittingRoomOpen,
    setIsAuditOpen,
    showToast,
  } = useShop();

  const [copiedCoupon, setCopiedCoupon] = useState(false);
  const [isSearchExpanded, setIsSearchExpanded] = useState(false);

  const handleCopyCoupon = () => {
    navigator.clipboard?.writeText('BEMVINDA10').catch(() => {});
    setCopiedCoupon(true);
    showToast('Cupom BEMVINDA10 copiado!', 'Use na sacola para 10% OFF na 1ª compra.');
    setTimeout(() => setCopiedCoupon(false), 2500);
  };

  const navigateToCatalog = (cat: CategorySlug) => {
    onSelectCategory(cat);
    if (showOnlyFavorites) onToggleFavoritesView();
    setIsMobileMenuOpen(false);
    const el = document.getElementById('colecao');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <>
      {/* Top Announcement Bar */}
      <div className="bg-[#1B1715] text-[#FAF7F2] text-[11px] sm:text-xs tracking-wide px-3 sm:px-6 py-2">
        <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
          <div className="flex items-center gap-2 overflow-hidden">
            <span className="inline-block w-1.5 h-1.5 rounded-full bg-[#C5A47E] shrink-0" />
            <p className="truncate">
              <strong className="font-semibold text-[#E8D2B5]">5% OFF no PIX</strong>
              <span className="mx-1.5 opacity-50">•</span>
              <span>Frete Grátis acima de R$ 399</span>
              <span className="hidden md:inline mx-1.5 opacity-50">•</span>
              <span className="hidden md:inline">Até 6x sem juros</span>
            </p>
          </div>

          <div className="flex items-center gap-2 sm:gap-3 shrink-0">
            <button
              type="button"
              onClick={handleCopyCoupon}
              className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-white/20 transition-colors px-2.5 py-1 rounded-full text-[11px] font-medium text-[#FAF7F2]"
              title="Copiar cupom de primeira compra"
            >
              <span>Cupom:</span>
              <strong className="text-[#E8D2B5] tracking-wider">BEMVINDA10</strong>
              {copiedCoupon ? (
                <Check className="w-3 h-3 text-emerald-400" />
              ) : (
                <Copy className="w-3 h-3 opacity-80" />
              )}
            </button>

            <Link
              to="/meus-pedidos"
              className="hidden sm:inline-flex items-center gap-1 text-[11px] text-[#E8D2B5] hover:text-white transition-colors font-medium"
              title="Consultar Meus Pedidos e Rastreamento"
            >
              <Package className="w-3.5 h-3.5" />
              <span>Meus Pedidos</span>
            </Link>

            <button
              type="button"
              onClick={() => setIsAuditOpen(true)}
              className="hidden md:inline-flex items-center gap-1 text-[11px] text-[#C5A47E] hover:text-white transition-colors font-medium"
              title="Abrir Relatório de Auditoria UX & Responsividade"
            >
              <ClipboardCheck className="w-3.5 h-3.5" />
              <span className="hidden lg:inline">Auditoria</span>
            </button>

            <Link
              to="/admin"
              className="inline-flex items-center gap-1.5 bg-[#9E533E] hover:bg-[#82402E] transition-colors px-2.5 py-1 rounded-full text-[11px] font-semibold text-white"
              title="Acessar Painel Administrativo Lojista"
            >
              <LayoutDashboard className="w-3 h-3" />
              <span>Admin</span>
            </Link>
          </div>
        </div>
      </div>

      {/* Main Sticky Header */}
      <header className="sticky top-0 z-40 bg-[#FAF7F2]/92 backdrop-blur-md border-b border-[#E6DDD0]/80 transition-all">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="h-16 sm:h-20 flex items-center justify-between gap-3">
            {/* Left: Mobile/Tablet Menu + Desktop Nav */}
            <div className="flex items-center gap-2 lg:gap-8">
              <button
                type="button"
                onClick={() => setIsMobileMenuOpen(true)}
                className="lg:hidden inline-flex items-center justify-center w-11 h-11 -ml-2 rounded-full text-[#1B1715] hover:bg-[#F3EDE4] transition-colors"
                aria-label="Abrir menu de navegação"
              >
                <Menu className="w-5 h-5" />
              </button>

              {/* Brand Logo */}
              <a
                href="#topo"
                onClick={() => {
                  if (showOnlyFavorites) onToggleFavoritesView();
                  onSelectCategory('todos');
                }}
                className="group flex flex-col items-start"
              >
                <span className="font-editorial text-2xl sm:text-[28px] font-semibold tracking-[0.18em] text-[#1B1715] leading-none">
                  VC CLOSET
                </span>
                <span className="text-[9px] sm:text-[10px] uppercase tracking-[0.28em] text-[#6E655F] mt-0.5">
                  Atelier Feminino
                </span>
              </a>

              {/* Desktop Navigation Links */}
              <nav
                className="hidden lg:flex items-center gap-6 xl:gap-7 ml-4"
                aria-label="Navegação Principal"
              >
                {CATEGORIES.slice(0, 5).map((cat) => {
                  const active = !showOnlyFavorites && selectedCategory === cat.slug;
                  return (
                    <button
                      key={cat.slug}
                      type="button"
                      onClick={() => navigateToCatalog(cat.slug)}
                      className={`relative py-2 text-[13px] tracking-wide transition-colors ${
                        active
                          ? 'text-[#9E533E] font-semibold'
                          : 'text-[#1B1715]/80 hover:text-[#1B1715] font-medium'
                      }`}
                    >
                      {cat.label}
                      {active && (
                        <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#9E533E] rounded-full" />
                      )}
                    </button>
                  );
                })}
                <a
                  href="#lookbook"
                  className="py-2 text-[13px] tracking-wide text-[#1B1715]/80 hover:text-[#1B1715] font-medium transition-colors"
                >
                  Lookbook
                </a>
              </nav>
            </div>

            {/* Right Actions */}
            <div className="flex items-center gap-1 sm:gap-2">
              {/* Provador Virtual Trigger (Tablet & Desktop) */}
              <button
                type="button"
                onClick={() => setIsFittingRoomOpen(true)}
                className="hidden md:inline-flex items-center gap-1.5 px-3 py-2 rounded-full text-xs font-medium bg-[#F3EDE4] hover:bg-[#E6DDD0] text-[#1B1715] transition-colors"
                title="Descubra seu tamanho ideal"
              >
                <Ruler className="w-3.5 h-3.5 text-[#9E533E]" />
                <span>
                  {recommendedSize ? `Meu Tam: ${recommendedSize}` : 'Provador'}
                </span>
              </button>

              {/* Search Toggle */}
              <button
                type="button"
                onClick={() => setIsSearchExpanded((prev) => !prev)}
                className={`inline-flex items-center justify-center w-10 h-10 sm:w-11 sm:h-11 rounded-full transition-colors ${
                  isSearchExpanded || searchQuery
                    ? 'bg-[#1B1715] text-[#FAF7F2]'
                    : 'text-[#1B1715] hover:bg-[#F3EDE4]'
                }`}
                aria-label="Buscar peças"
              >
                <Search className="w-[19px] h-[19px]" />
              </button>

              {/* Meus Pedidos Icon/Button (Tablet & Desktop + Mobile Header) */}
              <Link
                to="/meus-pedidos"
                className="inline-flex items-center justify-center sm:gap-1.5 w-10 h-10 sm:w-auto sm:px-3 sm:h-10 rounded-full text-xs font-medium text-[#1B1715] hover:bg-[#F3EDE4] transition-colors"
                title="Meus Pedidos & Rastreamento"
                aria-label="Meus Pedidos e Rastreamento"
              >
                <Package className="w-[18px] h-[18px] text-[#9E533E]" />
                <span className="hidden xl:inline">Meus Pedidos</span>
              </Link>

              {/* Wishlist Toggle (Hidden on smallest mobile since it's in Bottom Bar, visible sm+) */}
              <button
                type="button"
                onClick={() => {
                  onToggleFavoritesView();
                  const el = document.getElementById('colecao');
                  if (el) el.scrollIntoView({ behavior: 'smooth' });
                }}
                className={`hidden sm:inline-flex relative items-center justify-center w-11 h-11 rounded-full transition-colors ${
                  showOnlyFavorites
                    ? 'bg-[#9E533E]/15 text-[#9E533E]'
                    : 'text-[#1B1715] hover:bg-[#F3EDE4]'
                }`}
                aria-label="Ver peças favoritas"
                title="Meus Favoritos"
              >
                <Heart
                  className={`w-[19px] h-[19px] ${
                    showOnlyFavorites ? 'fill-[#9E533E] text-[#9E533E]' : ''
                  }`}
                />
                {wishlistIds.length > 0 && (
                  <span className="absolute top-1.5 right-1.5 min-w-[17px] h-[17px] px-1 rounded-full bg-[#9E533E] text-white text-[10px] font-bold flex items-center justify-center">
                    {wishlistIds.length}
                  </span>
                )}
              </button>

              {/* Shopping Bag Button */}
              <button
                type="button"
                onClick={() => setIsCartOpen(true)}
                className="inline-flex items-center gap-2 pl-2.5 pr-3 sm:px-3.5 h-10 sm:h-11 rounded-full bg-[#1B1715] hover:bg-[#322B27] text-[#FAF7F2] transition-all shadow-sm"
                aria-label="Abrir sacola de compras"
              >
                <div className="relative">
                  <ShoppingBag className="w-[18px] h-[18px]" />
                  {cartCount > 0 && (
                    <span className=" -top-1.5 -right-2 absolute min-w-[16px] h-[16px] px-1 rounded-full bg-[#C5A47E] text-[#1B1715] text-[10px] font-bold flex items-center justify-center">
                      {cartCount}
                    </span>
                  )}
                </div>
                <span className="hidden xl:inline text-xs font-medium tracking-wide ml-1">
                  {cartCount > 0 ? formatBRL(subtotalAfterDiscount) : 'Sacola'}
                </span>
                {cartCount > 0 && (
                  <span className="xl:hidden text-xs font-semibold text-[#E8D2B5] ml-1">
                    {cartCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Expandable Search Bar */}
          {isSearchExpanded && (
            <div className="pb-3.5 pt-1 animate-fade-in">
              <div className="relative max-w-2xl mx-auto">
                <Search className="w-4 h-4 text-[#6E655F] absolute left-4 top-1/2 -translate-y-1/2" />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => {
                    onSearchChange(e.target.value);
                    const el = document.getElementById('colecao');
                    if (el && e.target.value.length === 1) {
                      el.scrollIntoView({ behavior: 'smooth' });
                    }
                  }}
                  placeholder="Busque por vestido, linho, blazer, seda, terracota..."
                  autoFocus
                  className="w-full pl-11 pr-20 py-3 rounded-full bg-white border border-[#E6DDD0] focus:border-[#9E533E] text-sm text-[#1B1715] placeholder:text-[#6E655F]/70 shadow-xs outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => onSearchChange('')}
                    className="absolute right-11 top-1/2 -translate-y-1/2 text-xs text-[#6E655F] hover:text-[#1B1715] px-2 py-1"
                  >
                    Limpar
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setIsSearchExpanded(false)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 w-7 h-7 rounded-full hover:bg-[#F3EDE4] flex items-center justify-center text-[#6E655F]"
                  aria-label="Fechar busca"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
          )}
        </div>
      </header>

      {/* Mobile & Tablet Navigation Drawer */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 z-50 lg:hidden flex"
          role="dialog"
          aria-modal="true"
          aria-label="Menu de navegação"
        >
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-xs"
            onClick={() => setIsMobileMenuOpen(false)}
          />
          <div className="relative w-[86vw] max-w-sm bg-[#FAF7F2] h-full shadow-2xl flex flex-col justify-between overflow-y-auto animate-slide-left z-10">
            <div className="p-5 sm:p-6">
              <div className="flex items-center justify-between pb-5 border-b border-[#E6DDD0]">
                <div>
                  <span className="font-editorial text-2xl font-semibold tracking-[0.16em] text-[#1B1715] block">
                    VC CLOSET
                  </span>
                  <span className="text-[10px] uppercase tracking-[0.24em] text-[#6E655F]">
                    Curadoria Contemporânea
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="w-10 h-10 rounded-full bg-[#F3EDE4] flex items-center justify-center text-[#1B1715]"
                  aria-label="Fechar menu"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Provador Virtual Highlight Card */}
              <button
                type="button"
                onClick={() => {
                  setIsMobileMenuOpen(false);
                  setIsFittingRoomOpen(true);
                }}
                className="mt-5 w-full p-4 rounded-2xl bg-[#F3EDE4] border border-[#E6DDD0] flex items-center justify-between text-left hover:border-[#9E533E] transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-[#9E533E]/15 text-[#9E533E] flex items-center justify-center shrink-0">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-[#9E533E]">
                      Provador Virtual
                    </p>
                    <p className="text-sm font-medium text-[#1B1715]">
                      {recommendedSize
                        ? `Seu tamanho ideal: ${recommendedSize}`
                        : 'Descubra seu tamanho em 15s'}
                    </p>
                  </div>
                </div>
                <Ruler className="w-4 h-4 text-[#6E655F]" />
              </button>

              {/* Categories List */}
              <div className="mt-6">
                <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-[#6E655F] mb-2">
                  Categorias
                </p>
                <ul className="divide-y divide-[#E6DDD0]/60">
                  {CATEGORIES.map((cat) => {
                    const isSelected = !showOnlyFavorites && selectedCategory === cat.slug;
                    return (
                      <li key={cat.slug}>
                        <button
                          type="button"
                          onClick={() => navigateToCatalog(cat.slug)}
                          className={`w-full py-3.5 flex items-center justify-between text-base transition-colors ${
                            isSelected
                              ? 'font-semibold text-[#9E533E]'
                              : 'text-[#1B1715] hover:text-[#9E533E]'
                          }`}
                        >
                          <span>{cat.label}</span>
                          <span className="text-xs text-[#6E655F]">→</span>
                        </button>
                      </li>
                    );
                  })}
                  <li>
                    <a
                      href="#lookbook"
                      onClick={() => setIsMobileMenuOpen(false)}
                      className="w-full py-3.5 flex items-center justify-between text-base text-[#1B1715]"
                    >
                      <span>Editorial & Lookbook</span>
                      <span className="text-xs text-[#6E655F]">→</span>
                    </a>
                  </li>
                </ul>
              </div>

              {/* Auditoria, Meus Pedidos & Painel Admin Buttons for Mobile/Tablet */}
              <div className="mt-6 pt-5 border-t border-[#E6DDD0] space-y-2.5">
                <Link
                  to="/meus-pedidos"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="w-full py-3 px-4 rounded-xl bg-[#F3EDE4] border border-[#E6DDD0] text-[#1B1715] text-left flex items-center justify-between text-xs font-semibold"
                >
                  <span className="flex items-center gap-2.5">
                    <Package className="w-4 h-4 text-[#9E533E] shrink-0" />
                    <span>Meus Pedidos & Rastreamento Online</span>
                  </span>
                  <span>→</span>
                </Link>

                <Link
                  to="/admin"
                  onClick={() => setIsMobileMenuOpen(false)}
                  className="w-full py-3 px-4 rounded-xl bg-[#1B1715] text-white text-left flex items-center justify-between text-xs font-semibold"
                >
                  <span className="flex items-center gap-2.5">
                    <LayoutDashboard className="w-4 h-4 text-[#C5A47E] shrink-0" />
                    <span>Painel Administrativo Lojista (/admin)</span>
                  </span>
                  <span>→</span>
                </Link>

                <button
                  type="button"
                  onClick={() => {
                    setIsMobileMenuOpen(false);
                    setIsAuditOpen(true);
                  }}
                  className="w-full py-3 px-4 rounded-xl border border-[#C5A47E] bg-white text-left flex items-center gap-3 text-xs font-medium text-[#1B1715]"
                >
                  <ClipboardCheck className="w-4 h-4 text-[#9E533E] shrink-0" />
                  <span>Ver Relatório de Auditoria UX & Melhorias</span>
                </button>
              </div>
            </div>

            {/* Bottom Personal Stylist Contact */}
            <div className="p-5 bg-[#F3EDE4] border-t border-[#E6DDD0]">
              <p className="text-xs text-[#6E655F] mb-2.5">
                Precisa de ajuda para combinar peças ou tirar medidas?
              </p>
              <a
                href={buildWhatsAppStylistUrl(
                  'Olá! Vim pelo site da VC Closet e gostaria de ajuda da Personal Stylist.'
                )}
                target="_blank"
                rel="noreferrer"
                className="w-full py-3 px-4 rounded-full bg-[#2D6A4F] hover:bg-[#23533D] text-white text-xs font-semibold tracking-wide flex items-center justify-center gap-2 transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                <span>Falar com Consultora no WhatsApp</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Smartphone Native-Like Bottom Tab Navigation (visible < 768px) */}
      <nav
        aria-label="Navegação rápida mobile"
        className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-[#FAF7F2]/95 backdrop-blur-md border-t border-[#E6DDD0] pb-safe shadow-[0_-4px_20px_rgba(27,23,21,0.06)]"
      >
        <div className="grid grid-cols-5 h-14">
          <a
            href="#topo"
            onClick={() => {
              if (showOnlyFavorites) onToggleFavoritesView();
              onSelectCategory('todos');
            }}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
              !showOnlyFavorites && selectedCategory === 'todos'
                ? 'text-[#9E533E]'
                : 'text-[#6E655F]'
            }`}
          >
            <Home className="w-[19px] h-[19px]" />
            <span>Início</span>
          </a>

          <button
            type="button"
            onClick={() => {
              const el = document.getElementById('colecao');
              if (el) el.scrollIntoView({ behavior: 'smooth' });
            }}
            className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-[#6E655F] active:text-[#9E533E]"
          >
            <LayoutGrid className="w-[19px] h-[19px]" />
            <span>Coleção</span>
          </button>

          <button
            type="button"
            onClick={() => setIsFittingRoomOpen(true)}
            className="flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-[#6E655F] relative"
          >
            <div className="w-8 h-8 rounded-full bg-[#F3EDE4] border border-[#E6DDD0] flex items-center justify-center text-[#9E533E] -mt-1">
              <Ruler className="w-4 h-4" />
            </div>
            <span className="text-[10px] font-semibold text-[#1B1715]">
              {recommendedSize ? `Tam ${recommendedSize}` : 'Provador'}
            </span>
          </button>

          <button
            type="button"
            onClick={() => {
              onToggleFavoritesView();
              const el = document.getElementById('colecao');
              if (el) el.scrollIntoView({ behavior: 'smooth' });
            }}
            className={`relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium ${
              showOnlyFavorites ? 'text-[#9E533E]' : 'text-[#6E655F]'
            }`}
          >
            <div className="relative">
              <Heart
                className={`w-[19px] h-[19px] ${
                  showOnlyFavorites ? 'fill-[#9E533E] text-[#9E533E]' : ''
                }`}
              />
              {wishlistIds.length > 0 && (
                <span className="absolute -top-1 -right-2 min-w-[14px] h-[14px] px-1 rounded-full bg-[#9E533E] text-white text-[9px] font-bold flex items-center justify-center">
                  {wishlistIds.length}
                </span>
              )}
            </div>
            <span>Favoritos</span>
          </button>

          <button
            type="button"
            onClick={() => setIsCartOpen(true)}
            className="relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium text-[#6E655F]"
          >
            <div className="relative">
              <ShoppingBag className="w-[19px] h-[19px]" />
              {cartCount > 0 && (
                <span className="absolute -top-1 -right-2 min-w-[14px] h-[14px] px-1 rounded-full bg-[#1B1715] text-[#FAF7F2] text-[9px] font-bold flex items-center justify-center">
                  {cartCount}
                </span>
              )}
            </div>
            <span>Sacola</span>
          </button>
        </div>
      </nav>
    </>
  );
};
