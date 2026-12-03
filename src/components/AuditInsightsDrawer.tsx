import React from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Laptop,
  Lightbulb,
  Smartphone,
  Tablet,
  TrendingUp,
  X,
} from 'lucide-react';
import { useShop } from '../context/ShopContext';

export const AuditInsightsDrawer: React.FC = () => {
  const { isAuditOpen, setIsAuditOpen } = useShop();

  if (!isAuditOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end"
      role="dialog"
      aria-modal="true"
      aria-label="Relatório de Auditoria e Melhorias VC Closet"
    >
      <div
        className="fixed inset-0 bg-black/50 backdrop-blur-xs"
        onClick={() => setIsAuditOpen(false)}
      />

      <div className="relative z-10 w-full sm:max-w-xl bg-[#FAF7F2] h-full shadow-2xl flex flex-col justify-between overflow-y-auto animate-slide-right">
        <div className="p-5 sm:p-7 space-y-6">
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#E6DDD0]">
            <div>
              <span className="text-[11px] uppercase tracking-[0.22em] text-[#9E533E] font-semibold">
                Diagnóstico Técnico & Design UX
              </span>
              <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1B1715]">
                Auditoria VC Closet & Roadmap
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setIsAuditOpen(false)}
              className="w-10 h-10 rounded-full bg-[#F3EDE4] flex items-center justify-center text-[#1B1715]"
              aria-label="Fechar relatório"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* 1. Critical Repository Issue Found & Fixed */}
          <div className="p-4 rounded-2xl bg-amber-50/90 border border-amber-200/80 space-y-2">
            <div className="flex items-center gap-2 text-amber-900 font-semibold text-xs sm:text-sm">
              <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
              <span>Achado Crítico Corrigido no Repositório Git</span>
            </div>
            <p className="text-xs text-amber-900/85 leading-relaxed">
              No PR #1 anterior, o arquivo <code className="font-mono bg-amber-100 px-1 rounded">.gitignore</code> continha{' '}
              <code className="font-mono bg-amber-100 px-1 rounded">vccloset/</code> envolto em crases markdown, fazendo o Git ignorar 100% da pasta de código-fonte. Corrigimos o <code className="font-mono bg-amber-100 px-1 rounded">.gitignore</code> e estruturamos toda a aplicação na raiz com React 19 + TypeScript + Vite + Tailwind CSS v4.
            </p>
          </div>

          {/* 2. Multi-Device Responsive Engineering */}
          <div className="space-y-3">
            <h3 className="font-sans text-xs font-bold uppercase tracking-wider text-[#1B1715]">
              Arquitetura Responsiva Implementada
            </h3>

            <div className="grid grid-cols-1 gap-3">
              <div className="p-3.5 rounded-2xl bg-white border border-[#E6DDD0] flex gap-3">
                <Smartphone className="w-5 h-5 text-[#9E533E] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs sm:text-sm font-semibold text-[#1B1715]">
                    Smartphones (320px – 639px)
                  </p>
                  <p className="text-xs text-[#6E655F] mt-0.5 leading-relaxed">
                    Barra inferior estilo app nativo (Início, Coleção, Provador, Favoritos, Sacola), vitrine em 2 colunas otimizada para polegar, alvos de toque ≥ 44px, filtros em gaveta deslizante e botão fixo de compra no modal.
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-white border border-[#E6DDD0] flex gap-3">
                <Tablet className="w-5 h-5 text-[#9E533E] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs sm:text-sm font-semibold text-[#1B1715]">
                    Tablets (640px – 1023px)
                  </p>
                  <p className="text-xs text-[#6E655F] mt-0.5 leading-relaxed">
                    Vitrine balanceada em 3 colunas, pílulas horizontais deslizantes, modais duplos divididos (foto + ficha técnica) e atalho direto para o Provador Virtual no topo.
                  </p>
                </div>
              </div>

              <div className="p-3.5 rounded-2xl bg-white border border-[#E6DDD0] flex gap-3">
                <Laptop className="w-5 h-5 text-[#9E533E] shrink-0 mt-0.5" />
                <div>
                  <p className="text-xs sm:text-sm font-semibold text-[#1B1715]">
                    Desktop & Widescreen (1024px – 1920px+)
                  </p>
                  <p className="text-xs text-[#6E655F] mt-0.5 leading-relaxed">
                    Hero editorial assimétrico 5/7 colunas, compra rápida de tamanho (PP ao GG) no hover dos cards, seletor de densidade (3 ou 4 colunas) e Lookbook interativo com hotspots.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* 3. Continuous Improvement Suggestions */}
          <div className="space-y-3">
            <h3 className="font-sans text-xs font-bold uppercase tracking-wider text-[#1B1715] flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-[#2D6A4F]" />
              <span>Próximas Melhorias Recomendadas (Roadmap)</span>
            </h3>

            <ul className="space-y-2.5 text-xs text-[#1B1715]">
              {[
                {
                  title: 'Gateway Real PIX & Cartão (Mercado Pago / Pagar.me / Asaas)',
                  desc: 'Gerar QR Code PIX dinâmico com webhook automático de confirmação de pagamento.',
                },
                {
                  title: 'Cotação Real de Frete (Melhor Envio / Frenet API)',
                  desc: 'Cálculo exato por peso/cubagem das peças e geração automática de etiqueta logística.',
                },
                {
                  title: 'Painel Administrativo + Banco de Dados (Supabase / Prisma)',
                  desc: 'Cadastro de coleções, controle de estoque por grade (PP–GG) e gestão de cupons em tempo real.',
                },
                {
                  title: 'Catálogo Integrado ao Instagram Shopping & Meta Pixel',
                  desc: 'Feed XML automático para marcar produtos nos Reels/Stories e recuperar sacolas abandonadas.',
                },
                {
                  title: 'PWA Instalável & SEO Estruturado (Schema.org Product)',
                  desc: 'Permitir instalar a VC Closet na tela inicial do celular e exibir preço/estrelas direto no Google.',
                },
              ].map((item) => (
                <li
                  key={item.title}
                  className="p-3.5 rounded-2xl bg-white border border-[#E6DDD0]"
                >
                  <p className="font-semibold flex items-center gap-1.5 text-[#1B1715]">
                    <Lightbulb className="w-3.5 h-3.5 text-[#C5A47E] shrink-0" />
                    <span>{item.title}</span>
                  </p>
                  <p className="text-[#6E655F] mt-1 leading-relaxed">
                    {item.desc}
                  </p>
                </li>
              ))}
            </ul>
          </div>

          <div className="p-4 rounded-2xl bg-[#EAF4EE] border border-[#2D6A4F]/20 flex items-center gap-3 text-xs text-[#2D6A4F] font-medium">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>
              Consulte também o arquivo <strong>AUDITORIA.md</strong> na raiz do projeto para o relatório técnico completo.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
