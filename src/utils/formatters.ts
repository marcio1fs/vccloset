import {
  FREE_SHIPPING_THRESHOLD,
  MAX_INSTALLMENTS,
  PIX_DISCOUNT_RATE,
} from '../data/catalog';
import { ShippingQuote } from '../types/shop';

export function formatBRL(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
}

export function getPixPrice(price: number): number {
  return Number((price * (1 - PIX_DISCOUNT_RATE)).toFixed(2));
}

export function getInstallmentValue(price: number): {
  count: number;
  value: number;
} {
  return {
    count: MAX_INSTALLMENTS,
    value: Number((price / MAX_INSTALLMENTS).toFixed(2)),
  };
}

export function formatCepMask(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

export function formatCpfMask(raw: string): string {
  const d = raw.replace(/\D/g, '').slice(0, 11);
  if (d.length <= 3) return d;
  if (d.length <= 6) return `${d.slice(0, 3)}.${d.slice(3)}`;
  if (d.length <= 9) return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6)}`;
  return `${d.slice(0, 3)}.${d.slice(3, 6)}.${d.slice(6, 9)}-${d.slice(9)}`;
}

export function formatPhoneMask(raw: string): string {
  const d = raw.replace(/\D/g, '').slice(0, 11);
  if (d.length === 0) return '';
  if (d.length <= 2) return `(${d}`;
  if (d.length <= 6) return `(${d.slice(0, 2)}) ${d.slice(2)}`;
  if (d.length <= 10)
    return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
  return `(${d.slice(0, 2)}) ${d.slice(2, 7)}-${d.slice(7)}`;
}

export function formatCardNumberMask(raw: string): string {
  const d = raw.replace(/\D/g, '').slice(0, 16);
  return d.replace(/(\d{4})(?=\d)/g, '$1 ');
}

export function formatCardExpiryMask(raw: string): string {
  const d = raw.replace(/\D/g, '').slice(0, 4);
  if (d.length <= 2) return d;
  return `${d.slice(0, 2)}/${d.slice(2)}`;
}

export function detectCardBrand(raw: string): string {
  const d = raw.replace(/\D/g, '');
  if (!d) return 'Cartão';
  if (/^4/.test(d)) return 'Visa';
  if (/^(5[1-5]|2[2-7])/.test(d)) return 'Mastercard';
  if (/^(4011|4312|4389|4514|4576|5041|5067|5090|6277|6362|6363|650|6516|6550)/.test(d))
    return 'Elo';
  if (/^3[47]/.test(d)) return 'Amex';
  if (/^(606282|3841)/.test(d)) return 'Hipercard';
  return 'Cartão';
}

export function calculateShippingQuotes(
  cepInput: string,
  subtotalAfterDiscount: number
): ShippingQuote[] | null {
  const digits = cepInput.replace(/\D/g, '');
  if (digits.length !== 8) return null;

  const firstDigit = Number(digits[0]);
  let region = 'Brasil';
  let pacPrice = 24.9;
  let pacDays = '5 a 8 dias úteis';
  let sedexPrice = 39.9;
  let sedexDays = '2 a 3 dias úteis';

  if (firstDigit >= 0 && firstDigit <= 3) {
    region = 'Sudeste (SP, RJ, MG, ES)';
    pacPrice = 19.9;
    pacDays = '3 a 5 dias úteis';
    sedexPrice = 31.9;
    sedexDays = '1 a 2 dias úteis';
  } else if (firstDigit === 4 || firstDigit === 5) {
    region = 'Nordeste (BA, SE, PE, AL, PB, RN, CE, PI, MA)';
    pacPrice = 22.9;
    pacDays = '4 a 6 dias úteis';
    sedexPrice = 36.9;
    sedexDays = '2 a 3 dias úteis';
  } else if (firstDigit === 7) {
    region = 'Centro-Oeste (DF, GO, MT, MS)';
    pacPrice = 24.9;
    pacDays = '4 a 7 dias úteis';
    sedexPrice = 38.9;
    sedexDays = '2 a 4 dias úteis';
  } else if (firstDigit === 8 || firstDigit === 9) {
    region = 'Sul (PR, SC, RS)';
    pacPrice = 23.9;
    pacDays = '4 a 6 dias úteis';
    sedexPrice = 35.9;
    sedexDays = '2 a 3 dias úteis';
  } else if (firstDigit === 6) {
    region = 'Norte & Meio-Norte';
    pacPrice = 29.9;
    pacDays = '6 a 10 dias úteis';
    sedexPrice = 46.9;
    sedexDays = '3 a 5 dias úteis';
  }

  const hasFreeShipping = subtotalAfterDiscount >= FREE_SHIPPING_THRESHOLD;

  return [
    {
      id: 'pac',
      method: hasFreeShipping ? 'Entrega Padrão (Frete Grátis)' : 'Correios PAC / Jadlog',
      price: hasFreeShipping ? 0 : pacPrice,
      days: pacDays,
      region,
    },
    {
      id: 'sedex',
      method: 'SEDEX Expresso com Seguro',
      price: hasFreeShipping ? Number((sedexPrice * 0.5).toFixed(2)) : sedexPrice,
      days: sedexDays,
      region,
    },
  ];
}

export const CUSTOMER_LOOKUP_STORAGE_KEY = 'vccloset_customer_lookup_v1';

export function buildWhatsAppStylistUrl(message: string): string {
  const encoded = encodeURIComponent(message);
  return `https://wa.me/5577999990000?text=${encoded}`;
}
