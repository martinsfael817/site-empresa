import { AvailabilityStatus, BrazilRegion, CategoryId, InstallmentOption, Product } from '../types';

export const WHATSAPP_NUMBER = '595994631619';
export const WHATSAPP_DISPLAY = '+595 994 631619';
export const CONTACT_EMAIL = 'atendimento@paraguaiatevoce.com.br';
export const MONTHLY_INTEREST_RATE = 0.0199; // 1,99% a.m. em parcelamentos de 2x a 12x
export const FIXED_SHIPPING_FEE = 50;

export interface DeliveryEstimate {
  region: BrazilRegion;
  minDays: number;
  maxDays: number;
  windowLabel: string;
  dateRangeLabel: string;
  routeLabel: string;
}

export const BRAZIL_REGIONS: BrazilRegion[] = [
  'Sul',
  'Sudeste',
  'Centro-Oeste',
  'Nordeste',
  'Norte',
];

export function formatBRL(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function getProductShippingFee(product: Product): number {
  return typeof product.shippingFee === 'number' && product.shippingFee >= 0
    ? product.shippingFee
    : FIXED_SHIPPING_FEE;
}

function addBusinessDays(startDate: Date, businessDays: number): Date {
  const date = new Date(startDate.getTime());
  let remaining = businessDays;
  while (remaining > 0) {
    date.setDate(date.getDate() + 1);
    const day = date.getDay();
    if (day !== 0 && day !== 6) {
      remaining -= 1;
    }
  }
  return date;
}

function formatShortDateBR(date: Date): string {
  return date.toLocaleDateString('pt-BR', {
    day: '2-digit',
    month: 'short',
  });
}

export function formatEstimatedDateRange(minDays: number, maxDays: number): string {
  const today = new Date();
  const minDate = addBusinessDays(today, Math.max(1, minDays));
  const maxDate = addBusinessDays(today, Math.max(minDays, maxDays));
  return `${formatShortDateBR(minDate)} — ${formatShortDateBR(maxDate)}`;
}

export function getDeliveryEstimateForRegion(region: BrazilRegion): DeliveryEstimate {
  let minDays = 3;
  let maxDays = 5;
  let routeLabel = 'Corredor Logístico Sul / Sudeste';

  switch (region) {
    case 'Sul':
      minDays = 3;
      maxDays = 5;
      routeLabel = 'Rota Expressa Sul';
      break;
    case 'Sudeste':
      minDays = 3;
      maxDays = 5;
      routeLabel = 'Rota Expressa Sudeste';
      break;
    case 'Centro-Oeste':
      minDays = 4;
      maxDays = 6;
      routeLabel = 'Rota Centro-Oeste';
      break;
    case 'Nordeste':
      minDays = 5;
      maxDays = 7;
      routeLabel = 'Rota Aérea / Rodoviária Nordeste';
      break;
    case 'Norte':
      minDays = 5;
      maxDays = 7;
      routeLabel = 'Rota Aérea Prioritária Norte';
      break;
  }

  const today = new Date();
  const minDate = addBusinessDays(today, minDays);
  const maxDate = addBusinessDays(today, maxDays);

  return {
    region,
    minDays,
    maxDays,
    windowLabel: `${minDays} a ${maxDays} dias úteis`,
    dateRangeLabel: `${formatShortDateBR(minDate)} — ${formatShortDateBR(maxDate)}`,
    routeLabel,
  };
}

export function detectRegionFromUfOrCep(cep: string, uf?: string): BrazilRegion | null {
  const cleanUf = (uf || '').trim().toUpperCase();
  if (cleanUf) {
    if (['PR', 'SC', 'RS'].includes(cleanUf)) return 'Sul';
    if (['SP', 'RJ', 'MG', 'ES'].includes(cleanUf)) return 'Sudeste';
    if (['DF', 'GO', 'MT', 'MS'].includes(cleanUf)) return 'Centro-Oeste';
    if (['BA', 'SE', 'AL', 'PE', 'PB', 'RN', 'CE', 'PI', 'MA'].includes(cleanUf)) return 'Nordeste';
    if (['AM', 'RR', 'AP', 'PA', 'TO', 'RO', 'AC'].includes(cleanUf)) return 'Norte';
  }

  const digits = cep.replace(/\D/g, '');
  if (digits.length < 2) return null;
  const firstDigit = Number(digits[0]);
  const firstTwo = Number(digits.slice(0, 2));

  if (firstDigit === 8 || firstDigit === 9) return 'Sul';
  if (firstDigit >= 0 && firstDigit <= 3) return 'Sudeste';
  if (firstDigit === 4 || firstDigit === 5) return 'Nordeste';
  if (firstTwo >= 60 && firstTwo <= 65) return 'Nordeste';
  if (firstTwo >= 66 && firstTwo <= 69) return 'Norte';
  if (firstTwo === 77) return 'Norte';
  if (firstDigit === 7) return 'Centro-Oeste';
  return null;
}

/**
 * Calcula tabela Price transparente de 1x a 12x.
 * 1x sem juros; 2x a 12x com juros de 1,99% a.m. informados previamente ao cliente.
 */
export function calculateInstallmentTable(baseAmount: number): InstallmentOption[] {
  const safeBase = Math.max(0, baseAmount);
  const options: InstallmentOption[] = [];

  for (let n = 1; n <= 12; n++) {
    if (n === 1) {
      options.push({
        installments: 1,
        monthlyAmount: safeBase,
        totalAmount: safeBase,
        hasInterest: false,
        monthlyRateLabel: 'Sem juros (à vista no cartão)',
      });
    } else {
      const i = MONTHLY_INTEREST_RATE;
      const factor = (i * Math.pow(1 + i, n)) / (Math.pow(1 + i, n) - 1);
      const monthly = safeBase * factor;
      const total = monthly * n;
      options.push({
        installments: n,
        monthlyAmount: monthly,
        totalAmount: total,
        hasInterest: true,
        monthlyRateLabel: '1,99% a.m. · com juros',
      });
    }
  }

  return options;
}

export function buildWhatsAppUrl(message: string): string {
  const encoded = encodeURIComponent(message);
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${encoded}`;
}

export function buildProductWhatsAppMessage(product: Product): string {
  return `Olá, equipe paraguai ate voce! Gostaria de consultar a disponibilidade e orientações sobre o item: ${product.name} (Ref.: ${product.sku}).`;
}

export function getAvailabilityLabel(status: AvailabilityStatus): string {
  switch (status) {
    case 'disponivel':
      return 'Disponível';
    case 'sob_consulta':
      return 'Sob consulta';
    case 'indisponivel':
      return 'Indisponível';
  }
}

export function getCategoryLabel(category: CategoryId): string {
  switch (category) {
    case 'academia':
      return 'ACADEMIA';
    case 'tirzepatidas':
      return 'TIRZEPATIDAS';
    case 'hormonios':
      return 'HORMÔNIOS';
    case 'botox':
      return 'BOTOX';
  }
}
