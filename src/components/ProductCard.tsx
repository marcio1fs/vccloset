import React, { useState } from 'react';
import { Eye, Heart, ShoppingBag, Star } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { Product, SizeCode } from '../types/shop';
import {
  formatBRL,
  getInstallmentValue,
  getPixPrice,
} from '../utils/formatters';

interface ProductCardProps {
  product: Product;
}

export const ProductCard: React.FC<ProductCardProps> = ({ product }) => {
  const {
    addToCart,
    toggleWishlist,
    isWishlisted,
    setActiveProduct,
    recommendedSize,
  } = useShop();

  const [selectedColorIndex, setSelectedColorIndex] = useState(0);
  const wishlisted = isWishlisted(product.id);
  const pixPrice = getPixPrice(product.price);
  const installment = getInstallmentValue(product.price);

  const discountPercentage = product.originalPrice
    ? Math.round(
        ((product.originalPrice - product.price) / product.originalPrice) * 100
      )
    : null;

  const handleQuickSizeAdd = (e: React.MouseEvent, size: SizeCode) => {
    e.stopPropagation();
    addToCart(product, size, product.colors[selectedColorIndex], 1, true);
  };

  return (
    <article className="group flex flex-col bg-white rounded-2xl border border-[#E6DDD0]/80 overflow-hidden hover:border-[#C5A47E] hover:shadow-[0_14px_34px_rgba(27,23,21,0.07)] transition-all duration-300">
      {/* Product Portrait Frame */}
      <div
        onClick={() => setActiveProduct(product)}
        className="relative aspect-[3/4] bg-[#EFE8DC] overflow-hidden cursor-pointer"
      >
        <img
          src={product.image}
          alt={product.name}
          loading="lazy"
          className="w-full h-full object-cover object-top transition-transform duration-700 group-hover:scale-105"
        />
        {product.gallery && product.gallery.length > 1 && (
          <img
            src={product.gallery[1]}
            alt=""
            loading="lazy"
            className="hidden sm:block absolute inset-0 w-full h-full object-cover object-top opacity-0 group-hover:opacity-100 group-hover:scale-105 transition-all duration-500"
          />
        )}

        {/* Top-left Status Badges */}
        <div className="absolute top-2.5 left-2.5 flex flex-col gap-1.5 z-10">
          {discountPercentage && (
            <span className="px-2 py-0.5 rounded-full bg-[#9E533E] text-white text-[10px] sm:text-[11px] font-semibold tracking-wide">
              -{discountPercentage}%
            </span>
          )}
          {product.isNew && !discountPercentage && (
            <span className="px-2.5 py-0.5 rounded-full bg-[#1B1715] text-[#FAF7F2] text-[10px] sm:text-[11px] font-medium tracking-wider uppercase">
              Novo
            </span>
          )}
          {product.isLimited && (
            <span className="px-2.5 py-0.5 rounded-full bg-[#FAF7F2]/95 text-[#1B1715] border border-[#C5A47E] text-[10px] font-semibold tracking-wider uppercase">
              Edição Limitada
            </span>
          )}
        </div>

        {/* Top-right Wishlist Heart (40x40px touch friendly) */}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            toggleWishlist(product);
          }}
          aria-label={
            wishlisted ? 'Remover dos favoritos' : 'Adicionar aos favoritos'
          }
          className="absolute top-2 right-2 w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-white/90 hover:bg-white backdrop-blur-xs shadow-xs flex items-center justify-center text-[#1B1715] transition-transform active:scale-90 z-10"
        >
          <Heart
            className={`w-4 h-4 sm:w-[18px] sm:h-[18px] transition-colors ${
              wishlisted
                ? 'fill-[#9E533E] text-[#9E533E]'
                : 'text-[#1B1715] hover:text-[#9E533E]'
            }`}
          />
        </button>

        {/* Desktop Hover Quick-Add Size Overlay */}
        <div className="hidden lg:flex flex-col justify-end absolute inset-x-3 bottom-3 translate-y-3 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 transition-all duration-300 z-10">
          <div className="bg-[#FAF7F2]/95 backdrop-blur-md p-2.5 rounded-xl border border-[#E6DDD0] shadow-lg">
            <div className="flex items-center justify-between mb-1.5 px-0.5">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#6E655F]">
                Adicionar rápido:
              </span>
              <span className="inline-flex items-center gap-1 text-[10px] font-medium text-[#9E533E]">
                <Eye className="w-3 h-3" /> Espiar
              </span>
            </div>
            <div className="grid grid-cols-5 gap-1">
              {(['PP', 'P', 'M', 'G', 'GG'] as SizeCode[]).map((size) => {
                const available =
                  product.sizes.includes(size) &&
                  !product.outOfStockSizes?.includes(size);
                const isRec = recommendedSize === size;
                return (
                  <button
                    key={size}
                    type="button"
                    disabled={!available}
                    onClick={(e) => handleQuickSizeAdd(e, size)}
                    title={
                      available
                        ? `Adicionar tamanho ${size} à sacola`
                        : `Tamanho ${size} esgotado`
                    }
                    className={`h-8 rounded-lg text-[11px] font-semibold transition-all ${
                      !available
                        ? 'bg-[#F3EDE4]/60 text-[#6E655F]/40 line-through cursor-not-allowed'
                        : isRec
                        ? 'bg-[#9E533E] text-white ring-2 ring-[#9E533E]/30'
                        : 'bg-white hover:bg-[#1B1715] text-[#1B1715] hover:text-white border border-[#E6DDD0]'
                    }`}
                  >
                    {size}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Product Details Body */}
      <div className="p-3 sm:p-4 flex-1 flex flex-col justify-between">
        <div>
          {/* Category + Rating */}
          <div className="flex items-center justify-between gap-1 text-[10px] sm:text-[11px] text-[#6E655F] mb-1">
            <span className="uppercase tracking-wider truncate">
              {product.categoryLabel}
            </span>
            <span className="inline-flex items-center gap-0.5 font-medium text-[#1B1715] shrink-0">
              <Star className="w-3 h-3 fill-[#C5A47E] text-[#C5A47E]" />
              {product.rating.toFixed(1)}
            </span>
          </div>

          {/* Product Name */}
          <h3
            onClick={() => setActiveProduct(product)}
            className="font-sans text-xs sm:text-sm font-semibold text-[#1B1715] leading-snug line-clamp-2 cursor-pointer group-hover:text-[#9E533E] transition-colors min-h-[2.4em]"
          >
            {product.name}
          </h3>

          {/* Color Swatches */}
          <div className="flex items-center gap-1.5 mt-2">
            {product.colors.map((color, idx) => (
              <button
                key={color.name}
                type="button"
                onClick={() => setSelectedColorIndex(idx)}
                title={color.name}
                aria-label={`Cor ${color.name}`}
                className={`w-4 h-4 rounded-full border transition-transform ${
                  selectedColorIndex === idx
                    ? 'ring-1 ring-offset-1 ring-[#1B1715] scale-110 border-black/20'
                    : 'border-black/15 opacity-80 hover:opacity-100'
                }`}
                style={{ backgroundColor: color.hex }}
              />
            ))}
            {recommendedSize &&
              product.sizes.includes(recommendedSize) &&
              !product.outOfStockSizes?.includes(recommendedSize) && (
                <span className="ml-auto text-[10px] font-medium px-1.5 py-0.5 rounded bg-[#F3EDE4] text-[#9E533E]">
                  Tam {recommendedSize} disp.
                </span>
              )}
          </div>
        </div>

        {/* Pricing + Mobile/Tablet Action Button */}
        <div className="mt-3 pt-2.5 border-t border-[#F3EDE4]">
          {product.originalPrice && (
            <p className="text-[11px] text-[#6E655F] line-through leading-none mb-0.5">
              {formatBRL(product.originalPrice)}
            </p>
          )}
          <div className="flex items-baseline flex-wrap gap-x-1.5">
            <span className="text-sm sm:text-base font-bold text-[#1B1715]">
              {formatBRL(pixPrice)}
            </span>
            <span className="text-[10px] sm:text-[11px] font-semibold text-[#2D6A4F]">
              no PIX
            </span>
          </div>
          <p className="text-[10px] sm:text-xs text-[#6E655F] mt-0.5">
            ou {formatBRL(product.price)} em {installment.count}x de{' '}
            {formatBRL(installment.value)}
          </p>

          {/* Touch-friendly CTA visible on Smartphone & Tablet (hidden on Desktop where hover bar & click card work, or subtle button) */}
          <button
            type="button"
            onClick={() => setActiveProduct(product)}
            className="mt-2.5 lg:hidden w-full py-2.5 px-3 rounded-xl bg-[#F3EDE4] active:bg-[#1B1715] active:text-white hover:bg-[#E6DDD0] text-[#1B1715] text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors min-h-[40px]"
          >
            <ShoppingBag className="w-3.5 h-3.5 text-[#9E533E]" />
            <span>Escolher Tamanho</span>
          </button>
        </div>
      </div>
    </article>
  );
};
