import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { COUPONS, FREE_SHIPPING_THRESHOLD, PRODUCTS } from '../data/catalog';
import {
  CartItem,
  ColorVariant,
  CouponItem,
  Product,
  ShippingQuote,
  SizeCode,
} from '../types/shop';
import { calculateShippingQuotes } from '../utils/formatters';

interface ToastState {
  id: number;
  title: string;
  subtitle?: string;
}

interface ShopContextValue {
  products: Product[];
  isLoadingCatalog: boolean;
  refreshStorefront: () => Promise<void>;

  cart: CartItem[];
  wishlistIds: string[];
  recommendedSize: SizeCode | null;
  setRecommendedSize: (size: SizeCode | null) => void;
  addToCart: (
    product: Product,
    size: SizeCode,
    color?: ColorVariant,
    quantity?: number,
    openBagAfter?: boolean
  ) => void;
  updateQuantity: (key: string, delta: number) => void;
  removeFromCart: (key: string) => void;
  clearCart: () => void;
  toggleWishlist: (product: Product) => void;
  isWishlisted: (productId: string) => boolean;

  // UI Drawers & Modals
  isCartOpen: boolean;
  setIsCartOpen: (open: boolean) => void;
  isMobileMenuOpen: boolean;
  setIsMobileMenuOpen: (open: boolean) => void;
  isFittingRoomOpen: boolean;
  setIsFittingRoomOpen: (open: boolean) => void;
  isCheckoutOpen: boolean;
  setIsCheckoutOpen: (open: boolean) => void;
  isAuditOpen: boolean;
  setIsAuditOpen: (open: boolean) => void;
  activeProduct: Product | null;
  setActiveProduct: (product: Product | null) => void;

  // Totals, Coupons & Shipping
  availableCoupons: CouponItem[];
  cartCount: number;
  subtotal: number;
  discountAmount: number;
  subtotalAfterDiscount: number;
  freeShippingRemaining: number;
  appliedCoupon: string | null;
  applyCoupon: (code: string) => { ok: boolean; message: string };
  removeCoupon: () => void;

  cep: string;
  setCep: (val: string) => void;
  shippingQuotes: ShippingQuote[] | null;
  selectedShippingId: string;
  setSelectedShippingId: (id: string) => void;
  selectedShippingMethodLabel: string;
  shippingCost: number;
  finalTotalCard: number;
  finalTotalPix: number;

  // Notifications
  toast: ToastState | null;
  showToast: (title: string, subtitle?: string) => void;
}

const ShopContext = createContext<ShopContextValue | undefined>(undefined);

const STORAGE_KEYS = {
  CART: 'vccloset_cart_v2',
  WISHLIST: 'vccloset_wishlist_v2',
  SIZE: 'vccloset_recommended_size_v2',
  CEP: 'vccloset_cep_v2',
};

