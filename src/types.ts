export type CategoryId = 'academia' | 'tirzepatidas' | 'hormonios' | 'botox';

export type AvailabilityStatus = 'disponivel' | 'sob_consulta' | 'indisponivel';

export type RegulatoryMode = 'commercial' | 'prescription_info' | 'sanitary_info' | 'professional_info';

export type VisualVariant =
  | 'whey'
  | 'omega'
  | 'creatine'
  | 'tirzepatida_vial'
  | 'tirzepatida_pen'
  | 'hormone_vial'
  | 'hormone_ampoule'
  | 'botox_100'
  | 'botox_50';

export type BrazilRegion = 'Sul' | 'Sudeste' | 'Centro-Oeste' | 'Nordeste' | 'Norte';

export interface CategoryMeta {
  id: CategoryId;
  title: string;
  shortLabel: string;
  subtitle: string;
  description: string;
  regulatorySummary: string;
  regulatoryMode: RegulatoryMode;
  imageUrl: string;
  iconName: 'Dumbbell' | 'Activity' | 'ShieldCheck' | 'Sparkles';
}

export interface Product {
  id: string;
  name: string;
  category: CategoryId;
  description: string;
  technicalDetails: string;
  price: number;
  shippingFee?: number;
  sku: string;
  availability: AvailabilityStatus;
  allowDirectCart: boolean;
  regulatoryNotice: string;
  imageUrl?: string;
  visualVariant: VisualVariant;
  featured?: boolean;
  featuredOrder?: number;
  updatedAt: string;
}

export interface CartItem {
  product: Product;
  quantity: number;
}

export interface InstallmentOption {
  installments: number;
  monthlyAmount: number;
  totalAmount: number;
  hasInterest: boolean;
  monthlyRateLabel: string;
}

export type PixKeyType = 'cpf' | 'cnpj' | 'phone' | 'email' | 'random';

export interface PaymentSettings {
  pixKey: string;
  pixKeyType: PixKeyType;
  pixMerchantName: string;
  pixMerchantCity: string;
  infinitePayHandle: string;
}

export interface CheckoutAddress {
  cep: string;
  residenceNumber: string;
  streetName: string;
  neighborhood: string;
  referencePoint: string;
  cityState: string;
  uf?: string;
  region?: BrazilRegion;
  estimatedDelivery?: string;
}

export interface CheckoutOrder {
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  address: CheckoutAddress;
  paymentMethod: 'credit_card' | 'pix' | 'whatsapp_assisted';
  installments: number;
  subtotalAmount: number;
  shippingFee: number;
  totalAmount: number;
  items: CartItem[];
  createdAt: string;
  infinitePayUrl?: string;
  pixPayload?: string;
}

export type LegalDocumentKey = 'about' | 'contact' | 'privacy' | 'terms' | 'returns' | 'regulatory';

export type OrderStatus =
  | 'aguardando_pagamento'
  | 'pago'
  | 'em_separacao'
  | 'enviado'
  | 'entregue'
  | 'cancelado';

export interface OrderItemSnapshot {
  productId: string;
  name: string;
  sku: string;
  quantity: number;
  unitPrice: number;
}

export interface OrderRecord {
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  address: CheckoutAddress;
  paymentMethod: 'credit_card' | 'pix' | 'whatsapp_assisted';
  subtotalAmount: number;
  shippingFee: number;
  totalAmount: number;
  items: OrderItemSnapshot[];
  status: OrderStatus;
  createdAt: string;
  updatedAt?: string;
  infinitePayUrl?: string;
}

