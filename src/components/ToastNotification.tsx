import React from 'react';
import { CheckCircle2, MessageCircle } from 'lucide-react';
import { useShop } from '../context/ShopContext';
import { buildWhatsAppStylistUrl } from '../utils/formatters';

export const ToastAndFloatingActions: React.FC = () => {
  const { toast } = useShop();

  return (
    <>
      {/* Live Toast Feedback */}
      {toast && (
        <div
          role="status"
          aria-live="polite"
          className="fixed top-20 sm:top-24 right-4 left-4 sm:left-auto sm:max-w-sm z-50 bg-[#1B1715] text-[#FAF7F2] px-4 py-3.5 rounded-2xl shadow-xl border border-white/10 flex items-start gap-3 animate-fade-in"
        >
          <CheckCircle2 className="w-5 h-5 text-[#C5A47E] shrink-0 mt-0.5" />
          <div className="min-w-0">
            <p className="text-xs sm:text-sm font-semibold">{toast.title}</p>
            {toast.subtitle && (
              <p className="text-[11px] text-[#FAF7F2]/75 truncate mt-0.5">
                {toast.subtitle}
              </p>
            )}
          </div>
        </div>
      )}

      {/* Floating WhatsApp Personal Stylist Button (Positioned above MobileBottomNav on mobile, bottom-right on tablet/desktop) */}
      <a
        href={buildWhatsAppStylistUrl(
          'Olá! Estou visitando a loja online VC Closet e gostaria de atendimento.'
        )}
        target="_blank"
        rel="noreferrer"
        aria-label="Atendimento via WhatsApp"
        title="Falar com Personal Stylist no WhatsApp"
        className="fixed bottom-20 md:bottom-6 right-4 sm:right-6 z-30 inline-flex items-center gap-2 px-3.5 py-3 sm:px-4 sm:py-3 rounded-full bg-[#2D6A4F] hover:bg-[#23533D] text-white shadow-lg transition-transform hover:scale-105"
      >
        <MessageCircle className="w-5 h-5" />
        <span className="hidden sm:inline text-xs font-semibold tracking-wide">
          Consultora Online
        </span>
      </a>
    </>
  );
};
