import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  X,
  Plus,
  Minus,
  Trash2,
  ShoppingBag,
  CreditCard,
  CheckCircle2,
  MessageCircle,
  ArrowRight,
  ArrowLeft,
  QrCode,
  Copy,
  Check,
  ExternalLink,
  RefreshCw,
  User,
  MapPin,
  ShieldCheck,
  Search,
  Truck,
  Clock,
  Sparkles,
} from 'lucide-react';
import { BrazilRegion, CartItem, CheckoutAddress, CheckoutOrder, PaymentSettings } from '../types';
import {
  buildWhatsAppUrl,
  formatBRL,
  formatEstimatedDateRange,
  getCategoryLabel,
  getProductShippingFee,
} from '../utils/commerce';
import { buildPixBrCode, generatePixQrDataUrl, normalizePixKey } from '../utils/pix';
import { ProductMedia } from './ProductMedia';

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  items: CartItem[];
  onUpdateQuantity: (productId: string, delta: number) => void;
  onRemoveItem: (productId: string) => void;
  onClearCart: () => void;
  paymentSettings: PaymentSettings;
  initialStep?: 'cart' | 'checkout';
}

type CheckoutTab = 'dados' | 'cep' | 'pagamento';

interface AiDeliveryEstimate {
  region: BrazilRegion;
  uf: string;
  minDays: number;
  maxDays: number;
  windowLabel: string;
  routeLabel: string;
  dateRangeLabel: string;
}

function formatCepInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

function formatPhoneInput(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 11);
  if (digits.length <= 2) return digits;
  if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