export const ShopProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [products, setProducts] = useState<Product[]>(PRODUCTS);
  const [availableCoupons, setAvailableCoupons] = useState<CouponItem[]>(() =>
    Object.values(COUPONS).map((c) => ({
      ...c,
      isActive: true,
      usageCount: 0,
    }))
  );
  const [isLoadingCatalog, setIsLoadingCatalog] = useState<boolean>(false);

  const [cart, setCart] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.CART);
      if (!saved) return [];
      const parsed = JSON.parse(saved) as CartItem[];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  });

  const [wishlistIds, setWishlistIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEYS.WISHLIST);
      return saved ? (JSON.parse(saved) as string[]) : ['vc-01'];
    } catch {
      return ['vc-01'];
    }
  });

  const [recommendedSize, setRecommendedSizeState] = useState<SizeCode | null>(
    () => {
      try {
        const saved = localStorage.getItem(STORAGE_KEYS.SIZE);
        return saved ? (saved as SizeCode) : null;
      } catch {
        return null;
      }
    }
  );

  const [cep, setCepState] = useState<string>(() => {
    try {
      return localStorage.getItem(STORAGE_KEYS.CEP) || '';
    } catch {
      return '';
    }
  });

  const [selectedShippingId, setSelectedShippingId] = useState<string>('pac');
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);

  // Modals & Drawers
  const [isCartOpen, setIsCartOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [isFittingRoomOpen, setIsFittingRoomOpen] = useState(false);
  const [isCheckoutOpen, setIsCheckoutOpen] = useState(false);
  const [isAuditOpen, setIsAuditOpen] = useState(false);
  const [activeProduct, setActiveProduct] = useState<Product | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const refreshStorefront = useCallback(async () => {
    setIsLoadingCatalog(true);
    try {
      const res = await fetch('/api/storefront');
      if (!res.ok) return;
      const data = (await res.json()) as {
        products: Product[];
        coupons: CouponItem[];
      };
      if (Array.isArray(data.products) && data.products.length > 0) {
        setProducts(data.products);
      } else if (Array.isArray(data.products)) {
        setProducts(data.products);
      }
      if (Array.isArray(data.coupons)) {
        setAvailableCoupons(data.coupons);
      }
    } catch {
      // fallback to local seed gracefully if offline
    } finally {
      setIsLoadingCatalog(false);
    }
  }, []);

  useEffect(() => {
    void refreshStorefront();
  }, [refreshStorefront]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.CART, JSON.stringify(cart));
    } catch {
      // ignore
    }
  }, [cart]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEYS.WISHLIST, JSON.stringify(wishlistIds));
    } catch {
      // ignore
    }
  }, [wishlistIds]);

  // Keep cart & activeProduct synced with live DB products
  useEffect(() => {
    setCart((prev) =>
      prev.map((item) => {
        const fresh = products.find((p) => p.id === item.product.id);
        return fresh ? { ...item, product: fresh } : item;
      })
    );
    setActiveProduct((prev) => {
      if (!prev) return null;
      return products.find((p) => p.id === prev.id) || prev;
    });
  }, [products]);

  const setRecommendedSize = (size: SizeCode | null) => {
    setRecommendedSizeState(size);
    try {
      if (size) localStorage.setItem(STORAGE_KEYS.SIZE, size);
      else localStorage.removeItem(STORAGE_KEYS.SIZE);
    } catch {
      // ignore
    }
  };

  const setCep = (val: string) => {
    setCepState(val);
    try {
      localStorage.setItem(STORAGE_KEYS.CEP, val);
    } catch {
      // ignore
    }
  };

  const showToast = (title: string, subtitle?: string) => {
    const id = Date.now();
    setToast({ id, title, subtitle });
    setTimeout(() => {
      setToast((prev) => (prev?.id === id ? null : prev));
    }, 3400);
  };

  const addToCart = (
    product: Product,
    size: SizeCode,
    color?: ColorVariant,
    quantity = 1,
    openBagAfter = true
  ) => {
    const chosenColor = color || product.colors[0] || { name: 'Padrão', hex: '#DFD3C3' };
    const maxStock = product.stockBySize ? product.stockBySize[size] ?? 99 : 99;

    if (maxStock <= 0) {
      showToast(
        `Tamanho ${size} esgotado`,
        'Selecione outro tamanho ou solicite aviso de reposição.'
      );
      return;
    }

    const key = `${product.id}-${size}-${chosenColor.name}`;

    let blockedByStock = false;
    setCart((prev) => {
      const existing = prev.find((item) => item.key === key);
      if (existing) {
        if (existing.quantity + quantity > maxStock) {
          blockedByStock = true;
          return prev;
        }
        return prev.map((item) =>
          item.key === key
            ? { ...item, quantity: item.quantity + quantity }
            : item
        );
      }
      return [
        ...prev,
        {
          key,
          product,
          selectedSize: size,
          selectedColor: chosenColor,
          quantity: Math.min(quantity, maxStock),
        },
      ];
    });

    if (blockedByStock) {
      showToast(
        `Limite de estoque atingido`,
        `Temos apenas ${maxStock} un. de ${product.name} no tam. ${size}.`
      );
      return;
    }

    showToast(
      'Peça adicionada à sacola',
      `${product.name} • Tam. ${size} (${chosenColor.name})`
    );

    if (openBagAfter) {
      setIsCartOpen(true);
    }
  };

  const updateQuantity = (key: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) => {
          if (item.key !== key) return item;
          const maxStock = item.product.stockBySize
            ? item.product.stockBySize[item.selectedSize] ?? 99
            : 99;
          const nextQty = item.quantity + delta;
          if (nextQty > maxStock) {
            showToast(
              'Quantidade máxima disponível',
              `Restam ${maxStock} unidades no tamanho ${item.selectedSize}.`
            );
            return item;
          }
          return { ...item, quantity: Math.max(0, nextQty) };
        })
        .filter((item) => item.quantity > 0)
    );
  };

  const removeFromCart = (key: string) => {
    setCart((prev) => prev.filter((item) => item.key !== key));
  };

  const clearCart = () => {
    setCart([]);
    setAppliedCoupon(null);
  };

  const toggleWishlist = (product: Product) => {
    setWishlistIds((prev) => {
      const exists = prev.includes(product.id);
      if (exists) {
        showToast('Removido dos Favoritos', product.name);
        return prev.filter((id) => id !== product.id);
      } else {
        showToast('Salvo nos seus Favoritos ♥', product.name);
        return [...prev, product.id];
      }
    });
  };

  const isWishlisted = (productId: string) => wishlistIds.includes(productId);

  const cartCount = useMemo(
    () => cart.reduce((acc, item) => acc + item.quantity, 0),
    [cart]
  );

  const subtotal = useMemo(
    () =>
      Number(
        cart
          .reduce((acc, item) => acc + item.product.price * item.quantity, 0)
          .toFixed(2)
      ),
    [cart]
  );

  const discountAmount = useMemo(() => {
    if (!appliedCoupon) return 0;
    const coupon = availableCoupons.find(
      (c) => c.code.toUpperCase() === appliedCoupon.toUpperCase() && c.isActive
    );
    if (!coupon || subtotal < coupon.minSubtotal) return 0;
    return Number(((subtotal * coupon.discountPercent) / 100).toFixed(2));
  }, [appliedCoupon, availableCoupons, subtotal]);

  const subtotalAfterDiscount = useMemo(
    () => Math.max(0, Number((subtotal - discountAmount).toFixed(2))),
    [subtotal, discountAmount]
  );

  const freeShippingRemaining = useMemo(
    () =>
      Math.max(
        0,
        Number((FREE_SHIPPING_THRESHOLD - subtotalAfterDiscount).toFixed(2))
      ),
    [subtotalAfterDiscount]
  );

  const applyCoupon = (rawCode: string): { ok: boolean; message: string } => {
    const normalized = rawCode.trim().toUpperCase();
    if (!normalized) {
      return { ok: false, message: 'Digite um código de cupom.' };
    }
    const coupon = availableCoupons.find(
      (c) => c.code.toUpperCase() === normalized && c.isActive
    );
    if (!coupon) {
      const codesHint = availableCoupons
        .filter((c) => c.isActive)
        .slice(0, 2)
        .map((c) => c.code)
        .join(' ou ');
      return {
        ok: false,
        message: codesHint
          ? `Cupom inválido. Experimente ${codesHint}.`
          : 'Cupom inválido ou expirado.',
      };
    }
    if (subtotal < coupon.minSubtotal) {
      return {
        ok: false,
        message: `Este cupom requer compras acima de R$ ${coupon.minSubtotal}.`,
      };
    }
    setAppliedCoupon(coupon.code);
    showToast(`Cupom ${coupon.code} aplicado!`, coupon.description);
    return { ok: true, message: coupon.description };
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
  };

  const shippingQuotes = useMemo(
    () => calculateShippingQuotes(cep, subtotalAfterDiscount),
    [cep, subtotalAfterDiscount]
  );

  const chosenShippingQuote = useMemo(() => {
    if (!shippingQuotes) return null;
    return (
      shippingQuotes.find((q) => q.id === selectedShippingId) ||
      shippingQuotes[0] ||
      null
    );
  }, [shippingQuotes, selectedShippingId]);

  const shippingCost = useMemo(() => {
    if (cart.length === 0) return 0;
    if (!chosenShippingQuote) return 0;
    return chosenShippingQuote.price;
  }, [cart.length, chosenShippingQuote]);

  const selectedShippingMethodLabel = useMemo(() => {
    if (chosenShippingQuote) return chosenShippingQuote.method;
    return subtotalAfterDiscount >= FREE_SHIPPING_THRESHOLD
      ? 'Entrega Padrão (Frete Grátis)'
      : 'Entrega Padrão';
  }, [chosenShippingQuote, subtotalAfterDiscount]);

  const finalTotalCard = useMemo(
    () => Number((subtotalAfterDiscount + shippingCost).toFixed(2)),
    [subtotalAfterDiscount, shippingCost]
  );

  const finalTotalPix = useMemo(() => {
    const pixMerchandise = Number((subtotalAfterDiscount * 0.95).toFixed(2));
    return Number((pixMerchandise + shippingCost).toFixed(2));
  }, [subtotalAfterDiscount, shippingCost]);

  const value: ShopContextValue = {
    products,
    isLoadingCatalog,
    refreshStorefront,
    cart,
    wishlistIds,
    recommendedSize,
    setRecommendedSize,
    addToCart,
    updateQuantity,
    removeFromCart,
    clearCart,
    toggleWishlist,
    isWishlisted,
    isCartOpen,
    setIsCartOpen,
    isMobileMenuOpen,
    setIsMobileMenuOpen,
    isFittingRoomOpen,
    setIsFittingRoomOpen,
    isCheckoutOpen,
    setIsCheckoutOpen,
    isAuditOpen,
    setIsAuditOpen,
    activeProduct,
    setActiveProduct,
    availableCoupons,
    cartCount,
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
    selectedShippingMethodLabel,
    shippingCost,
    finalTotalCard,
    finalTotalPix,
    toast,
    showToast,
  };

  return <ShopContext.Provider value={value}>{children}</ShopContext.Provider>;
};

export function useShop(): ShopContextValue {
  const ctx = useContext(ShopContext);
  if (!ctx) {
    throw new Error('useShop must be used inside ShopProvider');
  }
  return ctx;
}
