export type CategorySlug =
  | 'todos'
  | 'vestidos'
  | 'alfaiataria'
  | 'blusas-trico'
  | 'conjuntos-macacoes'
  | 'saias';

export type SizeCode = 'PP' | 'P' | 'M' | 'G' | 'GG';

export const ALL_SIZES: SizeCode[] = ['PP', 'P', 'M', 'G', 'GG'];

export type SortOption =
  | 'destaques'
  | 'lancamentos'
  | 'menor-preco'
  | 'maior-preco'
  | 'melhor-avaliados';

export interface ColorVariant {
  name: string;
  hex: string;
}

export interface SizeMeasurement {
  size: SizeCode;
  numeric: string;
  bust: string;
  waist: string;
  hips: string;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  subtitle: string;
  category: Exclude<CategorySlug, 'todos'>;
  categoryLabel: string;
  price: number;
  originalPrice?: number;
  image: string;
  gallery?: string[];
  colors: ColorVariant[];
  sizes: SizeCode[];
  outOfStockSizes?: SizeCode[];
  stockBySize?: Record<SizeCode, number>;
  totalStock?: number;
  fabric: string;
  fitNotes: string;
  modelInfo: string;
  careInstructions: string[];
  rating: number;
  reviewCount: number;
  isNew?: boolean;
  isBestSeller?: boolean;
  isLimited?: boolean;
  isActive?: boolean;
}

export interface CartItem {
  key: string;
  product: Product;
  selectedSize: SizeCode;
  selectedColor: ColorVariant;
  quantity: number;
}

export interface ShippingQuote {
  id: string;
  method: string;
  price: number;
  days: string;
  region: string;
}

export interface CustomerReview {
  id: string;
  author: string;
  city: string;
  purchasedItem: string;
  purchasedSize: SizeCode;
  heightCm: number;
  rating: number;
  comment: string;
  date: string;
}

export interface CouponItem {
  code: string;
  discountPercent: number;
  minSubtotal: number;
  description: string;
  isActive: boolean;
  usageCount: number;
  createdAt?: string;
}

export type OrderStatus =
  | 'pendente'
  | 'pago'
  | 'separacao'
  | 'enviado'
  | 'entregue'
  | 'cancelado';

export interface OrderItemDTO {
  id?: number;
  productId: string;
  productName: string;
  productImage: string;
  size: SizeCode;
  colorName: string;
  unitPrice: number;
  quantity: number;
}

export interface ExchangeRequestDTO {
  id: string;
  orderId: string;
  customerName: string;
  customerContact: string;
  productName: string;
  currentSize: SizeCode;
  desiredSize: SizeCode | null;
  requestType: 'troca_tamanho' | 'devolucao';
  reason: string;
  status: 'solicitado' | 'aprovado' | 'concluido';
  reversePostageCode: string;
  createdAt: string;
}

export interface TrackingStepDTO {
  key: 'recebido' | 'pagamento' | 'separacao' | 'transito' | 'entregue';
  title: string;
  description: string;
  location?: string;
  timestamp?: string;
  state: 'completed' | 'current' | 'upcoming' | 'cancelled';
}

export interface OrderDTO {
  id: string;
  customerName: string;
  customerPhone: string;
  customerEmail?: string;
  customerCpf?: string;
  customerCep: string;
  customerAddress: string;
  paymentMethod: 'pix' | 'cartao';
  shippingMethod: string;
  shippingCost: number;
  subtotal: number;
  discountAmount: number;
  couponCode?: string | null;
  total: number;
  status: OrderStatus;
  trackingCode?: string | null;
  notes?: string | null;
  createdAt: string;
  updatedAt: string;
  items: OrderItemDTO[];
  exchangeRequests?: ExchangeRequestDTO[];
  trackingSteps?: TrackingStepDTO[];
  estimatedDelivery?: string;
  payment?: PaymentTransactionDTO | null;
}

export interface RestockRequestDTO {
  id: number;
  productId: string;
  productName: string;
  size: SizeCode;
  customerContact: string;
  notified: boolean;
  createdAt: string;
}

export interface DatabaseStatusDTO {
  configuredProvider: 'neon-postgresql' | 'sqlite-local';
  activeEngine: 'postgresql' | 'sqlite-fallback';
  host: string | null;
  database: string | null;
  user: string | null;
  sslEnabled: boolean;
  channelBinding: boolean;
  connectedToNeon: boolean;
  fallbackReason: string | null;
  lastCheckedAt: string;
}

export type CloudStorageProvider =
  | 'neon-vault'
  | 'cloudinary'
  | 's3-r2'
  | 'vercel-blob';

export interface MediaAssetDTO {
  id: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
  width: number | null;
  height: number | null;
  provider: CloudStorageProvider;
  url: string;
  createdAt: string;
}

export interface StorageConfigStatusDTO {
  activeProvider: CloudStorageProvider;
  configuredViaEnv: boolean;
  cloudinaryCloudName?: string;
  cloudinaryUploadPreset?: string;
  s3Bucket?: string;
  s3Endpoint?: string;
  s3Region?: string;
  s3PublicUrl?: string;
  hasVercelBlobToken?: boolean;
  totalAssets: number;
  totalBytes: number;
}

export type PaymentGatewayProvider =
  | 'atelier-pix'
  | 'mercadopago'
  | 'asaas'
  | 'stripe';

export type PaymentTransactionStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'refunded'
  | 'expired';

export interface PaymentTransactionDTO {
  id: string;
  orderId: string;
  gateway: PaymentGatewayProvider;
  externalId: string | null;
  method: 'pix' | 'cartao';
  amount: number;
  installments: number;
  status: PaymentTransactionStatus;
  pixQrCodeBase64?: string | null;
  pixCopyPaste?: string | null;
  pixExpiresAt?: string | null;
  cardBrand?: string | null;
  cardLast4?: string | null;
  authorizationCode?: string | null;
  isSandbox: boolean;
  paidAt?: string | null;
  createdAt: string;
}

export interface WebhookEventDTO {
  id: string;
  gateway: PaymentGatewayProvider;
  eventType: string;
  externalId: string | null;
  orderId: string | null;
  signatureValid: boolean;
  processedStatus: string;
  createdAt: string;
}

export interface PaymentConfigStatusDTO {
  activeGateway: PaymentGatewayProvider;
  configuredViaEnv: boolean;
  pixKey: string;
  merchantName: string;
  merchantCity: string;
  hasMercadoPagoToken: boolean;
  mercadoPagoPublicKey?: string;
  hasAsaasApiKey: boolean;
  asaasEnvironment: 'sandbox' | 'production';
  hasStripeSecretKey: boolean;
  stripePublishableKey?: string;
  webhookSecretConfigured: boolean;
}

export interface AdminDashboardStats {
  approvedRevenue: number;
  pendingRevenue: number;
  totalOrders: number;
  averageTicket: number;
  activeProductsCount: number;
  totalUnitsInStock: number;
  lowStockAlerts: {
    productId: string;
    productName: string;
    productImage: string;
    size: SizeCode;
    stock: number;
  }[];
  ordersByStatus: Record<OrderStatus, number>;
  salesByCategory: { categoryLabel: string; revenue: number; units: number }[];
  pendingRestockCount: number;
}
