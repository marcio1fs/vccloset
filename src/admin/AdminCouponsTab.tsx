import React, { useState } from 'react';
import { Plus, Power, Tag, Trash2 } from 'lucide-react';
import { CouponItem } from '../types/shop';
import { formatBRL } from '../utils/formatters';

interface AdminCouponsTabProps {
  coupons: CouponItem[];
  onCreateCoupon: (payload: {
    code: string;
    discountPercent: number;
    minSubtotal: number;
    description: string;
  }) => Promise<void>;
  onToggleCoupon: (code: string) => Promise<void>;
  onDeleteCoupon: (code: string) => Promise<void>;
}

export const AdminCouponsTab: React.FC<AdminCouponsTabProps> = ({
  coupons,
  onCreateCoupon,
  onToggleCoupon,
  onDeleteCoupon,
}) => {
  const [code, setCode] = useState('');
  const [discountPercent, setDiscountPercent] = useState('12');
  const [minSubtotal, setMinSubtotal] = useState('0');
  const [description, setDescription] = useState('');
  const [creating, setCreating] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;
    setCreating(true);
    try {
      await onCreateCoupon({
        code: code.trim().toUpperCase(),
        discountPercent: Number(discountPercent),
        minSubtotal: Number(minSubtotal || 0),
        description:
          description.trim() ||
          `${discountPercent}% OFF promocional VC Closet`,
      });
      setCode('');
      setDescription('');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Create Coupon Card */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-5 bg-white rounded-2xl border border-[#E6DDD0] p-5 sm:p-6 space-y-4 h-fit"
      >
        <div className="flex items-center gap-2">
          <Tag className="w-5 h-5 text-[#9E533E]" />
          <h3 className="font-editorial text-2xl font-semibold text-[#1B1715]">
            Novo Cupom Promocional
          </h3>
        </div>

        <div>
          <label className="text-xs font-semibold text-[#1B1715] block mb-1">
            Código do Cupom *
          </label>
          <input
            type="text"
            required
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="Ex: VERAO15"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6DDD0] text-sm font-bold uppercase tracking-wider outline-none focus:border-[#9E533E]"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs font-semibold text-[#1B1715] block mb-1">
              Desconto (%) *
            </label>
            <input
              type="number"
              min={1}
              max={80}
              required
              value={discountPercent}
              onChange={(e) => setDiscountPercent(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6DDD0] text-sm font-semibold outline-none"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-[#1B1715] block mb-1">
              Pedido Mínimo (R$)
            </label>
            <input
              type="number"
              min={0}
              value={minSubtotal}
              onChange={(e) => setMinSubtotal(e.target.value)}
              className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6DDD0] text-sm outline-none"
            />
          </div>
        </div>

        <div>
          <label className="text-xs font-semibold text-[#1B1715] block mb-1">
            Descrição para a Cliente
          </label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="15% OFF na Coleção Cápsula"
            className="w-full px-3.5 py-2.5 rounded-xl bg-[#FAF7F2] border border-[#E6DDD0] text-xs sm:text-sm outline-none"
          />
        </div>

        <button
          type="submit"
          disabled={creating}
          className="w-full py-3.5 px-5 rounded-full bg-[#1B1715] hover:bg-[#9E533E] text-white text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors min-h-[44px]"
        >
          <Plus className="w-4 h-4" />
          <span>{creating ? 'Criando...' : 'Ativar Novo Cupom'}</span>
        </button>
      </form>

      {/* Active & Inactive Coupons List */}
      <div className="lg:col-span-7 space-y-3">
        {coupons.map((c) => (
          <div
            key={c.code}
            className={`bg-white rounded-2xl border p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              c.isActive
                ? 'border-[#E6DDD0]'
                : 'border-dashed border-[#C5A47E] opacity-70'
            }`}
          >
            <div>
              <div className="flex items-center gap-2.5">
                <span className="px-3 py-1 rounded-lg bg-[#1B1715] text-[#E8D2B5] font-mono text-xs sm:text-sm font-bold tracking-wider">
                  {c.code}
                </span>
                <span className="text-sm font-bold text-[#9E533E]">
                  {c.discountPercent}% OFF
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                    c.isActive
                      ? 'bg-[#EAF4EE] text-[#2D6A4F]'
                      : 'bg-gray-200 text-gray-700'
                  }`}
                >
                  {c.isActive ? 'Ativo na Sacola' : 'Pausado'}
                </span>
              </div>
              <p className="text-xs text-[#1B1715] mt-2">{c.description}</p>
              <p className="text-[11px] text-[#6E655F] mt-0.5">
                Mínimo: {c.minSubtotal > 0 ? formatBRL(c.minSubtotal) : 'Sem valor mínimo'}{' '}
                • Utilizado <strong>{c.usageCount}x</strong>
              </p>
            </div>

            <div className="flex items-center gap-2 self-end sm:self-auto">
              <button
                type="button"
                onClick={() => void onToggleCoupon(c.code)}
                className="px-3 py-2 rounded-xl bg-[#F3EDE4] hover:bg-[#E6DDD0] text-xs font-semibold text-[#1B1715] inline-flex items-center gap-1.5"
              >
                <Power className="w-3.5 h-3.5" />
                <span>{c.isActive ? 'Pausar' : 'Ativar'}</span>
              </button>
              <button
                type="button"
                onClick={() => void onDeleteCoupon(c.code)}
                className="w-9 h-9 rounded-xl border border-[#E6DDD0] hover:bg-red-50 hover:text-red-600 flex items-center justify-center text-[#6E655F]"
                title="Excluir cupom"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
