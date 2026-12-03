import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  ClipboardCheck,
  Instagram,
  LayoutDashboard,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  Sparkles,
  Star,
} from 'lucide-react';
import { CUSTOMER_REVIEWS } from '../data/catalog';
import { useShop } from '../context/ShopContext';
import { CategorySlug } from '../types/shop';
import { buildWhatsAppStylistUrl } from '../utils/formatters';

interface TestimonialsAndFooterProps {
  onSelectCategory: (cat: CategorySlug) => void;
}

export const TestimonialsAndFooter: React.FC<TestimonialsAndFooterProps> = ({
  onSelectCategory,
}) => {
  const { showToast, setIsFittingRoomOpen, setIsAuditOpen } = useShop();
  const [email, setEmail] = useState('');
  const [subscribed, setSubscribed] = useState(false);

  const handleNewsletterSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !email.includes('@')) {
      showToast('Digite um e-mail válido', 'Ex: voce@email.com');
      return;
    }
    setSubscribed(true);
    setEmail('');
    showToast(
      'Bem-vinda ao Clube VC Closet!',
      'Seu cupom BEMVINDA10 de 10% OFF está liberado.'
    );
  };

  return (
    <>
      {/* Verified Fit & Quality Reviews */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-20">
        <div className="text-center max-w-2xl mx-auto mb-8 sm:mb-12">
          <span className="text-[11px] uppercase tracking-[0.24em] text-[#9E533E] font-semibold block mb-2">
            Experiência Real
          </span>
          <h2 className="font-editorial text-3xl sm:text-4xl font-medium text-[#1B1715]">
            Quem veste VC Closet recomenda
          </h2>
          <p className="text-xs sm:text-sm text-[#6E655F] mt-2">
            Avaliações verificadas com altura e tamanho escolhido para ajudar na
            sua decisão com segurança.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6">
          {CUSTOMER_REVIEWS.map((rev) => (
            <article
              key={rev.id}
              className="bg-white rounded-2xl sm:rounded-3xl p-5 sm:p-6 border border-[#E6DDD0] flex flex-col justify-between shadow-2xs"
            >
              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-0.5 text-[#C5A47E]">
                    {Array.from({ length: rev.rating }).map((_, idx) => (
                      <Star
                        key={idx}
                        className="w-3.5 h-3.5 fill-[#C5A47E] text-[#C5A47E]"
                      />
                    ))}
                  </div>
                  <span className="text-[11px] text-[#6E655F]">{rev.date}</span>
                </div>

                <p className="text-xs sm:text-sm text-[#1B1715] leading-relaxed italic">
                  &ldquo;{rev.comment}&rdquo;
                </p>
              </div>

              <div className="mt-5 pt-4 border-t border-[#F3EDE4] flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs sm:text-sm font-semibold text-[#1B1715] flex items-center gap-1">
                    {rev.author}
                    <CheckCircle2 className="w-3.5 h-3.5 text-[#2D6A4F]" />
                  </p>
                  <p className="text-[11px] text-[#6E655F]">{rev.city}</p>
                </div>
                <div className="text-right bg-[#FAF7F2] px-2.5 py-1 rounded-lg border border-[#E6DDD0]">
                  <p className="text-[10px] font-semibold text-[#9E533E]">
                    Veste {rev.purchasedSize} • {(rev.heightCm / 100).toFixed(2)}m
                  </p>
                  <p className="text-[10px] text-[#6E655F] truncate max-w-[130px]">
                    {rev.purchasedItem}
                  </p>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* VIP Newsletter Banner */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12 sm:pb-16">
        <div className="rounded-3xl bg-[#1B1715] text-[#FAF7F2] p-6 sm:p-10 lg:p-12 relative overflow-hidden">
          <div className="max-w-2xl relative z-10">
            <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.24em] text-[#C5A47E] font-semibold mb-2">
              <Sparkles className="w-3.5 h-3.5" />
              Clube Atelier VC Closet
            </span>
            <h2 className="font-editorial text-3xl sm:text-4xl font-medium leading-tight">
              Ganhe 10% OFF na sua primeira compra
            </h2>
            <p className="text-xs sm:text-sm text-[#FAF7F2]/75 mt-2 leading-relaxed">
              Receba acesso antecipado aos lançamentos cápsula, dicas de styling
              e seu cupom exclusivo de boas-vindas.
            </p>

            {subscribed ? (
              <div className="mt-6 p-4 rounded-2xl bg-white/10 border border-[#C5A47E]/40 inline-flex items-center gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />
                <p className="text-xs sm:text-sm">
                  Inscrição confirmada! Use o código{' '}
                  <strong className="text-[#E8D2B5]">BEMVINDA10</strong> na sua
                  sacola.
                </p>
              </div>
            ) : (
              <form
                onSubmit={handleNewsletterSubmit}
                className="mt-6 flex flex-col sm:flex-row gap-3 max-w-lg"
              >
                <div className="relative flex-1">
                  <Mail className="w-4 h-4 text-[#FAF7F2]/50 absolute left-4 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Seu melhor e-mail"
                    className="w-full pl-11 pr-4 py-3.5 rounded-full bg-white/10 border border-white/20 focus:border-[#C5A47E] text-sm text-white placeholder:text-white/55 outline-none min-h-[48px]"
                  />
                </div>
                <button
                  type="submit"
                  className="px-7 py-3.5 rounded-full bg-[#C5A47E] hover:bg-[#d4b692] text-[#1B1715] text-sm font-semibold transition-colors shrink-0 min-h-[48px]"
                >
                  Quero 10% OFF
                </button>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Footer (pb-24 on mobile so MobileBottomNav never covers content) */}
      <footer className="bg-[#F3EDE4] border-t border-[#E6DDD0] pt-12 pb-24 md:pb-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8 pb-10 border-b border-[#E6DDD0]">
            {/* Brand */}
            <div>
              <span className="font-editorial text-2xl font-semibold tracking-[0.18em] text-[#1B1715] block">
                VC CLOSET
              </span>
              <p className="text-xs text-[#6E655F] mt-3 leading-relaxed">
                Moda feminina contemporânea com modelagem impecável, tecidos
                nobres selecionados e curadoria atemporal feita no Brasil.
              </p>
              <div className="flex items-center gap-3 mt-4">
                <a
                  href={buildWhatsAppStylistUrl(
                    'Olá! Gostaria de atendimento personalizado na VC Closet.'
                  )}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-[#E6DDD0] text-xs font-medium text-[#1B1715] hover:border-[#2D6A4F] transition-colors"
                >
                  <MessageCircle className="w-3.5 h-3.5 text-[#2D6A4F]" />
                  <span>WhatsApp</span>
                </a>
                <a
                  href="#topo"
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white border border-[#E6DDD0] text-xs font-medium text-[#1B1715] hover:border-[#9E533E] transition-colors"
                >
                  <Instagram className="w-3.5 h-3.5 text-[#9E533E]" />
                  <span>@vccloset</span>
                </a>
              </div>
            </div>

            {/* Categories */}
            <div>
              <h3 className="font-sans text-xs font-bold uppercase tracking-wider text-[#1B1715] mb-3.5">
                Categorias
              </h3>
              <ul className="space-y-2.5 text-xs sm:text-sm text-[#6E655F]">
                <li>
                  <a
                    href="#colecao"
                    onClick={() => onSelectCategory('vestidos')}
                    className="hover:text-[#9E533E] transition-colors"
                  >
                    Vestidos Fluidos & Festa
                  </a>
                </li>
                <li>
                  <a
                    href="#colecao"
                    onClick={() => onSelectCategory('alfaiataria')}
                    className="hover:text-[#9E533E] transition-colors"
                  >
                    Alfaiataria em Linho
                  </a>
                </li>
                <li>
                  <a
                    href="#colecao"
                    onClick={() => onSelectCategory('conjuntos-macacoes')}
                    className="hover:text-[#9E533E] transition-colors"
                  >
                    Conjuntos & Macacões
                  </a>
                </li>
                <li>
                  <a
                    href="#colecao"
                    onClick={() => onSelectCategory('blusas-trico')}
                    className="hover:text-[#9E533E] transition-colors"
                  >
                    Camisas de Seda & Tricô
                  </a>
                </li>
              </ul>
            </div>

            {/* Customer Care */}
            <div>
              <h3 className="font-sans text-xs font-bold uppercase tracking-wider text-[#1B1715] mb-3.5">
                Ajuda & Serviços
              </h3>
              <ul className="space-y-2.5 text-xs sm:text-sm text-[#6E655F]">
                <li>
                  <button
                    type="button"
                    onClick={() => setIsFittingRoomOpen(true)}
                    className="hover:text-[#9E533E] transition-colors"
                  >
                    Provador Virtual & Guia de Medidas
                  </button>
                </li>
                <li>
                  <Link
                    to="/meus-pedidos"
                    className="font-semibold text-[#1B1715] hover:text-[#9E533E] transition-colors"
                  >
                    Meus Pedidos & Rastreamento Online
                  </Link>
                </li>
                <li>
                  <Link
                    to="/meus-pedidos"
                    className="hover:text-[#9E533E] transition-colors"
                  >
                    Solicitar 1ª Troca Grátis (30 dias)
                  </Link>
                </li>
                <li>
                  <Link
                    to="/admin"
                    className="inline-flex items-center gap-1.5 text-[#1B1715] font-semibold hover:text-[#9E533E]"
                  >
                    <LayoutDashboard className="w-3.5 h-3.5 text-[#9E533E]" />
                    <span>Painel Administrativo Lojista</span>
                  </Link>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setIsAuditOpen(true)}
                    className="inline-flex items-center gap-1.5 text-[#9E533E] font-semibold hover:underline"
                  >
                    <ClipboardCheck className="w-3.5 h-3.5" />
                    <span>Relatório de Auditoria & Roadmap</span>
                  </button>
                </li>
              </ul>
            </div>

            {/* Security & Payment */}
            <div>
              <h3 className="font-sans text-xs font-bold uppercase tracking-wider text-[#1B1715] mb-3.5">
                Pagamento & Segurança
              </h3>
              <div className="flex flex-wrap gap-1.5 mb-4">
                {['PIX -5%', 'Visa', 'Mastercard', 'Elo', 'Amex', '6x s/ Juros'].map(
                  (badge) => (
                    <span
                      key={badge}
                      className="px-2.5 py-1 rounded-lg bg-white border border-[#E6DDD0] text-[11px] font-semibold text-[#1B1715]"
                    >
                      {badge}
                    </span>
                  )
                )}
              </div>
              <p className="text-xs text-[#6E655F] flex items-center gap-1.5">
                <Lock className="w-3.5 h-3.5 text-[#2D6A4F] shrink-0" />
                <span>Ambiente 100% criptografado SSL</span>
              </p>
              <p className="text-xs text-[#6E655F] flex items-center gap-1.5 mt-2">
                <MapPin className="w-3.5 h-3.5 text-[#9E533E] shrink-0" />
                <span>Envio com seguro para todo o Brasil</span>
              </p>
            </div>
          </div>

          <div className="pt-6 flex flex-col sm:flex-row items-center justify-between gap-2 text-[11px] text-[#6E655F]">
            <p>© 2026 VC Closet Moda Feminina. Todos os direitos reservados.</p>
            <p>Design Responsivo Mobile-First • Smartphones, Tablets & Desktop</p>
          </div>
        </div>
      </footer>
    </>
  );
};
