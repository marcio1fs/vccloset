import React, { useEffect, useState } from 'react';
import {
  BellRing,
  Check,
  Heart,
  MessageCircle,
  Ruler,
  ShieldCheck,
  ShoppingBag,
  Star,
  Truck,
  X,
} from 'lucide-react';
import { SIZE_GUIDE } from '../data/catalog';
import { useShop } from '../context/ShopContext';
import { SizeCode } from '../types/shop';
import {
  buildWhatsAppStylistUrl,
  calculateShippingQuotes,
  formatBRL,
  formatCepMask,
  getInstallmentValue,
  getPixPrice,
} from '../utils/formatters';

export const ProductDetailModal: React.FC = () => {
  const {
    activeProduct,
    setActiveProduct,
    addToCart,
    toggleWishlist,
    isWishlisted,
    recommendedSize,
    setIsFittingRoomOpen,
    cep,
    setCep,
    showToast,
  } = useShop();

  const [selectedColorIdx, setSelectedColorIdx] = useState(0);
  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState<SizeCode>('M');
  const [waitlistSize, setWaitlistSize] = useState<SizeCode | null>(null);
  const [waitlistContact, setWaitlistContact] = useState('');
  const [waitlistSubmitting, setWaitlistSubmitting] = useState(false);
  const [activeTab, setActiveTab] = useState<'detalhes' | 'cuidados' | 'medidas'>(
    'detalhes'
  );

  useEffect(() => {
    if (!activeProduct) return;
    setSelectedColorIdx(0);
    setSelectedImageIdx(0);
    setActiveTab('detalhes');
    setWaitlistSize(null);
    setWaitlistContact('');
    if (
      recommendedSize &&
      activeProduct.sizes.includes(recommendedSize) &&
      !activeProduct.outOfStockSizes?.includes(recommendedSize)
    ) {
      setSelectedSize(recommendedSize);
    } else {
      const firstAvailable = activeProduct.sizes.find(
        (s) => !activeProduct.outOfStockSizes?.includes(s)
      );
      setSelectedSize(firstAvailable || 'M');
    }
  }, [activeProduct, recommendedSize]);

  if (!activeProduct) return null;

  const wishlisted = isWishlisted(activeProduct.id);
  const pixPrice = getPixPrice(activeProduct.price);
  const installment = getInstallmentValue(activeProduct.price);
  const quotes = calculateShippingQuotes(cep, activeProduct.price);
  const chosenColor =
    activeProduct.colors[selectedColorIdx] || activeProduct.colors[0];
  const galleryList =
    activeProduct.gallery && activeProduct.gallery.length > 0
      ? activeProduct.gallery
      : [activeProduct.image];
  const currentPhoto =
    galleryList[selectedImageIdx] || activeProduct.image;

  const currentSizeStock = activeProduct.stockBySize
    ? activeProduct.stockBySize[selectedSize] ?? 5
    : 5;

  const handleAdd = () => {
    addToCart(activeProduct, selectedSize, chosenColor, 1, true);
    setActiveProduct(null);
  };

  const handleRestockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!waitlistSize || !waitlistContact.trim()) return;
    setWaitlistSubmitting(true);
    try {
      const res = await fetch('/api/restock-requests', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          productId: activeProduct.id,
          productName: activeProduct.name,
          size: waitlistSize,
          customerContact: waitlistContact.trim(),
        }),
      });
      if (res.ok) {
        showToast(
          `Aviso cadastrado para o tamanho ${waitlistSize}!`,
          'Nossa equipe avisará assim que houver reposição.'
        );
        setWaitlistSize(null);
        setWaitlistContact('');
      }
    } finally {
      setWaitlistSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4 lg:p-6"
      role="dialog"
      aria-modal="true"
      aria-label={activeProduct.name}
    >
      <div
        className="fixed inset-0 bg-black/55 backdrop-blur-xs"
        onClick={() => setActiveProduct(null)}
      />

      <div className="relative z-10 w-full sm:max-w-4xl max-h-[92vh] sm:max-h-[88vh] bg-[#FAF7F2] rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden flex flex-col md:grid md:grid-cols-12 animate-slide-up">
        <button
          type="button"
          onClick={() => setActiveProduct(null)}
          aria-label="Fechar detalhes da peça"
          className="absolute top-3.5 right-3.5 z-20 w-10 h-10 rounded-full bg-white/90 hover:bg-white shadow-md flex items-center justify-center text-[#1B1715]"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Left Image Column with Multi-Photo Gallery */}
        <div className="md:col-span-5 bg-[#EFE8DC] relative aspect-[4/4] sm:aspect-[3/4] md:aspect-auto md:h-full shrink-0 overflow-hidden">
          <img
            src={currentPhoto}
            alt={activeProduct.name}
            className="w-full h-full object-cover object-top transition-opacity duration-300"
          />
          {galleryList.length > 1 && (
            <div className="absolute bottom-3.5 left-3.5 right-16 flex items-center gap-2 overflow-x-auto no-scrollbar">
              {galleryList.map((imgUrl, idx) => (
                <button
                  key={imgUrl}
                  type="button"
                  onClick={() => setSelectedImageIdx(idx)}
                  className={`w-11 h-14 rounded-lg overflow-hidden border-2 shadow-md shrink-0 transition-transform ${
                    selectedImageIdx === idx
                      ? 'border-[#9E533E] scale-105'
                      : 'border-white/80 opacity-85 hover:opacity-100'
                  }`}
                >
                  <img
                    src={imgUrl}
                    alt=""
                    className="w-full h-full object-cover object-top"
                  />
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            onClick={() => toggleWishlist(activeProduct)}
            aria-label="Salvar nos favoritos"
            className="absolute bottom-3.5 right-3.5 w-10 h-10 rounded-full bg-white/90 backdrop-blur-xs shadow-md flex items-center justify-center"
          >
            <Heart
              className={`w-5 h-5 ${
                wishlisted ? 'fill-[#9E533E] text-[#9E533E]' : 'text-[#1B1715]'
              }`}
            />
          </button>
        </div>

        {/* Right Scrollable Info Column */}
        <div className="md:col-span-7 flex flex-col justify-between overflow-y-auto">
          <div className="p-5 sm:p-7 space-y-5">
            <div>
              <div className="flex items-center gap-2 text-xs text-[#6E655F] mb-1">
                <span className="uppercase tracking-wider font-semibold text-[#9E533E]">
                  {activeProduct.categoryLabel}
                </span>
                <span>•</span>
                <span className="inline-flex items-center gap-1 text-[#1B1715] font-medium">
                  <Star className="w-3.5 h-3.5 fill-[#C5A47E] text-[#C5A47E]" />
                  {activeProduct.rating.toFixed(1)} ({activeProduct.reviewCount}{' '}
                  avaliações)
                </span>
              </div>

              <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1B1715] leading-tight">
                {activeProduct.name}
              </h2>
              <p className="text-xs sm:text-sm text-[#6E655F] mt-1.5 leading-relaxed">
                {activeProduct.subtitle}
              </p>
            </div>

            {/* Price Box */}
            <div className="p-3.5 sm:p-4 rounded-2xl bg-white border border-[#E6DDD0] flex flex-wrap items-center justify-between gap-2">
              <div>
                {activeProduct.originalPrice && (
                  <span className="text-xs text-[#6E655F] line-through block">
                    De {formatBRL(activeProduct.originalPrice)}
                  </span>
                )}
                <div className="flex items-baseline gap-2">
                  <span className="text-xl sm:text-2xl font-bold text-[#1B1715]">
                    {formatBRL(pixPrice)}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[#EAF4EE] text-[#2D6A4F] text-[11px] font-semibold">
                    5% OFF no PIX
                  </span>
                </div>
                <p className="text-xs text-[#6E655F] mt-0.5">
                  ou {formatBRL(activeProduct.price)} em até {installment.count}x
                  de {formatBRL(installment.value)} sem juros
                </p>
              </div>
              {activeProduct.price >= 399 && (
                <span className="inline-flex items-center gap-1 text-xs font-semibold text-[#2D6A4F]">
                  <Truck className="w-4 h-4" /> Frete Grátis
                </span>
              )}
            </div>

            {/* Color Selection */}
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-[#1B1715] block mb-2">
                Cor:{' '}
                <span className="text-[#6E655F] font-normal">
                  {chosenColor.name}
                </span>
              </span>
              <div className="flex items-center flex-wrap gap-2.5">
                {activeProduct.colors.map((color, idx) => (
                  <button
                    key={color.name}
                    type="button"
                    onClick={() => setSelectedColorIdx(idx)}
                    className={`px-3 py-1.5 rounded-full border text-xs font-medium flex items-center gap-2 transition-all ${
                      selectedColorIdx === idx
                        ? 'border-[#1B1715] bg-white shadow-2xs font-semibold'
                        : 'border-[#E6DDD0] bg-[#FAF7F2] text-[#6E655F]'
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-black/15"
                      style={{ backgroundColor: color.hex }}
                    />
                    <span>{color.name}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Size Selection + Real-time Stock Indicator + Waitlist */}
            <div>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#1B1715]">
                    Tamanho:{' '}
                    <span className="text-[#9E533E]">{selectedSize}</span>
                  </span>
                  {currentSizeStock > 0 && currentSizeStock <= 3 && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 text-[10px] font-semibold">
                      Últimas {currentSizeStock} un.!
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setIsFittingRoomOpen(true)}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#9E533E] hover:underline"
                >
                  <Ruler className="w-3.5 h-3.5" />
                  <span>
                    {recommendedSize
                      ? `Provador indica: ${recommendedSize}`
                      : 'Descobrir meu tamanho'}
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-5 gap-2">
                {(['PP', 'P', 'M', 'G', 'GG'] as SizeCode[]).map((size) => {
                  const qty = activeProduct.stockBySize
                    ? activeProduct.stockBySize[size] ?? 0
                    : activeProduct.outOfStockSizes?.includes(size)
                    ? 0
                    : 5;
                  const available = qty > 0;
                  const isSelected = selectedSize === size && available;
                  const isRec = recommendedSize === size;

                  return (
                    <button
                      key={size}
                      type="button"
                      onClick={() => {
                        if (available) {
                          setSelectedSize(size);
                          setWaitlistSize(null);
                        } else {
                          setWaitlistSize(size);
                        }
                      }}
                      className={`relative py-3 rounded-xl text-xs sm:text-sm font-semibold transition-all min-h-[44px] ${
                        !available
                          ? waitlistSize === size
                            ? 'bg-amber-50 border-2 border-[#9E533E] text-[#9E533E]'
                            : 'bg-[#F3EDE4]/70 text-[#6E655F]/60 line-through hover:border-[#9E533E] border border-transparent'
                          : isSelected
                          ? 'bg-[#1B1715] text-white shadow-xs'
                          : 'bg-white border border-[#E6DDD0] text-[#1B1715] hover:border-[#9E533E]'
                      }`}
                      title={
                        available
                          ? `${qty} em estoque`
                          : 'Tamanho esgotado — toque para ser avisada quando voltar'
                      }
                    >
                      {size}
                      {isRec && available && (
                        <span className="absolute -top-1.5 right-1.5 px-1 rounded bg-[#9E533E] text-white text-[8px] uppercase font-bold">
                          Ideal
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Restock Waitlist Form when clicking a sold-out size */}
              {waitlistSize && (
                <form
                  onSubmit={handleRestockSubmit}
                  className="mt-3 p-3.5 rounded-2xl bg-amber-50/90 border border-amber-200 space-y-2 animate-fade-in"
                >
                  <p className="text-xs font-semibold text-[#1B1715] flex items-center gap-1.5">
                    <BellRing className="w-3.5 h-3.5 text-[#9E533E]" />
                    <span>
                      Tamanho {waitlistSize} esgotado. Quer ser avisada na reposição?
                    </span>
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2">
                    <input
                      type="text"
                      required
                      value={waitlistContact}
                      onChange={(e) => setWaitlistContact(e.target.value)}
                      placeholder="Seu WhatsApp ou e-mail + Nome"
                      className="flex-1 px-3 py-2 rounded-xl bg-white border border-amber-300 text-xs outline-none focus:border-[#9E533E]"
                    />
                    <button
                      type="submit"
                      disabled={waitlistSubmitting}
                      className="px-4 py-2 rounded-xl bg-[#9E533E] text-white text-xs font-semibold hover:bg-[#82402E]"
                    >
                      {waitlistSubmitting ? 'Salvando...' : 'Avise-me'}
                    </button>
                  </div>
                </form>
              )}
            </div>

            {/* Information Tabs */}
            <div className="pt-2">
              <div className="flex border-b border-[#E6DDD0] gap-4">
                {(
                  [
                    { id: 'detalhes', label: 'Caimento & Tecido' },
                    { id: 'medidas', label: 'Tabela de Medidas' },
                    { id: 'cuidados', label: 'Cuidados' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`pb-2.5 text-xs font-semibold transition-colors relative ${
                      activeTab === tab.id
                        ? 'text-[#1B1715]'
                        : 'text-[#6E655F] hover:text-[#1B1715]'
                    }`}
                  >
                    {tab.label}
                    {activeTab === tab.id && (
                      <span className="absolute bottom-0 inset-x-0 h-[2px] bg-[#9E533E]" />
                    )}
                  </button>
                ))}
              </div>

              <div className="pt-3.5 text-xs sm:text-sm text-[#6E655F] leading-relaxed">
                {activeTab === 'detalhes' && (
                  <div className="space-y-2">
                    <p>
                      <strong className="text-[#1B1715]">Composição:</strong>{' '}
                      {activeProduct.fabric}
                    </p>
                    <p>
                      <strong className="text-[#1B1715]">Dica de Styling:</strong>{' '}
                      {activeProduct.fitNotes}
                    </p>
                    <p className="text-xs italic text-[#9E533E]">
                      {activeProduct.modelInfo}
                    </p>
                  </div>
                )}

                {activeTab === 'medidas' && (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-[#E6DDD0] text-[#1B1715]">
                          <th className="py-1.5 font-semibold">Tam</th>
                          <th className="py-1.5 font-semibold">Manequim</th>
                          <th className="py-1.5 font-semibold">Busto</th>
                          <th className="py-1.5 font-semibold">Cintura</th>
                          <th className="py-1.5 font-semibold">Quadril</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#F3EDE4]">
                        {SIZE_GUIDE.map((row) => (
                          <tr
                            key={row.size}
                            className={
                              row.size === selectedSize
                                ? 'bg-[#9E533E]/10 text-[#1B1715] font-semibold'
                                : ''
                            }
                          >
                            <td className="py-1.5">{row.size}</td>
                            <td className="py-1.5">{row.numeric}</td>
                            <td className="py-1.5">{row.bust}</td>
                            <td className="py-1.5">{row.waist}</td>
                            <td className="py-1.5">{row.hips}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {activeTab === 'cuidados' && (
                  <ul className="space-y-1.5">
                    {activeProduct.careInstructions.map((item) => (
                      <li key={item} className="flex items-center gap-2">
                        <Check className="w-3.5 h-3.5 text-[#2D6A4F] shrink-0" />
                        <span>{item}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>

            {/* Inline CEP Shipping Estimator */}
            <div className="p-3.5 rounded-2xl bg-[#F3EDE4]/70 border border-[#E6DDD0]">
              <label
                htmlFor="modal-cep"
                className="text-xs font-semibold text-[#1B1715] flex items-center gap-1.5 mb-2"
              >
                <Truck className="w-3.5 h-3.5 text-[#9E533E]" />
                <span>Simular prazo e frete pelo CEP:</span>
              </label>
              <div className="flex gap-2">
                <input
                  id="modal-cep"
                  type="text"
                  inputMode="numeric"
                  value={cep}
                  onChange={(e) => setCep(formatCepMask(e.target.value))}
                  placeholder="Ex: 45700-000"
                  className="flex-1 px-3.5 py-2 rounded-xl bg-white border border-[#E6DDD0] text-xs sm:text-sm text-[#1B1715] outline-none focus:border-[#9E533E]"
                />
                <a
                  href={buildWhatsAppStylistUrl(
                    `Olá! Tenho interesse na peça "${activeProduct.name}" no tamanho ${selectedSize} (${chosenColor.name}). Poderia me ajudar?`
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3.5 py-2 rounded-xl bg-white border border-[#E6DDD0] hover:border-[#2D6A4F] text-xs font-semibold text-[#2D6A4F] inline-flex items-center gap-1.5 shrink-0"
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>Dúvidas</span>
                </a>
              </div>
              {quotes && (
                <div className="mt-2.5 space-y-1.5 text-xs">
                  {quotes.map((q) => (
                    <div
                      key={q.id}
                      className="flex items-center justify-between bg-white px-3 py-1.5 rounded-lg border border-[#E6DDD0]/60"
                    >
                      <span className="text-[#1B1715] font-medium">
                        {q.method} ({q.days})
                      </span>
                      <span
                        className={`font-bold ${
                          q.price === 0 ? 'text-[#2D6A4F]' : 'text-[#1B1715]'
                        }`}
                      >
                        {q.price === 0 ? 'Grátis' : formatBRL(q.price)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Sticky Bottom CTA Action Bar */}
          <div className="sticky bottom-0 p-4 sm:px-7 bg-white border-t border-[#E6DDD0] flex items-center gap-3 pb-safe">
            <button
              type="button"
              disabled={currentSizeStock <= 0}
              onClick={handleAdd}
              className="flex-1 py-3.5 sm:py-4 px-6 rounded-full bg-[#1B1715] hover:bg-[#9E533E] disabled:bg-[#6E655F]/40 text-[#FAF7F2] text-sm font-semibold tracking-wide flex items-center justify-center gap-2 transition-colors shadow-sm min-h-[48px]"
            >
              <ShoppingBag className="w-4 h-4" />
              <span>
                {currentSizeStock > 0
                  ? `Adicionar à Sacola • Tam ${selectedSize}`
                  : ' Peça Esgotada'}
              </span>
            </button>
            <div className="hidden sm:flex items-center gap-1 text-[11px] text-[#6E655F] shrink-0">
              <ShieldCheck className="w-4 h-4 text-[#2D6A4F]" />
              <span>1ª Troca Grátis</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