export const CartDrawer: React.FC<CartDrawerProps> = ({
  isOpen,
  onClose,
  items,
  onUpdateQuantity,
  onRemoveItem,
  onClearCart,
  paymentSettings,
  initialStep = 'cart',
}) => {
  const [step, setStep] = useState<'cart' | 'checkout' | 'confirmed'>(initialStep);
  const [checkoutTab, setCheckoutTab] = useState<CheckoutTab>('dados');

  // Tab: Dados
  const [customerName, setCustomerName] = useState('');
  const [customerEmail, setCustomerEmail] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');

  // Tab: CEP & Frete
  const [cep, setCep] = useState('');
  const [residenceNumber, setResidenceNumber] = useState('');
  const [streetName, setStreetName] = useState('');
  const [neighborhood, setNeighborhood] = useState('');
  const [referencePoint, setReferencePoint] = useState('');
  const [cityState, setCityState] = useState('');
  const [detectedUf, setDetectedUf] = useState('');
  const [cepLookupStatus, setCepLookupStatus] = useState<'idle' | 'loading' | 'found' | 'not_found'>('idle');
  const [aiEstimating, setAiEstimating] = useState(false);
  const [aiEstimate, setAiEstimate] = useState<AiDeliveryEstimate | null>(null);
  const [aiError, setAiError] = useState('');
  const latestLookupRef = useRef(0);

  // Tab: Pagamento
  const [paymentMethod, setPaymentMethod] = useState<'credit_card' | 'pix' | 'whatsapp_assisted'>(
    'credit_card'
  );
  const [formError, setFormError] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Confirmed state
  const [confirmedOrder, setConfirmedOrder] = useState<CheckoutOrder | null>(null);
  const [pixQrDataUrl, setPixQrDataUrl] = useState<string>('');
  const [copiedKey, setCopiedKey] = useState<'pix' | 'link' | null>(null);
  const [paymentVerified, setPaymentVerified] = useState<boolean>(false);
  const [isCheckingStatus, setIsCheckingStatus] = useState<boolean>(false);

  useEffect(() => {
    if (isOpen) {
      setStep(initialStep);
      setCheckoutTab('dados');
      setFormError('');
    }
  }, [isOpen, initialStep]);

  const subtotal = useMemo(
    () => items.reduce((acc, item) => acc + item.product.price * item.quantity, 0),
    [items]
  );

  const shippingFee = useMemo(() => {
    if (items.length === 0) return 0;
    return Math.max(...items.map((item) => getProductShippingFee(item.product)));
  }, [items]);

  const baseOrderTotal = subtotal + shippingFee;

  const hasPixConfigured = Boolean(
    normalizePixKey(paymentSettings.pixKey, paymentSettings.pixKeyType)
  );
  const hasInfinitePayConfigured = Boolean(paymentSettings.infinitePayHandle.trim());

  const cepDigits = cep.replace(/\D/g, '');
  const hasValidCep = cepDigits.length === 8;

  const isPersonalComplete = Boolean(
    customerName.trim() &&
      customerEmail.trim().includes('@') &&
      customerPhone.replace(/\D/g, '').length >= 10
  );

  const isAddressComplete = Boolean(
    hasValidCep &&
      residenceNumber.trim() &&
      streetName.trim() &&
      neighborhood.trim() &&
      referencePoint.trim() &&
      Boolean(aiEstimate)
  );

  if (!isOpen) return null;

  const handleClose = () => {
    if (step === 'confirmed') {
      setStep('cart');
      setCheckoutTab('dados');
      setConfirmedOrder(null);
      setPixQrDataUrl('');
      setPaymentVerified(false);
    }
    setFormError('');
    onClose();
  };

  const lookupCepAndEstimate = async (digits: string) => {
    if (digits.length !== 8) return;
    const requestId = ++latestLookupRef.current;
    setCepLookupStatus('loading');
    setAiEstimating(true);
    setAiEstimate(null);
    setAiError('');

    let resolvedCityState = '';
    let resolvedUf = '';
    let resolvedNeighborhood = '';

    try {
      const res = await fetch(`https://viacep.com.br/ws/${digits}/json/`);
      if (requestId !== latestLookupRef.current) return;
      if (res.ok) {
        const data = (await res.json()) as {
          erro?: boolean;
          logradouro?: string;
          bairro?: string;
          localidade?: string;
          uf?: string;
        };
        if (!data.erro) {
          if (data.logradouro) setStreetName(data.logradouro);
          if (data.bairro) {
            setNeighborhood(data.bairro);
            resolvedNeighborhood = data.bairro;
          }
          if (data.localidade && data.uf) {
            resolvedCityState = `${data.localidade} / ${data.uf}`;
            setCityState(resolvedCityState);
          }
          if (data.uf) {
            resolvedUf = data.uf;
            setDetectedUf(data.uf);
          }
          setCepLookupStatus('found');
        } else {
          setCepLookupStatus('not_found');
        }
      } else {
        setCepLookupStatus('not_found');
      }
    } catch {
      if (requestId !== latestLookupRef.current) return;
      setCepLookupStatus('not_found');
    }

    try {
      const aiRes = await fetch('/api/shipping/estimate-by-cep', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cep: digits,
          cityState: resolvedCityState,
          uf: resolvedUf,
          neighborhood: resolvedNeighborhood,
        }),
      });
      if (requestId !== latestLookupRef.current) return;

      const aiData = (await aiRes.json()) as {
        region?: BrazilRegion;
        uf?: string;
        minDays?: number;
        maxDays?: number;
        windowLabel?: string;
        routeLabel?: string;
        error?: string;
      };

      if (!aiRes.ok || !aiData.region) {
        setAiError(
          aiData.error ||
            'Não foi possível detectar a região e o prazo para este CEP.'
        );
        return;
      }

      const minDays = typeof aiData.minDays === 'number' ? aiData.minDays : 3;
      const maxDays = typeof aiData.maxDays === 'number' ? aiData.maxDays : 5;
      const uf = aiData.uf || resolvedUf;
      if (uf) setDetectedUf(uf);

      setAiEstimate({
        region: aiData.region,
        uf,
        minDays,
        maxDays,
        windowLabel: aiData.windowLabel || `${minDays} a ${maxDays} dias úteis`,
        routeLabel: aiData.routeLabel || `Rota ${aiData.region}`,
        dateRangeLabel: formatEstimatedDateRange(minDays, maxDays),
      });
    } catch {
      if (requestId !== latestLookupRef.current) return;
      setAiError('Erro de conexão ao calcular o prazo de entrega.');
    } finally {
      if (requestId === latestLookupRef.current) {
        setAiEstimating(false);
      }
    }
  };

  const handleCepChange = (value: string) => {
    const formatted = formatCepInput(value);
    setCep(formatted);
    setFormError('');

    const digits = formatted.replace(/\D/g, '');
    if (digits.length === 8) {
      void lookupCepAndEstimate(digits);
    } else {
      latestLookupRef.current += 1;
      setCepLookupStatus('idle');
      setDetectedUf('');
      setAiEstimate(null);
      setAiError('');
      setAiEstimating(false);
    }
  };

  const handleCopyText = async (value: string, type: 'pix' | 'link') => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(type);
      window.setTimeout(() => {
        setCopiedKey((curr) => (curr === type ? null : curr));
      }, 2000);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleCheckInfinitePayStatus = async (orderNumber: string) => {
    setIsCheckingStatus(true);
    try {
      const res = await fetch(`/api/payments/infinitepay/status/${encodeURIComponent(orderNumber)}`);
      if (res.ok) {
        const data = (await res.json()) as { paid?: boolean };
        if (data.paid) {
          setPaymentVerified(true);
        }
      }
    } catch {
      // Ignore network errors
    } finally {
      setIsCheckingStatus(false);
    }
  };

  const validatePersonalAndNext = () => {
    if (!customerName.trim()) {
      setFormError('Informe seu nome completo para continuar.');
      return;
    }
    if (!customerEmail.trim() || !customerEmail.includes('@')) {
      setFormError('Informe um e-mail válido para envio dos detalhes do pedido.');
      return;
    }
    if (customerPhone.replace(/\D/g, '').length < 10) {
      setFormError('Informe um telefone / WhatsApp com DDD válido.');
      return;
    }
    setFormError('');
    setCheckoutTab('cep');
  };

  const validateAddressAndNext = () => {
    if (!hasValidCep) {
      setFormError('Informe um CEP válido com 8 dígitos.');
      return;
    }
    if (!streetName.trim()) {
      setFormError('Informe o nome da rua.');
      return;
    }
    if (!residenceNumber.trim()) {
      setFormError('Informe o número da residência.');
      return;
    }
    if (!neighborhood.trim()) {
      setFormError('Informe o nome do bairro.');
      return;
    }
    if (!referencePoint.trim()) {
      setFormError('Informe um ponto de referência para facilitar a entrega.');
      return;
    }
    if (aiEstimating) {
      setFormError('Aguarde alguns instantes enquanto a IA calcula o prazo para seu CEP.');
      return;
    }
    if (!aiEstimate) {
      setFormError(
        aiError || 'Não foi possível validar o prazo de entrega para este CEP. Clique na lupa do CEP para tentar novamente.'
      );
      return;
    }
    setFormError('');
    setCheckoutTab('pagamento');
  };

  const saveOrderToServer = async (order: CheckoutOrder) => {
    try {
      await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          orderNumber: order.orderNumber,
          customerName: order.customerName,
          customerEmail: order.customerEmail,
          customerPhone: order.customerPhone,
          address: order.address,
          paymentMethod: order.paymentMethod,
          shippingFee: order.shippingFee,
          infinitePayUrl: order.infinitePayUrl,
          items: order.items.map((item) => ({
            productId: item.product.id,
            name: item.product.name,
            sku: item.product.sku,
            quantity: item.quantity,
            unitPrice: item.product.price,
          })),
        }),
      });
    } catch {
      // Keep checkout flow resilient on transient network errors
    }
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isPersonalComplete) {
      setCheckoutTab('dados');
      setFormError('Complete seus dados pessoais (nome completo, e-mail e telefone).');
      return;
    }

    if (!isAddressComplete || !aiEstimate) {
      setCheckoutTab('cep');
      setFormError(
        'Preencha o CEP e todo o endereço de entrega para calcular o prazo estimado.'
      );
      return;
    }

    setFormError('');
    const orderNumber = `PAV${Date.now().toString().slice(-8)}`;
    const address: CheckoutAddress = {
      cep: cep.trim(),
      residenceNumber: residenceNumber.trim(),
      streetName: streetName.trim(),
      neighborhood: neighborhood.trim(),
      referencePoint: referencePoint.trim(),
      cityState: cityState.trim(),
      uf: aiEstimate.uf || detectedUf || undefined,
      region: aiEstimate.region,
      estimatedDelivery: `${aiEstimate.windowLabel} (${aiEstimate.dateRangeLabel})`,
    };

    if (paymentMethod === 'credit_card') {
      setIsSubmitting(true);
      try {
        const checkoutItems = items.map((item) => ({
          description: item.product.name,
          priceCents: Math.round(item.product.price * 100),
          quantity: item.quantity,
        }));
        if (shippingFee > 0) {
          checkoutItems.push({
            description: `Frete Fixo (${aiEstimate.region})`,
            priceCents: Math.round(shippingFee * 100),
            quantity: 1,
          });
        }

        const res = await fetch('/api/payments/infinitepay/checkout', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            handle: paymentSettings.infinitePayHandle,
            orderNsu: orderNumber,
            customer: {
              name: customerName.trim(),
              email: customerEmail.trim(),
              phone: customerPhone.trim(),
            },
            items: checkoutItems,
          }),
        });

        const data = (await res.json()) as { checkoutUrl?: string; error?: string };
        if (!res.ok || !data.checkoutUrl) {
          setFormError(
            data.error ||
              'Não foi possível gerar o checkout InfinitePay. Verifique os dados ou finalize pelo WhatsApp.'
          );
          setIsSubmitting(false);
          return;
        }

        const order: CheckoutOrder = {
          orderNumber,
          customerName: customerName.trim(),
          customerEmail: customerEmail.trim(),
          customerPhone: customerPhone.trim(),
          address,
          paymentMethod,
          installments: 1,
          subtotalAmount: subtotal,
          shippingFee,
          totalAmount: baseOrderTotal,
          items: [...items],
          createdAt: new Date().toLocaleString('pt-BR'),
          infinitePayUrl: data.checkoutUrl,
        };

        await saveOrderToServer(order);
        setConfirmedOrder(order);
        onClearCart();
        setStep('confirmed');
      } catch {
        setFormError('Erro de conexão ao gerar cobrança na InfinitePay. Tente novamente.');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (paymentMethod === 'pix') {
      if (!hasPixConfigured) {
        setFormError(
          'Chave PIX ainda não configurada. Selecione outra forma de pagamento ou finalize pelo WhatsApp.'
        );
        return;
      }

      setIsSubmitting(true);
      try {
        const pixPayload = buildPixBrCode({
          pixKey: paymentSettings.pixKey,
          keyType: paymentSettings.pixKeyType,
          merchantName: paymentSettings.pixMerchantName,
          merchantCity: paymentSettings.pixMerchantCity,
          amount: baseOrderTotal,
          txId: orderNumber,
        });
        const qrUrl = await generatePixQrDataUrl(pixPayload);

        const order: CheckoutOrder = {
          orderNumber,
          customerName: customerName.trim(),
          customerEmail: customerEmail.trim(),
          customerPhone: customerPhone.trim(),
          address,
          paymentMethod,
          installments: 1,
          subtotalAmount: subtotal,
          shippingFee,
          totalAmount: baseOrderTotal,
          items: [...items],
          createdAt: new Date().toLocaleString('pt-BR'),
          pixPayload,
        };

        await saveOrderToServer(order);
        setPixQrDataUrl(qrUrl);
        setConfirmedOrder(order);
        onClearCart();
        setStep('confirmed');
      } catch {
        setFormError('Erro ao gerar QR Code PIX. Verifique os dados ou tente outro método.');
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    setIsSubmitting(true);
    try {
      const order: CheckoutOrder = {
        orderNumber,
        customerName: customerName.trim(),
        customerEmail: customerEmail.trim(),
        customerPhone: customerPhone.trim(),
        address,
        paymentMethod,
        installments: 1,
        subtotalAmount: subtotal,
        shippingFee,
        totalAmount: baseOrderTotal,
        items: [...items],
        createdAt: new Date().toLocaleString('pt-BR'),
      };

      await saveOrderToServer(order);
      setConfirmedOrder(order);
      onClearCart();
      setStep('confirmed');
    } finally {
      setIsSubmitting(false);
    }
  };

  const buildOrderWhatsAppLink = (order: CheckoutOrder) => {
    const lines = order.items
      .map((i) => `- ${i.quantity}x ${i.product.name} (${formatBRL(i.product.price)})`)
      .join('\n');
    const paymentLabel =
      order.paymentMethod === 'credit_card'
        ? 'Cartão de Crédito · InfinitePay'
        : order.paymentMethod === 'pix'
          ? 'Pix à vista'
          : 'Atendimento Assistido';
    const regionPart = order.address.region
      ? `\nRegião: ${order.address.region} · Prazo estimado: ${order.address.estimatedDelivery}`
      : '';
    return buildWhatsAppUrl(
      `Olá, paraguai ate voce! Pedido ${order.orderNumber}:\n${lines}\nSubtotal: ${formatBRL(order.subtotalAmount)}\nFrete fixo: ${formatBRL(order.shippingFee)}\nTotal: ${formatBRL(order.totalAmount)}\nForma de pagamento: ${paymentLabel}\nCliente: ${order.customerName}\nE-mail: ${order.customerEmail}\nTelefone: ${order.customerPhone}\nEndereço: ${order.address.streetName}, nº ${order.address.residenceNumber}, Bairro ${order.address.neighborhood}, CEP ${order.address.cep}${order.address.cityState ? ` (${order.address.cityState})` : ''}\nPonto de referência: ${order.address.referencePoint}${regionPart}`
    );
  };

  const isWideCheckoutView = step === 'checkout' || step === 'confirmed';

  return (
    <div
      className={`fixed inset-0 z-50 flex ${
        isWideCheckoutView ? 'items-center justify-center p-3 sm:p-5' : 'justify-end'
      } bg-[#050E1D]/75 backdrop-blur-sm`}
      role="dialog"
      aria-modal="true"
      aria-label={isWideCheckoutView ? 'Checkout Inteligente de Pagamento' : 'Carrinho de compras'}
      onClick={handleClose}
    >
      <div
        className={
          isWideCheckoutView
            ? 'w-full max-w-6xl max-h-[93vh] bg-white rounded-2xl shadow-2xl border border-slate-200/80 flex flex-col overflow-hidden'
            : 'w-full max-w-lg bg-white h-full shadow-2xl border-l border-slate-200 flex flex-col'
        }
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Bar */}
        <div
          className={`px-6 py-4 border-b flex items-center justify-between gap-4 ${
            isWideCheckoutView
              ? 'bg-[#071326] border-white/10 text-white'
              : 'bg-[#F8FAFC] border-slate-200 text-[#0B1D3A]'
          }`}
        >
          <div>
            <div className="flex items-center gap-2">
              {isWideCheckoutView && (
                <Sparkles className="w-4 h-4 text-[#34D399]" aria-hidden="true" />
              )}
              <h2 className="font-display text-lg sm:text-xl font-bold tracking-tight">
                {step === 'cart' && 'Carrinho de Compras'}
                {step === 'checkout' && 'Checkout Inteligente · Logística & Pagamento'}
                {step === 'confirmed' && 'Pedido Registrado · Confirmação'}
              </h2>
            </div>
            <p
              className={`text-xs mt-0.5 ${
                isWideCheckoutView ? 'text-slate-300' : 'text-slate-500'
              }`}
            >
              {step === 'cart'
                ? 'Frete fixo nacional de R$ 50,00 aplicado no fechamento'
                : 'Preencha seus dados, informe o CEP para cálculo automático do prazo e conclua o pagamento'}
            </p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Fechar"
            className={`w-10 h-10 rounded-lg border flex items-center justify-center transition-colors cursor-pointer shrink-0 ${
              isWideCheckoutView
                ? 'border-white/15 bg-white/5 text-white hover:bg-white/10'
                : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step 1: Cart Drawer View */}
        {step === 'cart' && (
          <>
            <div className="flex-1 overflow-y-auto p-6">
              {items.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center py-12">
                  <div className="w-14 h-14 rounded-2xl bg-slate-100 flex items-center justify-center text-slate-400 mb-4">
                    <ShoppingBag className="w-7 h-7" aria-hidden="true" />
                  </div>
                  <h3 className="font-display text-lg font-semibold text-[#0B1D3A]">
                    Seu carrinho está vazio
                  </h3>
                  <p className="mt-2 text-sm text-slate-500 max-w-xs">
                    Selecione um item da vitrine para adicionar ao carrinho ou iniciar a compra pelo checkout.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {items.map(({ product, quantity }) => (
                    <div
                      key={product.id}
                      className="flex gap-4 p-3.5 rounded-xl border border-slate-200 bg-white"
                    >
                      <div className="w-20 h-20 rounded-lg overflow-hidden bg-slate-100 shrink-0">
                        <ProductMedia
                          imageUrl={product.imageUrl}
                          alt={product.name}
                          visualVariant={product.visualVariant}
                          sku={product.sku}
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-[11px] font-medium text-[#047857]">
                          {getCategoryLabel(product.category)}
                        </p>
                        <h3 className="font-display text-sm font-semibold text-[#0B1D3A] truncate">
                          {product.name}
                        </h3>
                        <p className="font-mono-num text-sm font-bold text-[#0B1D3A] mt-1">
                          {formatBRL(product.price * quantity)}
                        </p>

                        <div className="mt-2.5 flex items-center justify-between">
                          <div className="inline-flex items-center border border-slate-200 rounded-lg bg-slate-50">
                            <button
                              type="button"
                              onClick={() => onUpdateQuantity(product.id, -1)}
                              aria-label={`Diminuir quantidade de ${product.name}`}
                              className="w-8 h-8 flex items-center justify-center text-slate-600 hover:text-[#0B1D3A] cursor-pointer"
                            >
                              <Minus className="w-3.5 h-3.5" />
                            </button>
                            <span className="font-mono-num px-2.5 text-xs font-semibold text-[#0B1D3A]">
                              {quantity}
                            </span>
                            <button
                              type="button"
                              onClick={() => onUpdateQuantity(product.id, 1)}
                              aria-label={`Aumentar quantidade de ${product.name}`}
                              className="w-8 h-8 flex items-center justify-center text-slate-600 hover:text-[#0B1D3A] cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                            </button>
                          </div>

                          <button
                            type="button"
                            onClick={() => onRemoveItem(product.id)}
                            aria-label={`Remover ${product.name}`}
                            className="p-2 text-slate-400 hover:text-red-600 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {items.length > 0 && (
              <div className="p-6 border-t border-slate-200 bg-[#F8FAFC] space-y-3">
                <div className="flex justify-between text-xs text-slate-600">
                  <span>Subtotal dos itens</span>
                  <span className="font-mono-num font-medium">{formatBRL(subtotal)}</span>
                </div>
                <div className="flex justify-between text-xs text-slate-600">
                  <span>Frete fixo nacional</span>
                  <span className="font-mono-num font-medium">{formatBRL(shippingFee)}</span>
                </div>
                <div className="pt-2 border-t border-slate-200 flex justify-between text-sm font-bold text-[#0B1D3A]">
                  <span>Total com frete</span>
                  <span className="font-mono-num text-base">{formatBRL(baseOrderTotal)}</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setStep('checkout');
                    setCheckoutTab('dados');
                    setFormError('');
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 text-sm font-semibold text-white bg-[#0B1D3A] hover:bg-[#132C54] rounded-lg transition-colors cursor-pointer"
                >
                  <span>Ir para o Pagamento</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            )}
          </>
        )}

        {/* Step 2: Futuristic 2-Column Checkout */}
        {step === 'checkout' && (
          <div className="flex-1 overflow-y-auto grid grid-cols-1 lg:grid-cols-12">
            {/* Left Column: Crisp Form & Interactive Tabs (no 01/02/03 numbering) */}
            <div className="lg:col-span-7 p-6 sm:p-8 bg-white flex flex-col justify-between">
              <div>
                <div
                  role="tablist"
                  aria-label="Etapas do checkout"
                  className="grid grid-cols-3 gap-2 p-1.5 bg-[#0B1D3A] rounded-xl mb-6"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={checkoutTab === 'dados'}
                    onClick={() => {
                      setFormError('');
                      setCheckoutTab('dados');
                    }}
                    className={`flex items-center justify-center gap-1.5 py-2.5 px-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                      checkoutTab === 'dados'
                        ? 'bg-[#059669] text-white shadow-sm'
                        : 'text-slate-300 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <User className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">Dados</span>
                    {isPersonalComplete && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={checkoutTab === 'cep'}
                    onClick={() => {
                      setFormError('');
                      setCheckoutTab('cep');
                    }}
                    className={`flex items-center justify-center gap-1.5 py-2.5 px-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                      checkoutTab === 'cep'
                        ? 'bg-[#059669] text-white shadow-sm'
                        : 'text-slate-300 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">Frete</span>
                    {isAddressComplete && <Check className="w-3.5 h-3.5 shrink-0" />}
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={checkoutTab === 'pagamento'}
                    onClick={() => {
                      setFormError('');
                      setCheckoutTab('pagamento');
                    }}
                    className={`flex items-center justify-center gap-1.5 py-2.5 px-2 text-xs font-semibold rounded-lg transition-all cursor-pointer ${
                      checkoutTab === 'pagamento'
                        ? 'bg-[#059669] text-white shadow-sm'
                        : 'text-slate-300 hover:text-white hover:bg-white/5'
                    }`}
                  >
                    <CreditCard className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">Pagamento</span>
                  </button>
                </div>

                <form id="checkout-form" onSubmit={handleSubmitOrder} className="space-y-5">
                  {/* TAB: DADOS PESSOAIS */}
                  {checkoutTab === 'dados' && (
                    <div className="space-y-4">
                      <div>
                        <h3 className="font-display text-base font-bold text-[#0B1D3A]">
                          Identificação do Comprador
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Informe seu nome completo, e-mail e WhatsApp para rastreamento e entrega.
                        </p>
                      </div>

                      <div>
                        <label
                          htmlFor="chk-name"
                          className="block text-xs font-semibold text-[#0B1D3A] mb-1.5"
                        >
                          Nome completo *
                        </label>
                        <input
                          id="chk-name"
                          type="text"
                          value={customerName}
                          onChange={(e) => setCustomerName(e.target.value)}
                          placeholder="Digite seu nome completo"
                          className="w-full px-3.5 py-2.5 text-sm bg-slate-50/70 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label
                            htmlFor="chk-email"
                            className="block text-xs font-semibold text-[#0B1D3A] mb-1.5"
                          >
                            E-mail *
                          </label>
                          <input
                            id="chk-email"
                            type="email"
                            value={customerEmail}
                            onChange={(e) => setCustomerEmail(e.target.value)}
                            placeholder="seuemail@exemplo.com"
                            className="w-full px-3.5 py-2.5 text-sm bg-slate-50/70 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="chk-phone"
                            className="block text-xs font-semibold text-[#0B1D3A] mb-1.5"
                          >
                            Telefone / WhatsApp *
                          </label>
                          <input
                            id="chk-phone"
                            type="tel"
                            value={customerPhone}
                            onChange={(e) => setCustomerPhone(formatPhoneInput(e.target.value))}
                            placeholder="(45) 99999-0000"
                            className="w-full px-3.5 py-2.5 text-sm font-mono-num bg-slate-50/70 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
                          />
                        </div>
                      </div>
                    </div>
                  )}

                  {/* TAB: CEP & ENDEREÇO (with AI estimate shown ONLY at the bottom) */}
                  {checkoutTab === 'cep' && (
                    <div className="space-y-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <h3 className="font-display text-base font-bold text-[#0B1D3A]">
                            CEP e Endereço de Entrega
                          </h3>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Ao digitar o CEP, nossa inteligência artificial identifica sua região e exibe o prazo estimado abaixo.
                          </p>
                        </div>
                        <span className="font-mono-num text-xs font-semibold text-[#047857]">
                          Frete fixo: {formatBRL(shippingFee)}
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label
                            htmlFor="chk-cep"
                            className="block text-xs font-semibold text-[#0B1D3A] mb-1.5"
                          >
                            CEP *
                          </label>
                          <div className="relative">
                            <input
                              id="chk-cep"
                              type="text"
                              inputMode="numeric"
                              value={cep}
                              onChange={(e) => handleCepChange(e.target.value)}
                              placeholder="00000-000"
                              className="w-full pl-3.5 pr-9 py-2.5 text-sm font-mono-num bg-slate-50/70 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
                            />
                            <button
                              type="button"
                              onClick={() => void lookupCepAndEstimate(cepDigits)}
                              aria-label="Buscar CEP e calcular prazo"
                              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-[#059669] cursor-pointer"
                            >
                              <Search className="w-4 h-4" />
                            </button>
                          </div>
                          {cepLookupStatus === 'loading' && (
                            <span className="block mt-1 text-[11px] text-slate-500">
                              Consultando CEP...
                            </span>
                          )}
                          {cepLookupStatus === 'found' && (
                            <span className="block mt-1 text-[11px] text-[#059669] font-medium">
                              Endereço localizado ({cityState}).
                            </span>
                          )}
                          {cepLookupStatus === 'not_found' && (
                            <span className="block mt-1 text-[11px] text-slate-500">
                              Preencha os campos de rua e bairro abaixo.
                            </span>
                          )}
                        </div>

                        <div>
                          <label
                            htmlFor="chk-number"
                            className="block text-xs font-semibold text-[#0B1D3A] mb-1.5"
                          >
                            Número da residência *
                          </label>
                          <input
                            id="chk-number"
                            type="text"
                            value={residenceNumber}
                            onChange={(e) => setResidenceNumber(e.target.value)}
                            placeholder="Ex.: 450 ou S/N"
                            className="w-full px-3.5 py-2.5 text-sm font-mono-num bg-slate-50/70 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="chk-street"
                          className="block text-xs font-semibold text-[#0B1D3A] mb-1.5"
                        >
                          Nome da rua *
                        </label>
                        <input
                          id="chk-street"
                          type="text"
                          value={streetName}
                          onChange={(e) => setStreetName(e.target.value)}
                          placeholder="Ex.: Avenida Brasil"
                          className="w-full px-3.5 py-2.5 text-sm bg-slate-50/70 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label
                            htmlFor="chk-neighborhood"
                            className="block text-xs font-semibold text-[#0B1D3A] mb-1.5"
                          >
                            Nome do bairro *
                          </label>
                          <input
                            id="chk-neighborhood"
                            type="text"
                            value={neighborhood}
                            onChange={(e) => setNeighborhood(e.target.value)}
                            placeholder="Ex.: Centro"
                            className="w-full px-3.5 py-2.5 text-sm bg-slate-50/70 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
                          />
                        </div>

                        <div>
                          <label
                            htmlFor="chk-city-state"
                            className="block text-xs font-semibold text-[#0B1D3A] mb-1.5"
                          >
                            Cidade / UF
                          </label>
                          <input
                            id="chk-city-state"
                            type="text"
                            value={cityState}
                            onChange={(e) => setCityState(e.target.value)}
                            placeholder="Ex.: Foz do Iguaçu / PR"
                            className="w-full px-3.5 py-2.5 text-sm bg-slate-50/70 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
                          />
                        </div>
                      </div>

                      <div>
                        <label
                          htmlFor="chk-ref"
                          className="block text-xs font-semibold text-[#0B1D3A] mb-1.5"
                        >
                          Ponto de referência *
                        </label>
                        <input
                          id="chk-ref"
                          type="text"
                          value={referencePoint}
                          onChange={(e) => setReferencePoint(e.target.value)}
                          placeholder="Ex.: Próximo ao mercado central, portão branco"
                          className="w-full px-3.5 py-2.5 text-sm bg-slate-50/70 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15"
                        />
                      </div>

                      {/* Delivery Estimate Box — ONLY rendered at the BOTTOM after CEP entry */}
                      {(aiEstimating || aiEstimate || aiError) && (
                        <div className="p-4 rounded-xl bg-[#071326] text-white border border-[#059669]/35 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-xs font-semibold text-[#34D399]">
                              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>
                                {aiEstimating
                                  ? 'Detectando região e estimando entrega...'
                                  : aiEstimate
                                    ? `Região ${aiEstimate.region} detectada automaticamente`
                                    : 'Cálculo de entrega indisponível'}
                              </span>
                            </div>
                            <span className="font-mono-num text-[11px] text-slate-300">
                              CEP {cep} {aiEstimate?.uf ? `· ${aiEstimate.uf}` : ''}
                            </span>
                          </div>

                          {aiEstimate && (
                            <div className="pt-2.5 border-t border-white/10 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                              <div>
                                <span className="block text-[11px] text-slate-400">
                                  Prazo estimado
                                </span>
                                <span className="font-mono-num text-sm font-bold text-[#34D399]">
                                  {aiEstimate.windowLabel}
                                </span>
                              </div>
                              <div>
                                <span className="block text-[11px] text-slate-400">
                                  Previsão de chegada
                                </span>
                                <span className="font-mono-num text-sm font-semibold text-white">
                                  {aiEstimate.dateRangeLabel}
                                </span>
                              </div>
                              <div>
                                <span className="block text-[11px] text-slate-400">
                                  Frete fixo
                                </span>
                                <span className="font-mono-num text-sm font-semibold text-white">
                                  {formatBRL(shippingFee)}
                                </span>
                              </div>
                            </div>
                          )}

                          {aiError && (
                            <p className="text-xs text-red-300 leading-relaxed">{aiError}</p>
                          )}
                        </div>
                      )}
                    </div>
                  )}

                  {/* TAB: PAGAMENTO */}
                  {checkoutTab === 'pagamento' && (
                    <div className="space-y-4">
                      <div>
                        <h3 className="font-display text-base font-bold text-[#0B1D3A]">
                          Escolha a Forma de Pagamento
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Pix à vista ou Cartão de Crédito via InfinitePay (já inclui frete fixo de {formatBRL(shippingFee)}).
                        </p>
                      </div>

                      <div className="space-y-2.5">
                        <label
                          className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer transition-colors ${
                            paymentMethod === 'credit_card'
                              ? 'border-[#059669] bg-[#ECFDF5]/40'
                              : 'border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <input
                            type="radio"
                            name="paymentMethod"
                            checked={paymentMethod === 'credit_card'}
                            onChange={() => setPaymentMethod('credit_card')}
                            className="mt-1 accent-[#059669]"
                          />
                          <div className="flex-1">
                            <div className="flex items-center gap-2 text-sm font-semibold text-[#0B1D3A]">
                              <CreditCard className="w-4 h-4 text-[#059669]" aria-hidden="true" />
                              <span>Cartão de Crédito · InfinitePay</span>
                            </div>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {hasInfinitePayConfigured
                                ? `Escolha as parcelas diretamente no ambiente seguro da InfinitePay (@${paymentSettings.infinitePayHandle}).`
                                : 'Escolha as parcelas diretamente no link seguro da InfinitePay.'}
                            </p>
                          </div>
                        </label>

                        <label
                          className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer transition-colors ${
                            paymentMethod === 'pix'
                              ? 'border-[#059669] bg-[#ECFDF5]/40'
                              : 'border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <input
                            type="radio"
                            name="paymentMethod"
                            checked={paymentMethod === 'pix'}
                            onChange={() => setPaymentMethod('pix')}
                            className="mt-1 accent-[#059669]"
                          />
                          <div>
                            <div className="flex items-center gap-2 text-sm font-semibold text-[#0B1D3A]">
                              <QrCode className="w-4 h-4 text-[#059669]" aria-hidden="true" />
                              <span>Pix à vista</span>
                            </div>
                            <span className="block text-xs text-slate-500 mt-0.5">
                              {hasPixConfigured
                                ? `Chave PIX configurada: ${paymentSettings.pixKey}`
                                : 'Pagamento instantâneo via QR Code.'}
                            </span>
                          </div>
                        </label>

                        <label
                          className={`flex items-start gap-3 p-4 rounded-xl border cursor-pointer transition-colors ${
                            paymentMethod === 'whatsapp_assisted'
                              ? 'border-[#059669] bg-[#ECFDF5]/40'
                              : 'border-slate-200 hover:bg-slate-50'
                          }`}
                        >
                          <input
                            type="radio"
                            name="paymentMethod"
                            checked={paymentMethod === 'whatsapp_assisted'}
                            onChange={() => setPaymentMethod('whatsapp_assisted')}
                            className="mt-1 accent-[#059669]"
                          />
                          <div>
                            <span className="block text-sm font-semibold text-[#0B1D3A]">
                              Outras formas de pagamento (via Atendimento)
                            </span>
                            <span className="block text-xs text-slate-500 mt-0.5">
                              Transferência bancária e condições conforme disponibilidade.
                            </span>
                          </div>
                        </label>
                      </div>
                    </div>
                  )}

                  {formError && (
                    <div className="p-3.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700">
                      <p className="font-medium">{formError}</p>
                    </div>
                  )}
                </form>
              </div>

              {/* Navigation Buttons at bottom of Left Column */}
              <div className="mt-8 pt-5 border-t border-slate-200 flex items-center justify-between gap-3">
                {checkoutTab === 'dados' ? (
                  <button
                    type="button"
                    onClick={() => setStep('cart')}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-[#0B1D3A] bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    <span>Voltar ao carrinho</span>
                  </button>
                ) : checkoutTab === 'cep' ? (
                  <button
                    type="button"
                    onClick={() => {
                      setFormError('');
                      setCheckoutTab('dados');
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-[#0B1D3A] bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    <span>Dados pessoais</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setFormError('');
                      setCheckoutTab('cep');
                    }}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-semibold text-[#0B1D3A] bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
                  >
                    <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                    <span>Frete</span>
                  </button>
                )}

                {checkoutTab === 'dados' && (
                  <button
                    type="button"
                    onClick={validatePersonalAndNext}
                    className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#0B1D3A] hover:bg-[#132C54] rounded-lg transition-colors cursor-pointer"
                  >
                    <span>Continuar para Frete</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}

                {checkoutTab === 'cep' && (
                  <button
                    type="button"
                    onClick={validateAddressAndNext}
                    className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#0B1D3A] hover:bg-[#132C54] rounded-lg transition-colors cursor-pointer"
                  >
                    <span>Continuar para Pagamento</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}

                {checkoutTab === 'pagamento' && (
                  <button
                    type="submit"
                    form="checkout-form"
                    disabled={isSubmitting}
                    className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-[#059669] hover:bg-[#047857] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                  >
                    <span>
                      {isSubmitting
                        ? 'Gerando cobrança...'
                        : paymentMethod === 'credit_card'
                          ? 'Pagar com InfinitePay'
                          : paymentMethod === 'pix'
                            ? 'Gerar QR Code PIX'
                            : 'Finalizar pedido'}
                    </span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}
              </div>
            </div>

            {/* Right Column: Items at top, AI Delivery Estimate & Totals anchored at the BOTTOM */}
            <div className="lg:col-span-5 relative overflow-hidden bg-gradient-to-br from-[#071326] via-[#0B1D3A] to-[#081933] text-white p-6 sm:p-8 flex flex-col justify-between space-y-6 border-t lg:border-t-0 lg:border-l border-white/10">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 opacity-20"
                style={{
                  backgroundImage:
                    'radial-gradient(circle at 1px 1px, rgba(52, 211, 153, 0.35) 1px, transparent 0)',
                  backgroundSize: '22px 22px',
                }}
              />

              {/* Top of Right Column: Itemized Summary */}
              <div className="relative z-10 space-y-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-sm font-bold text-white">
                    Resumo do Pedido ({items.reduce((s, i) => s + i.quantity, 0)} itens)
                  </h3>
                  <span className="font-mono-num text-xs text-[#34D399]">
                    Frete fixo {formatBRL(shippingFee)}
                  </span>
                </div>

                <div className="space-y-2.5 max-h-56 overflow-y-auto pr-1">
                  {items.map(({ product, quantity }) => (
                    <div
                      key={product.id}
                      className="flex items-center gap-3 p-2.5 rounded-xl bg-white/[0.06] border border-white/10"
                    >
                      <div className="w-11 h-11 rounded-md overflow-hidden bg-slate-800 shrink-0">
                        <ProductMedia
                          imageUrl={product.imageUrl}
                          alt={product.name}
                          visualVariant={product.visualVariant}
                          sku={product.sku}
                        />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs font-semibold text-white truncate">
                          {product.name}
                        </p>
                        <p className="font-mono-num text-[11px] text-slate-300">
                          {quantity} × {formatBRL(product.price)}
                        </p>
                      </div>
                      <span className="font-mono-num text-xs font-bold text-white">
                        {formatBRL(product.price * quantity)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Bottom of Right Column: Totals + Delivery Estimate anchored BELOW */}
              <div className="relative z-10 space-y-4">
                <div className="pt-4 border-t border-white/10 space-y-2.5">
                  <div className="flex justify-between text-xs text-slate-300">
                    <span>Subtotal dos produtos</span>
                    <span className="font-mono-num">{formatBRL(subtotal)}</span>
                  </div>

                  <div className="flex justify-between text-xs text-slate-300">
                    <span>Frete fixo nacional</span>
                    <span className="font-mono-num">{formatBRL(shippingFee)}</span>
                  </div>

                  <div className="pt-2 border-t border-white/10 flex justify-between items-baseline text-sm font-bold text-white">
                    <span>Total do pedido</span>
                    <span className="font-mono-num text-lg text-[#34D399]">
                      {formatBRL(baseOrderTotal)}
                    </span>
                  </div>
                </div>

                {/* Delivery Estimate Card placed at the VERY BOTTOM */}
                <div className="p-4 rounded-xl bg-white/[0.05] border border-white/10 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#34D399]">
                      <Truck className="w-4 h-4" aria-hidden="true" />
                      <span>Previsão de Entrega</span>
                    </div>
                    {aiEstimate && (
                      <span className="font-mono-num text-[11px] font-semibold text-white">
                        Região {aiEstimate.region}
                      </span>
                    )}
                  </div>

                  {aiEstimating ? (
                    <p className="text-xs text-slate-300">
                      Identificando região do CEP {cep} via IA e calculando prazo...
                    </p>
                  ) : aiEstimate ? (
                    <div className="space-y-3">
                      <div className="flex items-baseline justify-between gap-2">
                        <div>
                          <span className="block text-[11px] text-slate-400">
                            Tempo estimado
                          </span>
                          <span className="font-mono-num text-xl font-bold text-[#34D399]">
                            {aiEstimate.windowLabel}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="block text-[11px] text-slate-400">Janela prevista</span>
                          <span className="font-mono-num text-xs font-semibold text-white">
                            {aiEstimate.dateRangeLabel}
                          </span>
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <div className="h-1.5 w-full rounded-full bg-white/10 overflow-hidden">
                          <div className="h-full w-full bg-gradient-to-r from-[#059669] via-[#34D399] to-[#10B981] rounded-full" />
                        </div>
                        <div className="flex items-center justify-between text-[11px] text-slate-300">
                          <span>Separação</span>
                          <span>{aiEstimate.routeLabel}</span>
                          <span>Destino {aiEstimate.uf || aiEstimate.region}</span>
                        </div>
                      </div>

                      <div className="pt-2 border-t border-white/10 text-[11px] text-slate-300 space-y-0.5">
                        {streetName.trim() && (
                          <p className="truncate">
                            {streetName}
                            {residenceNumber ? `, nº ${residenceNumber}` : ''}
                            {neighborhood ? ` · ${neighborhood}` : ''}
                          </p>
                        )}
                        <p className="font-mono-num text-slate-400">
                          CEP {cep} {cityState ? `· ${cityState}` : ''}
                        </p>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-start gap-2.5 text-xs text-slate-300 leading-relaxed">
                      <Clock className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>
                        Informe seu CEP na aba <strong className="text-white">Frete</strong> para detectar a região e calcular o prazo de entrega automaticamente.
                      </span>
                    </div>
                  )}
                </div>

                <div className="flex items-start gap-2 text-[11px] text-slate-400 leading-relaxed">
                  <ShieldCheck className="w-4 h-4 text-[#34D399] shrink-0 mt-0.5" aria-hidden="true" />
                  <span>
                    Checkout criptografado com cálculo automático de região por CEP.
                  </span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Step 3: Confirmed / Payment Execution View */}
        {step === 'confirmed' && confirmedOrder && (
          <div className="flex-1 overflow-y-auto p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8">
            {/* Left Payment Execution */}
            <div className="lg:col-span-7 space-y-5">
              {confirmedOrder.paymentMethod === 'credit_card' && confirmedOrder.infinitePayUrl && (
                <div className="p-6 rounded-xl bg-[#F8FAFC] border border-slate-200 text-center space-y-4">
                  <div className="w-12 h-12 rounded-xl bg-[#0B1D3A] text-white flex items-center justify-center mx-auto">
                    <CreditCard className="w-6 h-6" aria-hidden="true" />
                  </div>
                  <div>
                    <p className="font-mono-num text-xs font-semibold text-[#059669]">
                      Pedido {confirmedOrder.orderNumber} · InfinitePay
                    </p>
                    <h3 className="font-display text-xl font-bold text-[#0B1D3A] mt-1">
                      Link de pagamento pronto
                    </h3>
                    <p className="text-sm text-slate-600 mt-1.5 leading-relaxed">
                      Clique abaixo para concluir o pagamento no cartão de crédito em até 12x pelo ambiente seguro da InfinitePay.
                    </p>
                  </div>

                  <a
                    href={confirmedOrder.infinitePayUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 text-sm font-semibold text-white bg-[#059669] hover:bg-[#047857] rounded-lg transition-colors"
                  >
                    <span>Pagar agora na InfinitePay</span>
                    <ExternalLink className="w-4 h-4" aria-hidden="true" />
                  </a>

                  <div className="flex items-center justify-center gap-6 pt-1">
                    <button
                      type="button"
                      onClick={() => handleCopyText(confirmedOrder.infinitePayUrl || '', 'link')}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#0B1D3A] hover:text-[#059669] cursor-pointer"
                    >
                      {copiedKey === 'link' ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-[#059669]" />
                          <span>Link copiado</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copiar link</span>
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCheckInfinitePayStatus(confirmedOrder.orderNumber)}
                      disabled={isCheckingStatus}
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-[#0B1D3A] cursor-pointer"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${isCheckingStatus ? 'animate-spin' : ''}`}
                      />
                      <span>
                        {paymentVerified ? 'Pagamento confirmado' : 'Verificar status'}
                      </span>
                    </button>
                  </div>
                </div>
              )}

              {confirmedOrder.paymentMethod === 'pix' && confirmedOrder.pixPayload && (
                <div className="p-6 rounded-xl bg-[#F8FAFC] border border-slate-200 text-center space-y-4">
                  <div>
                    <p className="font-mono-num text-xs font-semibold text-[#059669]">
                      Pedido {confirmedOrder.orderNumber} · PIX
                    </p>
                    <h3 className="font-display text-xl font-bold text-[#0B1D3A] mt-1">
                      Escaneie o QR Code PIX
                    </h3>
                    <p className="font-mono-num text-2xl font-bold text-[#0B1D3A] mt-1">
                      {formatBRL(confirmedOrder.totalAmount)}
                    </p>
                  </div>

                  {pixQrDataUrl && (
                    <div className="inline-block p-3 bg-white rounded-xl border border-slate-200 shadow-xs">
                      <img
                        src={pixQrDataUrl}
                        alt={`QR Code PIX para pagamento de ${formatBRL(confirmedOrder.totalAmount)}`}
                        className="w-48 h-48 mx-auto"
                      />
                    </div>
                  )}

                  <div className="text-left space-y-1.5">
                    <span className="block text-[11px] font-medium text-slate-500">
                      PIX Copia e Cola ({paymentSettings.pixMerchantName})
                    </span>
                    <div className="p-2.5 rounded-lg bg-white border border-slate-200 font-mono-num text-[11px] text-slate-600 break-all max-h-20 overflow-y-auto">
                      {confirmedOrder.pixPayload}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleCopyText(confirmedOrder.pixPayload || '', 'pix')}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#0B1D3A] hover:bg-[#132C54] rounded-lg transition-colors cursor-pointer"
                  >
                    {copiedKey === 'pix' ? (
                      <>
                        <Check className="w-4 h-4 text-[#34D399]" />
                        <span>Código PIX copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-4 h-4" />
                        <span>Copiar código PIX</span>
                      </>
                    )}
                  </button>
                </div>
              )}

              {confirmedOrder.paymentMethod === 'whatsapp_assisted' && (
                <div className="p-6 rounded-xl bg-[#ECFDF5] border border-[#059669]/20 text-center">
                  <CheckCircle2 className="w-10 h-10 text-[#059669] mx-auto mb-3" />
                  <p className="font-mono-num text-xs font-semibold text-[#047857]">
                    Pedido {confirmedOrder.orderNumber}
                  </p>
                  <h3 className="font-display text-xl font-bold text-[#0B1D3A] mt-1">
                    Solicitação registrada com sucesso
                  </h3>
                  <p className="text-sm text-slate-600 mt-2">
                    Envie o resumo completo pelo WhatsApp para concluir o atendimento.
                  </p>
                </div>
              )}
            </div>

            {/* Right Summary of Confirmed Order */}
            <div className="lg:col-span-5 space-y-4">
              <div className="p-5 rounded-xl bg-[#071326] text-white border border-white/10 space-y-3 text-sm">
                <h4 className="font-display text-sm font-bold text-white">
                  Dados do Pedido &amp; Entrega
                </h4>
                <div className="space-y-1 text-xs text-slate-300">
                  <p>
                    <strong className="text-white">Cliente:</strong> {confirmedOrder.customerName}
                  </p>
                  <p>
                    <strong className="text-white">E-mail:</strong> {confirmedOrder.customerEmail}
                  </p>
                  <p>
                    <strong className="text-white">Telefone:</strong> {confirmedOrder.customerPhone}
                  </p>
                </div>

                <div className="pt-3 border-t border-white/10 space-y-1 text-xs text-slate-300">
                  <p className="font-semibold text-white">Endereço de Entrega</p>
                  <p>
                    {confirmedOrder.address.streetName}, nº {confirmedOrder.address.residenceNumber}
                  </p>
                  <p>
                    Bairro: {confirmedOrder.address.neighborhood} · CEP: {confirmedOrder.address.cep}
                    {confirmedOrder.address.cityState ? ` · ${confirmedOrder.address.cityState}` : ''}
                  </p>
                  <p className="text-slate-400">
                    Ponto de referência: {confirmedOrder.address.referencePoint}
                  </p>
                </div>

                <div className="pt-3 border-t border-white/10 space-y-1.5 text-xs">
                  <div className="flex justify-between text-slate-300">
                    <span>Subtotal dos produtos</span>
                    <span className="font-mono-num">{formatBRL(confirmedOrder.subtotalAmount)}</span>
                  </div>
                  <div className="flex justify-between text-slate-300">
                    <span>Frete fixo</span>
                    <span className="font-mono-num">{formatBRL(confirmedOrder.shippingFee)}</span>
                  </div>
                  <div className="pt-1.5 flex justify-between items-center text-sm font-bold text-white">
                    <span>Valor total</span>
                    <span className="font-mono-num text-base text-[#34D399]">
                      {formatBRL(confirmedOrder.totalAmount)}
                    </span>
                  </div>
                </div>

                {confirmedOrder.address.region && (
                  <div className="pt-3 border-t border-white/10 space-y-1 text-xs">
                    <p className="font-semibold text-[#34D399]">
                      Região {confirmedOrder.address.region} — Prazo estimado
                    </p>
                    <p className="font-mono-num text-white">
                      {confirmedOrder.address.estimatedDelivery}
                    </p>
                  </div>
                )}
              </div>

              <a
                href={buildOrderWhatsAppLink(confirmedOrder)}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 text-sm font-semibold text-[#047857] bg-[#ECFDF5] hover:bg-[#D1FAE5] border border-[#059669]/20 rounded-lg transition-colors"
              >
                <MessageCircle className="w-4 h-4" aria-hidden="true" />
                <span>Enviar comprovante / resumo no WhatsApp</span>
              </a>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
