import React, { useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Minus,
  Plus,
  ShoppingBag,
  Sparkles,
  Tag,
  Trash2,
  Truck,
  X,
} from 'lucide-react';
import { FREE_SHIPPING_THRESHOLD } from '../data/catalog';
import { useShop } from '../context/ShopContext';
import {
  formatBRL,
  formatCepMask,
  getInstallmentValue,
} from '../utils/formatters';

export const CartDrawer: React.FC = () => {
  const {
    products,
    cart,
    isCartOpen,
    setIsCartOpen,
    updateQuantity,
    removeFromCart,
    addToCart,
    subtotal,
    discountAmount,
    subtotalAfterDiscount,
    freeShippingRemaining,
    appliedCoupon,
    applyCoupon,
    removeCoupon,
    cep,
    setCep,
    shippingQuotes,
    selectedShippingId,
    setSelectedShippingId,
    shippingCost,
    finalTotalCard,
    finalTotalPix,
    setIsCheckoutOpen,
    recommendedSize,
  } = useShop();

  const [couponInput, setCouponInput] = useState('');
  const [couponFeedback, setCouponFeedback] = useState<string | null>(null);

  if (!isCartOpen) return null;

  const progressPercent = Math.min(
    100,
    Math.round((subtotalAfterDiscount / FREE_SHIPPING_THRESHOLD) * 100)
  );

  // Suggest one item not currently in the bag
  const cartProductIds = new Set(cart.map((c) => c.product.id));
  const crossSellProduct = products.find((p) => !cartProductIds.has(p.id));
  const installment = getInstallmentValue(finalTotalCard);

  const handleCouponSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const res = applyCoupon(couponInput);
    if (res.ok) {
      setCouponInput('');
      setCouponFeedback(null);
    } else {
      setCouponFeedback(res.message);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Sacola de compras"
    >
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-xs"
        onClick={() => setIsCartOpen(false)}
      />

      <div className="relative z-10 w-full sm:max-w-md bg-[#FAF7F2] h-full shadow-2xl flex flex-col justify-between animate-slide-right">
        {/* Drawer Header + Free Shipping Progress */}
        <div className="p-4 sm:p-5 bg-white border-b border-[#E6DDD0]">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <ShoppingBag className="w-5 h-5 text-[#9E533E]" />
              <h2 className="font-editorial text-2xl font-semibold text-[#1B1715]">
                Sua Sacola
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setIsCartOpen(false)}
              className="w-9 h-9 rounded-full bg-[#F3EDE4] flex items-center justify-center text-[#1B1715]"
              aria-label="Fechar sacola"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Free Shipping Bar */}
          <div className="mt-3.5 p-3 rounded-xl bg-[#FAF7F2] border border-[#E6DDD0]">
            {freeShippingRemaining > 0 ? (
              <p className="text-xs text-[#1B1715]">
                Faltam{' '}
                <strong className="text-[#9E533E]">
                  {formatBRL(freeShippingRemaining)}
                </strong>{' '}
                para você ganhar <strong>Frete Grátis!</strong>
              </p>
            ) : (
              <p className="text-xs font-semibold text-[#2D6A4F] flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Parabéns! Você desbloqueou Frete Grátis Brasil!</span>
              </p>
            )}
            <div className="mt-2 h-1.5 w-full rounded-full bg-[#E6DDD0] overflow-hidden">
              <div
                className="h-full rounded-full bg-[#2D6A4F] transition-all duration-500"
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        </div>

        {/* Scrollable Items & Calculators */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {cart.length === 0 ? (
            <div className="py-14 text-center">
              <div className="w-16 h-16 rounded-full bg-[#F3EDE4] text-[#9E533E] flex items-center justify-center mx-auto mb-4">
                <ShoppingBag className="w-7 h-7" />
              </div>
              <p className="font-editorial text-2xl text-[#1B1715] mb-1">
                Sua sacola está vazia
              </p>
              <p className="text-xs sm:text-sm text-[#6E655F] max-w-xs mx-auto mb-6">
                Explore nossa curadoria de vestidos, alfaiataria em linho e seda
                para montar sua produção.
              </p>
              <button
                type="button"
                onClick={() => setIsCartOpen(false)}
                className="px-6 py-3 rounded-full bg-[#1B1715] text-white text-xs sm:text-sm font-semibold hover:bg-[#9E533E] transition-colors"
              >
                Explorar Coleção
              </button>
            </div>
          ) : (
            <>
              {/* Cart Items List */}
              <div className="space-y-3">
                {cart.map((item) => (
                  <div
                    key={item.key}
                    className="p-3 rounded-2xl bg-white border border-[#E6DDD0] flex gap-3.5"
                  >
                    <img
                      src={item.product.image}
                      alt={item.product.name}
                      className="w-20 h-24 rounded-xl object-cover object-top shrink-0"
                    />
                    <div className="flex-1 min-w-0 flex flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-xs sm:text-sm font-semibold text-[#1B1715] leading-snug line-clamp-2">
                            {item.product.name}
                          </h3>
                          <button
                            type="button"
                            onClick={() => removeFromCart(item.key)}
                            aria-label="Remover item"
                            className="text-[#6E655F] hover:text-red-600 p-1 -mr-1"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                        <p className="text-[11px] text-[#6E655F] mt-0.5">
                          Tam: <strong className="text-[#1B1715]">{item.selectedSize}</strong>{' '}
                          • {item.selectedColor.name}
                        </p>
                      </div>

                      <div className="flex items-center justify-between mt-2">
                        <div className="inline-flex items-center rounded-lg border border-[#E6DDD0] bg-[#FAF7F2]">
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.key, -1)}
                            className="w-7 h-7 flex items-center justify-center text-[#1B1715]"
                            aria-label="Diminuir quantidade"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="px-2.5 text-xs font-semibold text-[#1B1715]">
                            {item.quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateQuantity(item.key, 1)}
                            className="w-7 h-7 flex items-center justify-center text-[#1B1715]"
                            aria-label="Aumentar quantidade"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>

                        <span className="text-sm font-bold text-[#1B1715]">
                          {formatBRL(item.product.price * item.quantity)}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {/* Cross-Sell Suggestion */}
              {crossSellProduct && (
                <div className="p-3.5 rounded-2xl bg-[#F3EDE4]/80 border border-[#E6DDD0]">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-[#9E533E] flex items-center gap-1 mb-2">
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>Complete seu Look</span>
                  </p>
                  <div className="flex items-center gap-3">
                    <img
                      src={crossSellProduct.image}
                      alt={crossSellProduct.name}
                      className="w-12 h-16 rounded-lg object-cover object-top shrink-0"
                    />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-semibold text-[#1B1715] truncate">
                        {crossSellProduct.name}
                      </p>
                      <p className="text-xs text-[#6E655F]">
                        {formatBRL(crossSellProduct.price)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        addToCart(
                          crossSellProduct,
                          recommendedSize || 'M',
                          crossSellProduct.colors[0],
                          1,
                          false
                        )
                      }
                      className="px-3 py-2 rounded-xl bg-white border border-[#E6DDD0] hover:border-[#1B1715] text-xs font-semibold text-[#1B1715] shrink-0"
                    >
                      + Adicionar
                    </button>
                  </div>
                </div>
              )}

              {/* Coupon Section */}
              <div className="p-3.5 rounded-2xl bg-white border border-[#E6DDD0]">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-semibold text-[#1B1715] flex items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-[#9E533E]" />
                    <span>Cupom de Desconto</span>
                  </span>
                  {!appliedCoupon && (
                    <button
                      type="button"
                      onClick={() => {
                        applyCoupon('BEMVINDA10');
                        setCouponFeedback(null);
                      }}
                      className="text-[11px] font-semibold text-[#9E533E] hover:underline"
                    >
                      Usar BEMVINDA10
                    </button>
                  )}
                </div>

                {appliedCoupon ? (
                  <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-[#EAF4EE] text-[#2D6A4F] text-xs font-semibold">
                    <span>Cupom {appliedCoupon} ativo</span>
                    <button
                      type="button"
                      onClick={removeCoupon}
                      className="underline hover:opacity-80"
                    >
                      Remover
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleCouponSubmit} className="flex gap-2">
                    <input
                      type="text"
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      placeholder="Código (ex: BEMVINDA10)"
                      className="flex-1 px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E6DDD0] text-xs uppercase text-[#1B1715] outline-none focus:border-[#9E533E]"
                    />
                    <button
                      type="submit"
                      className="px-4 py-2 rounded-xl bg-[#1B1715] text-white text-xs font-semibold"
                    >
                      Aplicar
                    </button>
                  </form>
                )}
                {couponFeedback && (
                  <p className="text-[11px] text-[#9E533E] mt-1.5">
                    {couponFeedback}
                  </p>
                )}
              </div>

              {/* CEP Shipping Section */}
              <div className="p-3.5 rounded-2xl bg-white border border-[#E6DDD0]">
                <label
                  htmlFor="cart-cep"
                  className="text-xs font-semibold text-[#1B1715] flex items-center gap-1.5 mb-2"
                >
                  <Truck className="w-3.5 h-3.5 text-[#9E533E]" />
                  <span>Entrega (CEP)</span>
                </label>
                <input
                  id="cart-cep"
                  type="text"
                  inputMode="numeric"
                  value={cep}
                  onChange={(e) => setCep(formatCepMask(e.target.value))}
                  placeholder="Digite seu CEP (ex: 45700-000)"
                  className="w-full px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E6DDD0] text-xs text-[#1B1715] outline-none focus:border-[#9E533E]"
                />
                {shippingQuotes && (
                  <div className="mt-2.5 space-y-1.5">
                    {shippingQuotes.map((q) => (
                      <label
                        key={q.id}
                        className={`flex items-center justify-between p-2.5 rounded-xl border text-xs cursor-pointer ${
                          selectedShippingId === q.id
                            ? 'border-[#1B1715] bg-[#FAF7F2]'
                            : 'border-[#E6DDD0]'
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          <input
                            type="radio"
                            name="shipping-method"
                            checked={selectedShippingId === q.id}
                            onChange={() => setSelectedShippingId(q.id)}
                            className="accent-[#9E533E]"
                          />
                          <div>
                            <p className="font-semibold text-[#1B1715]">
                              {q.method}
                            </p>
                            <p className="text-[11px] text-[#6E655F]">{q.days}</p>
                          </div>
                        </div>
                        <span
                          className={`font-bold ${
                            q.price === 0 ? 'text-[#2D6A4F]' : 'text-[#1B1715]'
                          }`}
                        >
                          {q.price === 0 ? 'Grátis' : formatBRL(q.price)}
                        </span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>

        {/* Sticky Checkout Summary Footer */}
        {cart.length > 0 && (
          <div className="p-4 sm:p-5 bg-white border-t border-[#E6DDD0] space-y-3 pb-safe">
            <div className="space-y-1 text-xs text-[#6E655F]">
              <div className="flex justify-between">
                <span>Subtotal</span>
                <span>{formatBRL(subtotal)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-[#2D6A4F] font-medium">
                  <span>Desconto Cupom ({appliedCoupon})</span>
                  <span>-{formatBRL(discountAmount)}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span>Frete</span>
                <span className="font-medium text-[#1B1715]">
                  {shippingQuotes
                    ? shippingCost === 0
                      ? 'Grátis'
                      : formatBRL(shippingCost)
                    : subtotalAfterDiscount >= FREE_SHIPPING_THRESHOLD
                    ? 'Grátis'
                    : 'Calcular no CEP'}
                </span>
              </div>
            </div>

            <div className="pt-2.5 border-t border-[#E6DDD0] flex items-baseline justify-between">
              <div>
                <span className="text-xs font-semibold text-[#1B1715] block">
                  Total no PIX (5% OFF)
                </span>
                <span className="text-[11px] text-[#6E655F]">
                  ou {formatBRL(finalTotalCard)} em {installment.count}x de{' '}
                  {formatBRL(installment.value)}
                </span>
              </div>
              <span className="text-xl font-bold text-[#2D6A4F]">
                {formatBRL(finalTotalPix)}
              </span>
            </div>

            <button
              type="button"
              onClick={() => {
                setIsCartOpen(false);
                setIsCheckoutOpen(true);
              }}
              className="w-full py-4 px-6 rounded-full bg-[#1B1715] hover:bg-[#9E533E] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors min-h-[48px]"
            >
              <span>Finalizar Compra Segura</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
