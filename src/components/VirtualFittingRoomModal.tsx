import React, { useMemo, useState } from 'react';
import { Check, Ruler, Sparkles, X } from 'lucide-react';
import { SIZE_GUIDE } from '../data/catalog';
import { useShop } from '../context/ShopContext';
import { SizeCode } from '../types/shop';

export const VirtualFittingRoomModal: React.FC = () => {
  const {
    isFittingRoomOpen,
    setIsFittingRoomOpen,
    recommendedSize,
    setRecommendedSize,
    showToast,
  } = useShop();

  const [heightCm, setHeightCm] = useState<number>(165);
  const [weightKg, setWeightKg] = useState<number>(62);
  const [fitPreference, setFitPreference] = useState<
    'justo' | 'regular' | 'soltinho'
  >('regular');

  const calculatedSize = useMemo<SizeCode>(() => {
    // Realistic Brazilian apparel anthropometric estimation using BMI + stature adjustment
    const heightM = heightCm / 100;
    const bmi = weightKg / (heightM * heightM);

    let score = 0;
    if (weightKg < 52 || bmi < 19.2) score = 0; // PP
    else if (weightKg < 60 || bmi < 21.8) score = 1; // P
    else if (weightKg < 69 || bmi < 24.8) score = 2; // M
    else if (weightKg < 79 || bmi < 28.0) score = 3; // G
    else score = 4; // GG

    if (heightCm >= 175 && score < 4) score += 1;
    if (fitPreference === 'justo' && score > 0) score -= 1;
    if (fitPreference === 'soltinho' && score < 4) score += 1;

    const map: SizeCode[] = ['PP', 'P', 'M', 'G', 'GG'];
    return map[Math.min(4, Math.max(0, score))];
  }, [heightCm, weightKg, fitPreference]);

  if (!isFittingRoomOpen) return null;

  const matchedGuide =
    SIZE_GUIDE.find((g) => g.size === calculatedSize) || SIZE_GUIDE[2];

  const handleSaveSize = () => {
    setRecommendedSize(calculatedSize);
    setIsFittingRoomOpen(false);
    showToast(
      `Tamanho ${calculatedSize} salvo no seu perfil!`,
      'Destacamos sua recomendação em todas as peças da loja.'
    );
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Provador Virtual VC Closet"
    >
      <div
        className="fixed inset-0 bg-black/55 backdrop-blur-xs"
        onClick={() => setIsFittingRoomOpen(false)}
      />

      <div className="relative z-10 w-full sm:max-w-lg bg-[#FAF7F2] rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden animate-slide-up">
        <div className="p-5 sm:p-7">
          <div className="flex items-start justify-between gap-4 pb-4 border-b border-[#E6DDD0]">
            <div>
              <span className="inline-flex items-center gap-1.5 text-[11px] uppercase tracking-[0.22em] text-[#9E533E] font-semibold">
                <Sparkles className="w-3.5 h-3.5" />
                Provador Inteligente
              </span>
              <h2 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#1B1715] mt-0.5">
                Descubra seu tamanho ideal
              </h2>
            </div>
            <button
              type="button"
              onClick={() => setIsFittingRoomOpen(false)}
              className="w-10 h-10 rounded-full bg-[#F3EDE4] flex items-center justify-center text-[#1B1715]"
              aria-label="Fechar provador"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          <div className="mt-5 space-y-5">
            {/* Height Slider */}
            <div>
              <div className="flex justify-between text-xs sm:text-sm mb-1.5">
                <span className="font-semibold text-[#1B1715]">Sua Altura</span>
                <span className="font-bold text-[#9E533E]">
                  {(heightCm / 100).toFixed(2)} m ({heightCm} cm)
                </span>
              </div>
              <input
                type="range"
                min={148}
                max={185}
                value={heightCm}
                onChange={(e) => setHeightCm(Number(e.target.value))}
                className="w-full accent-[#9E533E] h-2 bg-[#E6DDD0] rounded-lg cursor-pointer"
              />
            </div>

            {/* Weight Slider */}
            <div>
              <div className="flex justify-between text-xs sm:text-sm mb-1.5">
                <span className="font-semibold text-[#1B1715]">Seu Peso Aproximado</span>
                <span className="font-bold text-[#9E533E]">{weightKg} kg</span>
              </div>
              <input
                type="range"
                min={44}
                max={105}
                value={weightKg}
                onChange={(e) => setWeightKg(Number(e.target.value))}
                className="w-full accent-[#9E533E] h-2 bg-[#E6DDD0] rounded-lg cursor-pointer"
              />
            </div>

            {/* Fit Preference */}
            <div>
              <span className="text-xs sm:text-sm font-semibold text-[#1B1715] block mb-2">
                Como você prefere o caimento?
              </span>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'justo', label: 'Mais Justo' },
                    { id: 'regular', label: 'Fiel ao Corpo' },
                    { id: 'soltinho', label: 'Mais Soltinho' },
                  ] as const
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setFitPreference(opt.id)}
                    className={`py-2.5 px-2 rounded-xl text-xs font-semibold transition-all min-h-[42px] ${
                      fitPreference === opt.id
                        ? 'bg-[#1B1715] text-white'
                        : 'bg-white border border-[#E6DDD0] text-[#1B1715]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Live Recommendation Box */}
            <div className="p-4 rounded-2xl bg-white border border-[#C5A47E] flex items-center justify-between gap-4">
              <div className="flex items-center gap-3.5">
                <div className="w-14 h-14 rounded-2xl bg-[#9E533E] text-white font-editorial text-2xl font-bold flex items-center justify-center shrink-0">
                  {calculatedSize}
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wider font-semibold text-[#9E533E]">
                    Recomendação VC Closet
                  </p>
                  <p className="text-sm font-semibold text-[#1B1715]">
                    Tamanho {calculatedSize} (Manequim {matchedGuide.numeric})
                  </p>
                  <p className="text-[11px] text-[#6E655F] mt-0.5">
                    Busto {matchedGuide.bust} • Cintura {matchedGuide.waist} •
                    Quadril {matchedGuide.hips}
                  </p>
                </div>
              </div>
              <Ruler className="w-5 h-5 text-[#C5A47E] hidden sm:block shrink-0" />
            </div>
          </div>

          <div className="mt-6 flex items-center gap-3 pb-safe">
            {recommendedSize && (
              <button
                type="button"
                onClick={() => {
                  setRecommendedSize(null);
                  setIsFittingRoomOpen(false);
                }}
                className="px-4 py-3.5 rounded-full border border-[#E6DDD0] text-xs font-semibold text-[#6E655F] hover:text-[#1B1715]"
              >
                Limpar
              </button>
            )}
            <button
              type="button"
              onClick={handleSaveSize}
              className="flex-1 py-3.5 px-6 rounded-full bg-[#1B1715] hover:bg-[#9E533E] text-white text-sm font-semibold flex items-center justify-center gap-2 transition-colors min-h-[48px]"
            >
              <Check className="w-4 h-4" />
              <span>Aplicar Tamanho {calculatedSize} na Loja</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
