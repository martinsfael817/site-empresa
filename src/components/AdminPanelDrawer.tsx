import React, { useEffect, useRef, useState } from 'react';
import {
  X,
  Plus,
  Trash2,
  RotateCcw,
  Save,
  Check,
  Upload,
  Link2,
  Image as ImageIcon,
  QrCode,
  CreditCard,
  Lock,
  LogOut,
  KeyRound,
  ShieldCheck,
  Eye,
  EyeOff,
  Star,
  ArrowLeft,
  ArrowRight,
  Package,
  RefreshCw,
  Search,
  MessageCircle,
  MapPin,
} from 'lucide-react';
import { CATEGORIES } from '../data/catalog';
import {
  AvailabilityStatus,
  CategoryId,
  OrderRecord,
  OrderStatus,
  PaymentSettings,
  PixKeyType,
  Product,
  VisualVariant,
} from '../types';
import {
  FIXED_SHIPPING_FEE,
  formatBRL,
  getCategoryLabel,
  getProductShippingFee,
} from '../utils/commerce';
import { normalizePixKey } from '../utils/pix';
import { ProductMedia } from './ProductMedia';

interface AdminPanelDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  products: Product[];
  onAddProduct: (product: Product) => void;
  onUpdateProduct: (id: string, patch: Partial<Product>) => void;
  onDeleteProduct: (id: string) => void;
  onResetCatalog: () => void;
  onSetFeaturedProducts: (orderedIds: string[]) => void;
  paymentSettings: PaymentSettings;
  onSavePaymentSettings: (settings: PaymentSettings) => Promise<boolean> | boolean;
  initialTab?: 'catalog' | 'orders' | 'payments';
  adminToken: string | null;
  adminEmail: string | null;
  onAuthenticated: (token: string, email: string) => void;
  onLogout: () => void;
}

const IMAGE_PRESETS: { label: string; imageUrl?: string; variant: VisualVariant }[] = [
  { label: 'Suplementação Academia (Foto)', imageUrl: '/src/assets/images/cat_academia_1797125080311.jpg', variant: 'whey' },
  { label: 'Ômega / Cápsulas (Foto)', imageUrl: '/src/assets/images/product_supplement_omega_1797125080853.jpg', variant: 'omega' },
  { label: 'Tirzepatida / Caneta (Foto)', imageUrl: '/src/assets/images/cat_tirzepatidas_1797125081499.jpg', variant: 'tirzepatida_vial' },
  { label: 'Hormônios / Ampolas (Foto)', imageUrl: '/src/assets/images/cat_hormonios_1797125080197.jpg', variant: 'hormone_vial' },
  { label: 'Toxina Botulínica (Foto)', imageUrl: '/src/assets/images/cat_botox_1797125080731.jpg', variant: 'botox_100' },
  { label: 'Ilustração Clínica Padrão', imageUrl: undefined, variant: 'creatine' },
];

type ImageSourceMode = 'upload' | 'url' | 'preset';

const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  aguardando_pagamento: 'Aguardando pagamento',
  pago: 'Pago',
  em_separacao: 'Em separação',
  enviado: 'Enviado',
  entregue: 'Entregue',
  cancelado: 'Cancelado',
};

const ORDER_STATUS_STYLES: Record<OrderStatus, string> = {
  aguardando_pagamento: 'bg-amber-50 text-amber-800 border-amber-200',
  pago: 'bg-[#ECFDF5] text-[#047857] border-[#059669]/30',
  em_separacao: 'bg-sky-50 text-sky-800 border-sky-200',
  enviado: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  entregue: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  cancelado: 'bg-red-50 text-red-700 border-red-200',
};

/**
 * Redimensiona e comprime imagens enviadas pelo dispositivo para garantir
 * visualização nítida e armazenamento seguro em localStorage.
 */
function compressImageFile(file: File, maxDimension = 800): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo de imagem.'));
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('Formato de arquivo inválido.'));
        return;
      }

      const img = new window.Image();
      img.onerror = () => reject(new Error('Arquivo não reconhecido como imagem válida.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDimension || height > maxDimension) {
          const ratio = Math.min(maxDimension / width, maxDimension / height);
          width = Math.round(width * ratio);
          height = Math.round(height * ratio);
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(result);
          return;
        }

        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

function isSafeImageUrl(raw: string): boolean {
  const trimmed = raw.trim();
  if (!trimmed) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const AdminPanelDrawer: React.FC<AdminPanelDrawerProps> = ({
  isOpen,
  onClose,
  products,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onResetCatalog,
  onSetFeaturedProducts,
  paymentSettings,
  onSavePaymentSettings,
  initialTab = 'catalog',
  adminToken,
  adminEmail,
  onAuthenticated,
  onLogout,
}) => {
  const [activeTab, setActiveTab] = useState<'catalog' | 'orders' | 'payments' | 'security'>(
    initialTab
  );
  const [name, setName] = useState('');
  const [category, setCategory] = useState<CategoryId>('academia');
  const [price, setPrice] = useState('');
  const [sku, setSku] = useState('');
  const [description, setDescription] = useState('');
  const [regulatoryNotice, setRegulatoryNotice] = useState(
    'Suplemento alimentar regularizado para venda direta.'
  );
  const [availability, setAvailability] = useState<AvailabilityStatus>('disponivel');
  const [allowDirectCart, setAllowDirectCart] = useState(true);
  const [featuredOnCreate, setFeaturedOnCreate] = useState(false);
  const [shippingFeeInput, setShippingFeeInput] = useState(FIXED_SHIPPING_FEE.toFixed(2));

  const [imageMode, setImageMode] = useState<ImageSourceMode>('upload');
  const [uploadedImageDataUrl, setUploadedImageDataUrl] = useState<string>('');
  const [uploadedFileName, setUploadedFileName] = useState<string>('');
  const [customImageUrl, setCustomImageUrl] = useState<string>('');
  const [presetIndex, setPresetIndex] = useState(0);
  const [imageUploadError, setImageUploadError] = useState<string>('');
  const [isProcessingImage, setIsProcessingImage] = useState(false);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [priceDrafts, setPriceDrafts] = useState<Record<string, string>>({});
  const [savedFeedbackId, setSavedFeedbackId] = useState<string | null>(null);
  const [featuredLimitWarning, setFeaturedLimitWarning] = useState(false);

  const [pixKeyDraft, setPixKeyDraft] = useState(paymentSettings.pixKey);
  const [pixKeyTypeDraft, setPixKeyTypeDraft] = useState<PixKeyType>(paymentSettings.pixKeyType);
  const [pixNameDraft, setPixNameDraft] = useState(paymentSettings.pixMerchantName);
  const [pixCityDraft, setPixCityDraft] = useState(paymentSettings.pixMerchantCity);
  const [infiniteHandleDraft, setInfiniteHandleDraft] = useState(
    paymentSettings.infinitePayHandle
  );
  const [paymentSavedToast, setPaymentSavedToast] = useState(false);
  const [paymentSaveError, setPaymentSaveError] = useState('');

  // Exclusive Auth Gate State
  const [authLoading, setAuthLoading] = useState(false);
  const [authStatus, setAuthStatus] = useState<{
    isConfigured: boolean;
    hasEnvPassword: boolean;
  } | null>(null);
  const [authEmailInput, setAuthEmailInput] = useState('');
  const [authPasswordInput, setAuthPasswordInput] = useState('');
  const [authConfirmPasswordInput, setAuthConfirmPasswordInput] = useState('');
  const [showAuthPassword, setShowAuthPassword] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authSubmitting, setAuthSubmitting] = useState(false);

  // Change Password State (Security Tab)
  const [currentPwd, setCurrentPwd] = useState('');
  const [newPwd, setNewPwd] = useState('');
  const [confirmNewPwd, setConfirmNewPwd] = useState('');
  const [pwdFeedback, setPwdFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [pwdSaving, setPwdSaving] = useState(false);

  // Orders Tab State (Admin-Only)
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersError, setOrdersError] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | OrderStatus>('all');
  const [orderSearch, setOrderSearch] = useState('');
  const [updatingOrderNumber, setUpdatingOrderNumber] = useState<string | null>(null);
  const [confirmDeleteOrder, setConfirmDeleteOrder] = useState<string | null>(null);

  const loadOrders = async (tokenOverride?: string) => {
    const token = tokenOverride ?? adminToken;
    if (!token) return;
    setOrdersLoading(true);
    setOrdersError('');
    try {
      const res = await fetch('/api/admin/orders', {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onLogout();
        return;
      }
      const data = (await res.json()) as { orders?: OrderRecord[]; error?: string };
      if (!res.ok) {
        setOrdersError(data.error || 'Não foi possível carregar os pedidos.');
        return;
      }
      setOrders(Array.isArray(data.orders) ? data.orders : []);
    } catch {
      setOrdersError('Erro de conexão ao buscar pedidos no servidor.');
    } finally {
      setOrdersLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setPixKeyDraft(paymentSettings.pixKey);
      setPixKeyTypeDraft(paymentSettings.pixKeyType);
      setPixNameDraft(paymentSettings.pixMerchantName);
      setPixCityDraft(paymentSettings.pixMerchantCity);
      setInfiniteHandleDraft(paymentSettings.infinitePayHandle);
      setPaymentSaveError('');
      setAuthError('');
      setAuthEmailInput('');
      setAuthPasswordInput('');
      setAuthConfirmPasswordInput('');
      setPwdFeedback(null);

      let cancelled = false;
      setAuthLoading(true);
      fetch('/api/admin/auth-status')
        .then((r) => r.json())
        .then((data: { isConfigured?: boolean; hasEnvPassword?: boolean }) => {
          if (cancelled) return;
          setAuthStatus({
            isConfigured: Boolean(data.isConfigured),
            hasEnvPassword: Boolean(data.hasEnvPassword),
          });
        })
        .catch(() => {
          if (!cancelled) {
            setAuthError('Não foi possível verificar o status de autenticação com o servidor.');
          }
        })
        .finally(() => {
          if (!cancelled) setAuthLoading(false);
        });

      return () => {
        cancelled = true;
      };
    }
  }, [isOpen, initialTab, paymentSettings]);

  useEffect(() => {
    if (isOpen && adminToken) {
      void loadOrders(adminToken);
    }
    if (!adminToken) {
      setOrders([]);
    }
  }, [isOpen, adminToken]);

  if (!isOpen) return null;

  const handleUpdateOrderStatus = async (orderNumber: string, status: OrderStatus) => {
    if (!adminToken) return;
    setUpdatingOrderNumber(orderNumber);
    try {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderNumber)}`, {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({ status }),
      });
      if (res.status === 401) {
        onLogout();
        return;
      }
      const data = (await res.json()) as { order?: OrderRecord };
      if (res.ok && data.order) {
        setOrders((prev) =>
          prev.map((o) => (o.orderNumber === orderNumber ? (data.order as OrderRecord) : o))
        );
      }
    } catch {
      setOrdersError('Erro de conexão ao atualizar o status do pedido.');
    } finally {
      setUpdatingOrderNumber(null);
    }
  };

  const handleDeleteOrder = async (orderNumber: string) => {
    if (!adminToken) return;
    setUpdatingOrderNumber(orderNumber);
    try {
      const res = await fetch(`/api/admin/orders/${encodeURIComponent(orderNumber)}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${adminToken}` },
      });
      if (res.status === 401) {
        onLogout();
        return;
      }
      if (res.ok) {
        setOrders((prev) => prev.filter((o) => o.orderNumber !== orderNumber));
        setConfirmDeleteOrder(null);
      }
    } catch {
      setOrdersError('Erro de conexão ao excluir o pedido.');
    } finally {
      setUpdatingOrderNumber(null);
    }
  };

  const featuredProducts = [...products]
    .filter((p) => Boolean(p.featured))
    .sort((a, b) => (a.featuredOrder ?? 999) - (b.featuredOrder ?? 999))
    .slice(0, 5);
  const featuredIds = featuredProducts.map((p) => p.id);

  const handleToggleFeatured = (productId: string) => {
    const isAlreadyFeatured = featuredIds.includes(productId);
    if (isAlreadyFeatured) {
      setFeaturedLimitWarning(false);
      onSetFeaturedProducts(featuredIds.filter((id) => id !== productId));
      return;
    }
    if (featuredIds.length >= 5) {
      setFeaturedLimitWarning(true);
      return;
    }
    setFeaturedLimitWarning(false);
    onSetFeaturedProducts([...featuredIds, productId]);
  };

  const handleMoveFeatured = (index: number, direction: -1 | 1) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= featuredIds.length) return;
    const nextOrder = [...featuredIds];
    const [moved] = nextOrder.splice(index, 1);
    nextOrder.splice(targetIndex, 0, moved);
    onSetFeaturedProducts(nextOrder);
  };

  const handleAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');

    const isClaimMode = authStatus && !authStatus.isConfigured && !authStatus.hasEnvPassword;

    if (isClaimMode) {
      if (authPasswordInput.length < 8) {
        setAuthError('Escolha uma senha forte com pelo menos 8 caracteres.');
        return;
      }
      if (authPasswordInput !== authConfirmPasswordInput) {
        setAuthError('A confirmação de senha não confere.');
        return;
      }
    }

    setAuthSubmitting(true);
    try {
      const endpoint = isClaimMode ? '/api/admin/claim' : '/api/admin/login';
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: authEmailInput.trim(),
          password: authPasswordInput,
        }),
      });
      const data = (await response.json()) as {
        token?: string;
        email?: string;
        error?: string;
        code?: string;
      };

      if (!response.ok || !data.token) {
        if (data.code === 'NEEDS_CLAIM') {
          setAuthStatus((prev) =>
            prev ? { ...prev, isConfigured: false, hasEnvPassword: false } : prev
          );
        }
        setAuthError(data.error || 'Falha ao autenticar no painel.');
        return;
      }

      setAuthPasswordInput('');
      setAuthConfirmPasswordInput('');
      onAuthenticated(data.token, data.email || authEmailInput.trim());
    } catch {
      setAuthError('Erro de conexão ao autenticar. Tente novamente.');
    } finally {
      setAuthSubmitting(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setPwdFeedback(null);

    if (!adminToken) return;
    if (newPwd.length < 8) {
      setPwdFeedback({ type: 'err', text: 'A nova senha deve ter pelo menos 8 caracteres.' });
      return;
    }
    if (newPwd !== confirmNewPwd) {
      setPwdFeedback({ type: 'err', text: 'A confirmação da nova senha não confere.' });
      return;
    }

    setPwdSaving(true);
    try {
      const res = await fetch('/api/admin/change-password', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${adminToken}`,
        },
        body: JSON.stringify({
          currentPassword: currentPwd,
          newPassword: newPwd,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok) {
        setPwdFeedback({ type: 'err', text: data.error || 'Não foi possível alterar a senha.' });
        return;
      }

      setCurrentPwd('');
      setNewPwd('');
      setConfirmNewPwd('');
      setPwdFeedback({ type: 'ok', text: 'Senha administrativa atualizada com sucesso!' });
    } catch {
      setPwdFeedback({ type: 'err', text: 'Erro de conexão ao atualizar a senha.' });
    } finally {
      setPwdSaving(false);
    }
  };

  const handleSavePayments = async (e: React.FormEvent) => {
    e.preventDefault();
    setPaymentSaveError('');
    const ok = await onSavePaymentSettings({
      pixKey: pixKeyDraft.trim(),
      pixKeyType: pixKeyTypeDraft,
      pixMerchantName: pixNameDraft.trim() || 'paraguai ate voce',
      pixMerchantCity: pixCityDraft.trim() || 'Foz do Iguacu',
      infinitePayHandle: infiniteHandleDraft.trim().replace(/^[@$]+/, ''),
    });
    if (ok === false) {
      setPaymentSaveError('Sua sessão expirou. Entre novamente para salvar no servidor.');
      return;
    }
    setPaymentSavedToast(true);
    window.setTimeout(() => setPaymentSavedToast(false), 2000);
  };

  const activePreviewUrl =
    imageMode === 'upload'
      ? uploadedImageDataUrl || undefined
      : imageMode === 'url'
        ? isSafeImageUrl(customImageUrl)
          ? customImageUrl.trim() || undefined
          : undefined
        : IMAGE_PRESETS[presetIndex]?.imageUrl;

  const handleCategorySelect = (nextCategory: CategoryId) => {
    setCategory(nextCategory);
    if (nextCategory === 'academia') {
      setAllowDirectCart(true);
      setAvailability('disponivel');
      setRegulatoryNotice('Suplemento alimentar regularizado para venda direta.');
    } else if (nextCategory === 'tirzepatidas') {
      setAllowDirectCart(false);
      setAvailability('sob_consulta');
      setRegulatoryNotice(
        'Categoria informativa: sujeito a regulamentação e prescrição médica quando aplicável.'
      );
    } else if (nextCategory === 'hormonios') {
      setAllowDirectCart(false);
      setAvailability('sob_consulta');
      setRegulatoryNotice(
        'Dispensação condicionada às exigências legais e retenção de receituário.'
      );
    } else {
      setAllowDirectCart(false);
      setAvailability('sob_consulta');
      setRegulatoryNotice(
        'Uso exclusivo profissional habilitado em conformidade com normas sanitárias.'
      );
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setImageUploadError('Selecione um arquivo de imagem válido (JPG, PNG, WEBP).');
      return;
    }

    setImageUploadError('');
    setIsProcessingImage(true);
    try {
      const compressed = await compressImageFile(file);
      setUploadedImageDataUrl(compressed);
      setUploadedFileName(file.name);
    } catch (err) {
      setImageUploadError(
        err instanceof Error ? err.message : 'Erro ao processar a imagem selecionada.'
      );
    } finally {
      setIsProcessingImage(false);
    }
  };

  const handleRowPhotoChange = async (
    productId: string,
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file || !file.type.startsWith('image/')) return;
    try {
      const compressed = await compressImageFile(file);
      onUpdateProduct(productId, {
        imageUrl: compressed,
        updatedAt: new Date().toISOString().slice(0, 10),
      });
      setSavedFeedbackId(productId);
      window.setTimeout(() => {
        setSavedFeedbackId((curr) => (curr === productId ? null : curr));
      }, 1400);
    } catch {
      // Ignore malformed image
    }
  };

  const handleCreateProduct = (e: React.FormEvent) => {
    e.preventDefault();
    const numericPrice = Number(price.replace(',', '.'));
    if (!name.trim() || Number.isNaN(numericPrice) || numericPrice <= 0) return;

    const preset = IMAGE_PRESETS[presetIndex] || IMAGE_PRESETS[0];
    const generatedSku =
      sku.trim() || `PAV-${category.slice(0, 3).toUpperCase()}-${Math.floor(400 + Math.random() * 500)}`;

    if (imageMode === 'url' && customImageUrl.trim() && !isSafeImageUrl(customImageUrl)) {
      setImageUploadError('Informe um link de imagem válido começando com https:// ou http://.');
      return;
    }

    const resolvedImageUrl =
      imageMode === 'upload'
        ? uploadedImageDataUrl || undefined
        : imageMode === 'url'
          ? customImageUrl.trim() || undefined
          : preset.imageUrl;

    const parsedShipping = Number(shippingFeeInput.replace(',', '.'));
    const resolvedShippingFee =
      Number.isFinite(parsedShipping) && parsedShipping >= 0
        ? parsedShipping
        : FIXED_SHIPPING_FEE;

    const canFeatureNew = featuredOnCreate && featuredIds.length < 5;

    const newProduct: Product = {
      id: `prod-${Date.now()}`,
      name: name.trim(),
      category,
      description: description.trim() || 'Produto cadastrado pelo painel administrativo.',
      technicalDetails: 'Procedência verificada e rastreabilidade por lote.',
      price: numericPrice,
      shippingFee: resolvedShippingFee,
      sku: generatedSku,
      availability,
      allowDirectCart,
      regulatoryNotice: regulatoryNotice.trim(),
      imageUrl: resolvedImageUrl,
      visualVariant: imageMode === 'preset' ? preset.variant : 'whey',
      featured: canFeatureNew,
      featuredOrder: canFeatureNew ? featuredIds.length : undefined,
      updatedAt: new Date().toISOString().slice(0, 10),
    };

    onAddProduct(newProduct);
    setName('');
    setPrice('');
    setShippingFeeInput(FIXED_SHIPPING_FEE.toFixed(2));
    setSku('');
    setDescription('');
    setFeaturedOnCreate(false);
    setUploadedImageDataUrl('');
    setUploadedFileName('');
    setCustomImageUrl('');
    setImageUploadError('');
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSaveInlinePrice = (product: Product) => {
    const raw = priceDrafts[product.id];
    if (raw === undefined) return;
    const parsed = Number(raw.replace(',', '.'));
    if (Number.isNaN(parsed) || parsed <= 0) return;

    onUpdateProduct(product.id, {
      price: parsed,
      updatedAt: new Date().toISOString().slice(0, 10),
    });

    setSavedFeedbackId(product.id);
    window.setTimeout(() => {
      setSavedFeedbackId((curr) => (curr === product.id ? null : curr));
    }, 1400);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#071326]/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Painel Administrativo de Catálogo"
      onClick={onClose}
    >
      <div
        className="w-full max-w-5xl max-h-[90vh] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {!adminToken ? (
          <div className="p-6 sm:p-10 max-w-md mx-auto w-full my-auto">
            <div className="flex items-start justify-between gap-4 mb-6">
              <div className="flex items-center gap-3">
                <div className="w-11 h-11 rounded-xl bg-[#0B1D3A] text-white flex items-center justify-center shrink-0">
                  <Lock className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0B1D3A]">
                    {authStatus && !authStatus.isConfigured && !authStatus.hasEnvPassword
                      ? 'Configurar Senha Exclusiva'
                      : 'Acesso Exclusivo do Proprietário'}
                  </h2>
                  <p className="text-xs text-slate-500">
                    Área restrita para gestão do catálogo e recebimentos.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label="Fechar login administrativo"
                className="w-9 h-9 rounded-lg border border-slate-200 bg-white flex items-center justify-center text-slate-600 hover:text-[#0B1D3A] cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {authLoading ? (
              <p className="text-sm text-slate-500 py-8 text-center">
                Verificando proteção do painel...
              </p>
            ) : (
              <form onSubmit={handleAuthSubmit} className="space-y-4">
                {authStatus && !authStatus.isConfigured && !authStatus.hasEnvPassword && (
                  <div className="p-3.5 rounded-xl bg-[#ECFDF5] border border-[#059669]/25 text-xs text-[#047857] leading-relaxed">
                    <strong>Primeiro acesso:</strong> defina abaixo sua senha pessoal de administrador. Após criada, somente o seu e-mail e esta senha poderão abrir o painel.
                  </div>
                )}

                <div>
                  <label htmlFor="adm-auth-email" className="block text-xs font-medium text-slate-600 mb-1">
                    E-mail do proprietário
                  </label>
                  <input
                    id="adm-auth-email"
                    type="email"
                    required
                    value={authEmailInput}
                    onChange={(e) => setAuthEmailInput(e.target.value)}
                    placeholder="seuemail@dominio.com"
                    className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-[#059669]"
                  />
                </div>

                <div>
                  <label htmlFor="adm-auth-pwd" className="block text-xs font-medium text-slate-600 mb-1">
                    {authStatus && !authStatus.isConfigured && !authStatus.hasEnvPassword
                      ? 'Criar senha administrativa (mín. 8 caracteres)'
                      : 'Senha administrativa'}
                  </label>
                  <div className="relative">
                    <input
                      id="adm-auth-pwd"
                      type={showAuthPassword ? 'text' : 'password'}
                      required
                      minLength={authStatus && !authStatus.isConfigured && !authStatus.hasEnvPassword ? 8 : 1}
                      value={authPasswordInput}
                      onChange={(e) => setAuthPasswordInput(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-3.5 pr-10 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-[#059669]"
                    />
                    <button
                      type="button"
                      onClick={() => setShowAuthPassword((v) => !v)}
                      aria-label={showAuthPassword ? 'Ocultar senha' : 'Mostrar senha'}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-[#0B1D3A] cursor-pointer"
                    >
                      {showAuthPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                {authStatus && !authStatus.isConfigured && !authStatus.hasEnvPassword && (
                  <div>
                    <label
                      htmlFor="adm-auth-confirm"
                      className="block text-xs font-medium text-slate-600 mb-1"
                    >
                      Confirmar senha
                    </label>
                    <input
                      id="adm-auth-confirm"
                      type={showAuthPassword ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={authConfirmPasswordInput}
                      onChange={(e) => setAuthConfirmPasswordInput(e.target.value)}
                      placeholder="Repita a senha"
                      className="w-full px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-[#059669]"
                    />
                  </div>
                )}

                {authError && (
                  <p className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                    {authError}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={authSubmitting}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 text-sm font-semibold text-white bg-[#0B1D3A] hover:bg-[#132C54] disabled:opacity-60 rounded-lg transition-colors cursor-pointer"
                >
                  <KeyRound className="w-4 h-4" aria-hidden="true" />
                  <span>
                    {authSubmitting
                      ? 'Verificando...'
                      : authStatus && !authStatus.isConfigured && !authStatus.hasEnvPassword
                        ? 'Criar Senha e Entrar'
                        : 'Entrar no Painel'}
                  </span>
                </button>
              </form>
            )}
          </div>
        ) : (
          <>
            {/* Header */}
            <div className="px-6 py-4 border-b border-slate-200 bg-[#F8FAFC] space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-display text-xl font-bold text-[#0B1D3A]">
                      Painel Administrativo
                    </h2>
                    <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#047857] bg-[#ECFDF5] px-2 py-0.5 rounded-md border border-[#059669]/20">
                      <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                      <span>{adminEmail}</span>
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Gerencie produtos, fotos, preços, sua chave PIX e sua conta InfinitePay.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {activeTab === 'catalog' && (
                    <button
                      type="button"
                      onClick={onResetCatalog}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-600 hover:text-[#0B1D3A] bg-white border border-slate-200 rounded-lg cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Restaurar padrão</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={onLogout}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-600 hover:text-red-600 bg-white border border-slate-200 rounded-lg cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Bloquear painel</span>
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    aria-label="Fechar painel administrativo"
                    className="w-10 h-10 rounded-lg border border-slate-200 bg-white flex items-center justify-center text-slate-600 hover:text-[#0B1D3A] cursor-pointer"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg self-start">
                <button
                  type="button"
                  onClick={() => setActiveTab('catalog')}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    activeTab === 'catalog'
                      ? 'bg-white text-[#0B1D3A] shadow-xs'
                      : 'text-slate-600 hover:text-[#0B1D3A]'
                  }`}
                >
                  Catálogo &amp; Preços
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab('orders');
                    void loadOrders();
                  }}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    activeTab === 'orders'
                      ? 'bg-white text-[#0B1D3A] shadow-xs'
                      : 'text-slate-600 hover:text-[#0B1D3A]'
                  }`}
                >
                  <Package className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Pedidos ({orders.length})</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('payments')}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    activeTab === 'payments'
                      ? 'bg-white text-[#0B1D3A] shadow-xs'
                      : 'text-slate-600 hover:text-[#0B1D3A]'
                  }`}
                >
                  PIX &amp; InfinitePay
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab('security')}
                  className={`px-3.5 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                    activeTab === 'security'
                      ? 'bg-white text-[#0B1D3A] shadow-xs'
                      : 'text-slate-600 hover:text-[#0B1D3A]'
                  }`}
                >
                  Segurança &amp; Acesso
                </button>
              </div>
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto p-6 space-y-8">
              {activeTab === 'orders' ? (
                <div className="space-y-6">
                  {/* Top Summary Metrics */}
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
                    <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200">
                      <span className="block text-[11px] font-medium text-slate-500">
                        Total de pedidos
                      </span>
                      <span className="font-mono-num text-xl font-bold text-[#0B1D3A]">
                        {orders.length}
                      </span>
                    </div>
                    <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200">
                      <span className="block text-[11px] font-medium text-slate-500">
                        Aguardando pagamento
                      </span>
                      <span className="font-mono-num text-xl font-bold text-amber-700">
                        {orders.filter((o) => o.status === 'aguardando_pagamento').length}
                      </span>
                    </div>
                    <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200">
                      <span className="block text-[11px] font-medium text-slate-500">
                        Pagos / Em andamento
                      </span>
                      <span className="font-mono-num text-xl font-bold text-[#047857]">
                        {
                          orders.filter(
                            (o) =>
                              o.status === 'pago' ||
                              o.status === 'em_separacao' ||
                              o.status === 'enviado' ||
                              o.status === 'entregue'
                          ).length
                        }
                      </span>
                    </div>
                    <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200">
                      <span className="block text-[11px] font-medium text-slate-500">
                        Volume em pedidos
                      </span>
                      <span className="font-mono-num text-xl font-bold text-[#0B1D3A]">
                        {formatBRL(
                          orders
                            .filter((o) => o.status !== 'cancelado')
                            .reduce((sum, o) => sum + o.totalAmount, 0)
                        )}
                      </span>
                    </div>
                  </div>

                  {/* Filter & Search Bar */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="relative flex-1 max-w-md">
                      <Search
                        className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                        aria-hidden="true"
                      />
                      <input
                        type="search"
                        value={orderSearch}
                        onChange={(e) => setOrderSearch(e.target.value)}
                        placeholder="Buscar por pedido, cliente, e-mail ou CEP..."
                        className="w-full pl-9 pr-3.5 py-2 text-xs sm:text-sm bg-[#F8FAFC] border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-[#059669]"
                      />
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        aria-label="Filtrar pedidos por status"
                        value={orderStatusFilter}
                        onChange={(e) =>
                          setOrderStatusFilter(e.target.value as 'all' | OrderStatus)
                        }
                        className="px-3 py-2 text-xs sm:text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#059669]"
                      >
                        <option value="all">Todos os status</option>
                        <option value="aguardando_pagamento">Aguardando pagamento</option>
                        <option value="pago">Pago</option>
                        <option value="em_separacao">Em separação</option>
                        <option value="enviado">Enviado</option>
                        <option value="entregue">Entregue</option>
                        <option value="cancelado">Cancelado</option>
                      </select>

                      <button
                        type="button"
                        onClick={() => void loadOrders()}
                        disabled={ordersLoading}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-[#0B1D3A] bg-white border border-slate-200 hover:bg-slate-50 rounded-lg cursor-pointer"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${ordersLoading ? 'animate-spin' : ''}`}
                          aria-hidden="true"
                        />
                        <span>Atualizar</span>
                      </button>
                    </div>
                  </div>

                  {ordersError && (
                    <p className="p-3 rounded-lg bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                      {ordersError}
                    </p>
                  )}

                  {(() => {
                    const q = orderSearch.trim().toLowerCase();
                    const filteredOrders = orders.filter((order) => {
                      if (orderStatusFilter !== 'all' && order.status !== orderStatusFilter) {
                        return false;
                      }
                      if (!q) return true;
                      return (
                        order.orderNumber.toLowerCase().includes(q) ||
                        order.customerName.toLowerCase().includes(q) ||
                        order.customerEmail.toLowerCase().includes(q) ||
                        order.customerPhone.toLowerCase().includes(q) ||
                        order.address.cep.toLowerCase().includes(q)
                      );
                    });

                    if (ordersLoading && orders.length === 0) {
                      return (
                        <div className="p-10 text-center text-sm text-slate-500 border border-slate-200 rounded-xl bg-[#F8FAFC]">
                          Carregando pedidos registrados...
                        </div>
                      );
                    }

                    if (filteredOrders.length === 0) {
                      return (
                        <div className="p-10 text-center border border-slate-200 rounded-xl bg-[#F8FAFC] space-y-2">
                          <Package className="w-8 h-8 text-slate-400 mx-auto" aria-hidden="true" />
                          <h3 className="font-display text-sm font-semibold text-[#0B1D3A]">
                            {orders.length === 0
                              ? 'Nenhuma compra registrada ainda'
                              : 'Nenhum pedido encontrado para este filtro'}
                          </h3>
                          <p className="text-xs text-slate-500 max-w-md mx-auto">
                            Todas as compras finalizadas no site (Cartão InfinitePay, Pix à vista ou Atendimento) aparecem automaticamente nesta aba exclusiva.
                          </p>
                        </div>
                      );
                    }

                    return (
                      <div className="space-y-4">
                        {filteredOrders.map((order) => {
                          const phoneDigits = order.customerPhone.replace(/\D/g, '');
                          const whatsappHref =
                            phoneDigits.length >= 10
                              ? `https://wa.me/${phoneDigits.startsWith('55') ? phoneDigits : `55${phoneDigits}`}?text=${encodeURIComponent(
                                  `Olá ${order.customerName}, aqui é da equipe paraguai ate voce sobre o pedido ${order.orderNumber}.`
                                )}`
                              : undefined;
                          const paymentLabel =
                            order.paymentMethod === 'credit_card'
                              ? 'Cartão · InfinitePay'
                              : order.paymentMethod === 'pix'
                                ? 'Pix à vista'
                                : 'Atendimento WhatsApp';

                          return (
                            <article
                              key={order.orderNumber}
                              className="p-5 rounded-xl bg-white border border-slate-200 space-y-4"
                            >
                              {/* Order Header */}
                              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100">
                                <div>
                                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                                    <span className="font-mono-num text-sm font-bold text-[#0B1D3A]">
                                      #{order.orderNumber}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span>
                                      {new Date(order.createdAt).toLocaleString('pt-BR')}
                                    </span>
                                    <span aria-hidden="true">·</span>
                                    <span className="font-medium text-[#047857]">
                                      {paymentLabel}
                                    </span>
                                  </div>
                                </div>

                                <div className="flex flex-wrap items-center gap-2">
                                  <select
                                    aria-label={`Status do pedido ${order.orderNumber}`}
                                    value={order.status}
                                    disabled={updatingOrderNumber === order.orderNumber}
                                    onChange={(e) =>
                                      void handleUpdateOrderStatus(
                                        order.orderNumber,
                                        e.target.value as OrderStatus
                                      )
                                    }
                                    className={`px-3 py-1.5 text-xs font-semibold rounded-lg border cursor-pointer focus:outline-none ${ORDER_STATUS_STYLES[order.status]}`}
                                  >
                                    {(Object.keys(ORDER_STATUS_LABELS) as OrderStatus[]).map(
                                      (st) => (
                                        <option key={st} value={st}>
                                          {ORDER_STATUS_LABELS[st]}
                                        </option>
                                      )
                                    )}
                                  </select>

                                  {confirmDeleteOrder === order.orderNumber ? (
                                    <div className="inline-flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        onClick={() => void handleDeleteOrder(order.orderNumber)}
                                        disabled={updatingOrderNumber === order.orderNumber}
                                        className="px-2.5 py-1.5 text-xs font-semibold text-white bg-red-600 hover:bg-red-700 rounded-lg cursor-pointer"
                                      >
                                        Confirmar
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => setConfirmDeleteOrder(null)}
                                        className="px-2.5 py-1.5 text-xs font-semibold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                                      >
                                        Cancelar
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setConfirmDeleteOrder(order.orderNumber)}
                                      aria-label={`Excluir pedido ${order.orderNumber}`}
                                      className="p-2 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                                    >
                                      <Trash2 className="w-4 h-4" />
                                    </button>
                                  )}
                                </div>
                              </div>

                              {/* Order Details Grid */}
                              <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 text-xs">
                                {/* Customer + Delivery */}
                                <div className="lg:col-span-7 space-y-3">
                                  <div className="space-y-1">
                                    <p className="font-semibold text-[#0B1D3A] text-sm">
                                      {order.customerName}
                                    </p>
                                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-600">
                                      <span>{order.customerEmail}</span>
                                      <span aria-hidden="true">·</span>
                                      <span className="font-mono-num">{order.customerPhone}</span>
                                      {whatsappHref && (
                                        <a
                                          href={whatsappHref}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="inline-flex items-center gap-1 font-semibold text-[#059669] hover:text-[#047857]"
                                        >
                                          <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                                          <span>Chamar cliente</span>
                                        </a>
                                      )}
                                    </div>
                                  </div>

                                  <div className="p-3 rounded-lg bg-[#F8FAFC] border border-slate-200/80 space-y-1 text-slate-600">
                                    <div className="flex items-center gap-1.5 font-semibold text-[#0B1D3A]">
                                      <MapPin className="w-3.5 h-3.5 text-[#059669]" aria-hidden="true" />
                                      <span>
                                        {order.address.streetName}, nº{' '}
                                        {order.address.residenceNumber} — {order.address.neighborhood}
                                      </span>
                                    </div>
                                    <p>
                                      CEP <span className="font-mono-num">{order.address.cep}</span>
                                      {order.address.cityState ? ` · ${order.address.cityState}` : ''}
                                      {order.address.region ? ` · Região ${order.address.region}` : ''}
                                    </p>
                                    {order.address.referencePoint && (
                                      <p className="text-slate-500">
                                        Referência: {order.address.referencePoint}
                                      </p>
                                    )}
                                    {order.address.estimatedDelivery && (
                                      <p className="text-[#047857] font-medium">
                                        Prazo estimado: {order.address.estimatedDelivery}
                                      </p>
                                    )}
                                  </div>
                                </div>

                                {/* Items + Totals */}
                                <div className="lg:col-span-5 p-3.5 rounded-lg bg-[#071326] text-white space-y-2.5">
                                  <p className="text-[11px] font-semibold text-[#34D399]">
                                    Itens da compra ({order.items.reduce((s, i) => s + i.quantity, 0)})
                                  </p>
                                  <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                                    {order.items.map((item, idx) => (
                                      <div
                                        key={`${order.orderNumber}-${idx}`}
                                        className="flex items-start justify-between gap-2 text-xs"
                                      >
                                        <span className="text-slate-200">
                                          <strong className="font-mono-num text-white">
                                            {item.quantity}x
                                          </strong>{' '}
                                          {item.name}
                                        </span>
                                        <span className="font-mono-num text-slate-300 shrink-0">
                                          {formatBRL(item.unitPrice * item.quantity)}
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                  <div className="pt-2 border-t border-white/10 space-y-1 text-[11px] text-slate-300">
                                    <div className="flex justify-between">
                                      <span>Subtotal</span>
                                      <span className="font-mono-num">
                                        {formatBRL(order.subtotalAmount)}
                                      </span>
                                    </div>
                                    <div className="flex justify-between">
                                      <span>Frete fixo</span>
                                      <span className="font-mono-num">
                                        {formatBRL(order.shippingFee)}
                                      </span>
                                    </div>
                                    <div className="pt-1 flex justify-between text-sm font-bold text-white">
                                      <span>Total</span>
                                      <span className="font-mono-num text-[#34D399]">
                                        {formatBRL(order.totalAmount)}
                                      </span>
                                    </div>
                                  </div>
                                </div>
                              </div>
                            </article>
                          );
                        })}
                      </div>
                    );
                  })()}
                </div>
              ) : activeTab === 'security' ? (
                <div className="max-w-2xl space-y-6">
                  <div className="p-5 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-2">
                    <div className="flex items-center gap-2 text-sm font-bold text-[#0B1D3A]">
                      <ShieldCheck className="w-4 h-4 text-[#059669]" aria-hidden="true" />
                      <span>Acesso Exclusivo Ativo</span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      Somente o e-mail <strong>{adminEmail}</strong> autenticado com sua senha pessoal pode editar produtos, preços, chave PIX ou conta InfinitePay. Visitantes comuns veem apenas a vitrine e o carrinho.
                    </p>
                    <p className="text-xs text-slate-500">
                      Dica: você pode abrir este acesso pelo link discreto <strong>Acesso restrito</strong> no rodapé ou adicionando <strong>/#admin</strong> ao final do endereço do site.
                    </p>
                  </div>

                  {!authStatus?.hasEnvPassword ? (
                    <form
                      onSubmit={handleChangePassword}
                      className="p-5 sm:p-6 rounded-xl bg-white border border-slate-200 space-y-4"
                    >
                      <h3 className="font-display text-base font-bold text-[#0B1D3A]">
                        Alterar Senha do Painel
                      </h3>
                      <div>
                        <label htmlFor="sec-cur" className="block text-xs font-medium text-slate-600 mb-1">
                          Senha atual
                        </label>
                        <input
                          id="sec-cur"
                          type="password"
                          required
                          value={currentPwd}
                          onChange={(e) => setCurrentPwd(e.target.value)}
                          className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-[#059669]"
                        />
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                        <div>
                          <label htmlFor="sec-new" className="block text-xs font-medium text-slate-600 mb-1">
                            Nova senha (mín. 8 caracteres)
                          </label>
                          <input
                            id="sec-new"
                            type="password"
                            required
                            minLength={8}
                            value={newPwd}
                            onChange={(e) => setNewPwd(e.target.value)}
                            className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-[#059669]"
                          />
                        </div>
                        <div>
                          <label htmlFor="sec-conf" className="block text-xs font-medium text-slate-600 mb-1">
                            Confirmar nova senha
                          </label>
                          <input
                            id="sec-conf"
                            type="password"
                            required
                            minLength={8}
                            value={confirmNewPwd}
                            onChange={(e) => setConfirmNewPwd(e.target.value)}
                            className="w-full px-3.5 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:bg-white focus:border-[#059669]"
                          />
                        </div>
                      </div>

                      {pwdFeedback && (
                        <p
                          className={`text-xs font-medium ${
                            pwdFeedback.type === 'ok' ? 'text-[#059669]' : 'text-red-600'
                          }`}
                        >
                          {pwdFeedback.text}
                        </p>
                      )}

                      <button
                        type="submit"
                        disabled={pwdSaving}
                        className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#0B1D3A] hover:bg-[#132C54] disabled:opacity-60 rounded-lg cursor-pointer"
                      >
                        <Save className="w-4 h-4" aria-hidden="true" />
                        <span>{pwdSaving ? 'Salvando...' : 'Atualizar Senha'}</span>
                      </button>
                    </form>
                  ) : (
                    <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-600">
                      Sua senha está protegida diretamente pela variável <strong>ADMIN_PASSWORD</strong> nos Segredos do servidor.
                    </div>
                  )}
                </div>
              ) : activeTab === 'payments' ? (
            <form onSubmit={handleSavePayments} className="space-y-6 max-w-3xl">
              {/* PIX Config */}
              <div className="p-5 sm:p-6 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-4">
                <div className="flex items-center gap-2.5">
                  <QrCode className="w-5 h-5 text-[#059669]" aria-hidden="true" />
                  <div>
                    <h3 className="font-display text-base font-bold text-[#0B1D3A]">
                      Recebimento via PIX (QR Code &amp; Copia e Cola)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Quando o cliente escolher PIX no checkout, o QR Code será gerado automaticamente com sua chave e o valor exato do pedido.
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label htmlFor="pix-type" className="block text-xs font-medium text-slate-600 mb-1">
                      Tipo da chave PIX
                    </label>
                    <select
                      id="pix-type"
                      value={pixKeyTypeDraft}
                      onChange={(e) => setPixKeyTypeDraft(e.target.value as PixKeyType)}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#059669]"
                    >
                      <option value="cpf">CPF</option>
                      <option value="cnpj">CNPJ</option>
                      <option value="phone">Celular</option>
                      <option value="email">E-mail</option>
                      <option value="random">Chave Aleatória</option>
                    </select>
                  </div>

                  <div className="sm:col-span-2">
                    <label htmlFor="pix-key" className="block text-xs font-medium text-slate-600 mb-1">
                      Sua Chave PIX
                    </label>
                    <input
                      id="pix-key"
                      type="text"
                      value={pixKeyDraft}
                      onChange={(e) => setPixKeyDraft(e.target.value)}
                      placeholder={
                        pixKeyTypeDraft === 'email'
                          ? 'seuemail@dominio.com'
                          : pixKeyTypeDraft === 'phone'
                            ? '(45) 99999-0000'
                            : 'Digite sua chave PIX'
                      }
                      className="w-full px-3.5 py-2 text-sm font-mono-num bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#059669]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="pix-name" className="block text-xs font-medium text-slate-600 mb-1">
                      Nome do titular / empresa
                    </label>
                    <input
                      id="pix-name"
                      type="text"
                      value={pixNameDraft}
                      onChange={(e) => setPixNameDraft(e.target.value)}
                      placeholder="paraguai ate voce"
                      className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#059669]"
                    />
                  </div>

                  <div>
                    <label htmlFor="pix-city" className="block text-xs font-medium text-slate-600 mb-1">
                      Cidade do recebedor
                    </label>
                    <input
                      id="pix-city"
                      type="text"
                      value={pixCityDraft}
                      onChange={(e) => setPixCityDraft(e.target.value)}
                      placeholder="Foz do Iguacu"
                      className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#059669]"
                    />
                  </div>
                </div>

                {pixKeyDraft.trim() && (
                  <p className="text-xs text-[#047857] font-medium">
                    Chave normalizada pronta para QR Code: {normalizePixKey(pixKeyDraft, pixKeyTypeDraft)}
                  </p>
                )}
              </div>

              {/* InfinitePay Config */}
              <div className="p-5 sm:p-6 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-4">
                <div className="flex items-center gap-2.5">
                  <CreditCard className="w-5 h-5 text-[#0B1D3A]" aria-hidden="true" />
                  <div>
                    <h3 className="font-display text-base font-bold text-[#0B1D3A]">
                      Cartão de Crédito via App InfinitePay
                    </h3>
                    <p className="text-xs text-slate-500">
                      Ao informar sua InfiniteTag abaixo, os pagamentos no cartão de crédito geram um checkout oficial da InfinitePay e caem diretamente na sua conta do banco InfinitePay.
                    </p>
                  </div>
                </div>

                <div>
                  <label htmlFor="inf-handle" className="block text-xs font-medium text-slate-600 mb-1">
                    Sua InfiniteTag (sem @ ou $)
                  </label>
                  <input
                    id="inf-handle"
                    type="text"
                    value={infiniteHandleDraft}
                    onChange={(e) => setInfiniteHandleDraft(e.target.value)}
                    placeholder="Ex.: paraguaiatevoce"
                    className="w-full px-3.5 py-2 text-sm font-mono-num bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#059669]"
                  />
                </div>

                <div className="p-3.5 rounded-lg bg-white border border-slate-200 text-xs text-slate-600 space-y-1.5 leading-relaxed">
                  <p className="font-semibold text-[#0B1D3A]">
                    Como ativar no seu aplicativo InfinitePay:
                  </p>
                  <p>
                    1. Abra o app InfinitePay e acesse <strong>Vendas &gt; Checkout &gt; Configurações</strong>.
                  </p>
                  <p>
                    2. Ative a opção <strong>Habilitar Checkout Integrado</strong> e confira sua <strong>InfiniteTag</strong> na tela inicial ou em perfil.
                  </p>
                </div>
              </div>

              {paymentSaveError && (
                <p className="text-xs font-medium text-red-600">{paymentSaveError}</p>
              )}

              <div className="flex items-center justify-end gap-3">
                {paymentSavedToast && (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#059669]">
                    <Check className="w-4 h-4" />
                    <span>Configurações salvas!</span>
                  </span>
                )}
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#059669] hover:bg-[#047857] rounded-lg transition-colors cursor-pointer"
                >
                  <Save className="w-4 h-4" aria-hidden="true" />
                  <span>Salvar PIX e InfinitePay</span>
                </button>
              </div>
            </form>
          ) : (
            <>
          {/* New Product Form */}
          <form
            onSubmit={handleCreateProduct}
            className="p-5 sm:p-6 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-4"
          >
            <div className="flex items-center gap-2">
              <Plus className="w-4 h-4 text-[#059669]" aria-hidden="true" />
              <h3 className="font-display text-base font-bold text-[#0B1D3A]">
                Cadastrar Novo Produto
              </h3>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="sm:col-span-2">
                <label htmlFor="adm-name" className="block text-xs font-medium text-slate-600 mb-1">
                  Nome do produto
                </label>
                <input
                  id="adm-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ex.: Glutamina Pura 300g"
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#059669]"
                  required
                />
              </div>

              <div>
                <label htmlFor="adm-cat" className="block text-xs font-medium text-slate-600 mb-1">
                  Categoria
                </label>
                <select
                  id="adm-cat"
                  value={category}
                  onChange={(e) => handleCategorySelect(e.target.value as CategoryId)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#059669]"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.title}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="adm-price" className="block text-xs font-medium text-slate-600 mb-1">
                  Preço (R$)
                </label>
                <input
                  id="adm-price"
                  type="number"
                  step="0.01"
                  min="1"
                  value={price}
                  onChange={(e) => setPrice(e.target.value)}
                  placeholder="149.90"
                  className="w-full px-3.5 py-2 text-sm font-mono-num bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#059669]"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="adm-shipping" className="block text-xs font-medium text-slate-600 mb-1">
                  Frete fixo (R$)
                </label>
                <input
                  id="adm-shipping"
                  type="number"
                  step="0.01"
                  min="0"
                  value={shippingFeeInput}
                  onChange={(e) => setShippingFeeInput(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm font-mono-num bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#059669]"
                  required
                />
              </div>

              <div>
                <label htmlFor="adm-sku" className="block text-xs font-medium text-slate-600 mb-1">
                  Código / Referência (opcional)
                </label>
                <input
                  id="adm-sku"
                  type="text"
                  value={sku}
                  onChange={(e) => setSku(e.target.value)}
                  placeholder="Ex.: PAV-ACA-010"
                  className="w-full px-3.5 py-2 text-sm font-mono-num bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#059669]"
                />
              </div>

              <div>
                <label htmlFor="adm-avail" className="block text-xs font-medium text-slate-600 mb-1">
                  Disponibilidade
                </label>
                <select
                  id="adm-avail"
                  value={availability}
                  onChange={(e) => setAvailability(e.target.value as AvailabilityStatus)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#059669]"
                >
                  <option value="disponivel">Disponível</option>
                  <option value="sob_consulta">Sob consulta</option>
                  <option value="indisponivel">Indisponível</option>
                </select>
              </div>
            </div>

            {/* Custom Photo Selection Block */}
            <div className="p-4 rounded-xl bg-white border border-slate-200 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <span className="text-xs font-semibold text-[#0B1D3A]">
                  Foto do produto
                </span>

                <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg self-start">
                  <button
                    type="button"
                    onClick={() => setImageMode('upload')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      imageMode === 'upload'
                        ? 'bg-white text-[#0B1D3A] shadow-xs'
                        : 'text-slate-600 hover:text-[#0B1D3A]'
                    }`}
                  >
                    <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Enviar foto</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setImageMode('url')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      imageMode === 'url'
                        ? 'bg-white text-[#0B1D3A] shadow-xs'
                        : 'text-slate-600 hover:text-[#0B1D3A]'
                    }`}
                  >
                    <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Colar link (URL)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setImageMode('preset')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      imageMode === 'preset'
                        ? 'bg-white text-[#0B1D3A] shadow-xs'
                        : 'text-slate-600 hover:text-[#0B1D3A]'
                    }`}
                  >
                    <ImageIcon className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Modelos padrão</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
                {/* Preview Thumbnail */}
                <div className="w-28 aspect-[4/3] rounded-lg overflow-hidden border border-slate-200 bg-slate-50 shrink-0">
                  <ProductMedia
                    imageUrl={activePreviewUrl}
                    alt="Pré-visualização da foto do produto"
                    visualVariant={imageMode === 'preset' ? IMAGE_PRESETS[presetIndex]?.variant ?? 'whey' : 'whey'}
                    sku={sku.trim() || 'NOVO'}
                  />
                </div>

                {/* Controls based on mode */}
                <div className="flex-1 w-full">
                  {imageMode === 'upload' && (
                    <div className="space-y-2">
                      <input
                        ref={fileInputRef}
                        id="adm-file-upload"
                        type="file"
                        accept="image/*"
                        onChange={handleFileChange}
                        className="sr-only"
                      />
                      <div className="flex flex-wrap items-center gap-2.5">
                        <label
                          htmlFor="adm-file-upload"
                          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-[#0B1D3A] bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg cursor-pointer transition-colors"
                        >
                          <Upload className="w-3.5 h-3.5 text-[#059669]" aria-hidden="true" />
                          <span>
                            {isProcessingImage
                              ? 'Processando foto...'
                              : uploadedImageDataUrl
                                ? 'Trocar foto selecionada'
                                : 'Escolher foto do dispositivo'}
                          </span>
                        </label>

                        {uploadedImageDataUrl && (
                          <button
                            type="button"
                            onClick={() => {
                              setUploadedImageDataUrl('');
                              setUploadedFileName('');
                              if (fileInputRef.current) fileInputRef.current.value = '';
                            }}
                            className="text-xs font-medium text-red-600 hover:underline cursor-pointer"
                          >
                            Remover foto
                          </button>
                        )}
                      </div>

                      <p className="text-xs text-slate-500">
                        {uploadedFileName
                          ? `Selecionada: ${uploadedFileName}`
                          : 'Aceita JPG, PNG ou WEBP direto do computador ou celular.'}
                      </p>
                      {imageUploadError && (
                        <p className="text-xs font-medium text-red-600">{imageUploadError}</p>
                      )}
                    </div>
                  )}

                  {imageMode === 'url' && (
                    <div className="space-y-1.5">
                      <label htmlFor="adm-img-url" className="block text-xs text-slate-600">
                        Endereço da imagem (https://...)
                      </label>
                      <input
                        id="adm-img-url"
                        type="url"
                        value={customImageUrl}
                        onChange={(e) => setCustomImageUrl(e.target.value)}
                        placeholder="https://exemplo.com/foto-do-produto.jpg"
                        className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#059669]"
                      />
                    </div>
                  )}

                  {imageMode === 'preset' && (
                    <div className="space-y-1.5">
                      <label htmlFor="adm-img" className="block text-xs text-slate-600">
                        Selecionar imagem padrão do catálogo
                      </label>
                      <select
                        id="adm-img"
                        value={presetIndex}
                        onChange={(e) => setPresetIndex(Number(e.target.value))}
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#059669]"
                      >
                        {IMAGE_PRESETS.map((p, idx) => (
                          <option key={p.label} value={idx}>
                            {p.label}
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="adm-desc" className="block text-xs font-medium text-slate-600 mb-1">
                  Descrição breve
                </label>
                <input
                  id="adm-desc"
                  type="text"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Descrição exibida no card da vitrine..."
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#059669]"
                />
              </div>

              <div>
                <label htmlFor="adm-reg" className="block text-xs font-medium text-slate-600 mb-1">
                  Observação regulatória
                </label>
                <input
                  id="adm-reg"
                  type="text"
                  value={regulatoryNotice}
                  onChange={(e) => setRegulatoryNotice(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#059669]"
                />
              </div>
            </div>

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
              <div className="space-y-2">
                <label className="flex items-center gap-2 text-xs sm:text-sm text-[#0B1D3A] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allowDirectCart}
                    onChange={(e) => setAllowDirectCart(e.target.checked)}
                    className="accent-[#059669] w-4 h-4"
                  />
                  <span>Permitir compra direta no carrinho (apenas produtos legalmente comercializáveis)</span>
                </label>

                <label
                  className={`flex items-center gap-2 text-xs sm:text-sm ${
                    featuredIds.length >= 5
                      ? 'text-slate-400 cursor-not-allowed'
                      : 'text-[#0B1D3A] cursor-pointer'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={featuredOnCreate && featuredIds.length < 5}
                    disabled={featuredIds.length >= 5}
                    onChange={(e) => setFeaturedOnCreate(e.target.checked)}
                    className="accent-[#059669] w-4 h-4"
                  />
                  <span>
                    Exibir na sessão animada de destaques ({featuredIds.length}/5 em uso)
                  </span>
                </label>
              </div>

              <button
                type="submit"
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#059669] hover:bg-[#047857] rounded-lg transition-colors cursor-pointer self-start sm:self-auto shrink-0"
              >
                <Plus className="w-4 h-4" aria-hidden="true" />
                <span>Cadastrar Produto</span>
              </button>
            </div>
          </form>

          {/* Featured Animated Strip Selector (Max 5 Products) */}
          <div className="p-5 sm:p-6 rounded-xl bg-[#071326] text-white border border-slate-800 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="flex items-center gap-2">
                  <Star className="w-4 h-4 text-[#34D399]" aria-hidden="true" />
                  <h3 className="font-display text-base font-bold text-white">
                    Sessão Animada de Destaques
                  </h3>
                </div>
                <p className="text-xs text-slate-300 mt-0.5">
                  Escolha abaixo na lista até 5 produtos para aparecerem nas fotos animadas logo abaixo do topo do site.
                </p>
              </div>
              <span className="font-mono-num text-xs font-semibold text-[#34D399]">
                {featuredIds.length} / 5 selecionados
              </span>
            </div>

            {featuredLimitWarning && (
              <p className="p-3 rounded-lg bg-amber-500/15 border border-amber-400/30 text-xs text-amber-200 font-medium">
                Limite máximo de 5 produtos em destaque atingido. Remova um produto abaixo antes de selecionar outro.
              </p>
            )}

            {featuredProducts.length === 0 ? (
              <p className="text-xs text-slate-400 py-3">
                Nenhum produto selecionado. Clique em <strong>Destacar</strong> na tabela abaixo para escolher até 5 produtos.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                {featuredProducts.map((item, idx) => (
                  <div
                    key={item.id}
                    className="p-2.5 rounded-lg bg-white/[0.06] border border-white/10 flex flex-col gap-2"
                  >
                    <div className="aspect-[4/3] w-full rounded-md overflow-hidden bg-[#0B1D3A]">
                      <ProductMedia
                        imageUrl={item.imageUrl}
                        alt={item.name}
                        visualVariant={item.visualVariant}
                        sku={item.sku}
                      />
                    </div>
                    <p className="text-xs font-semibold text-white line-clamp-2 flex-1">
                      {item.name}
                    </p>
                    <div className="flex items-center justify-between gap-1 pt-1.5 border-t border-white/10">
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleMoveFeatured(idx, -1)}
                          disabled={idx === 0}
                          aria-label={`Mover ${item.name} para a esquerda`}
                          className="w-7 h-7 rounded bg-white/10 hover:bg-white/20 disabled:opacity-30 flex items-center justify-center cursor-pointer disabled:cursor-default"
                        >
                          <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleMoveFeatured(idx, 1)}
                          disabled={idx === featuredProducts.length - 1}
                          aria-label={`Mover ${item.name} para a direita`}
                          className="w-7 h-7 rounded bg-white/10 hover:bg-white/20 disabled:opacity-30 flex items-center justify-center cursor-pointer disabled:cursor-default"
                        >
                          <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleFeatured(item.id)}
                        className="text-[11px] font-medium text-red-300 hover:text-red-200 px-1.5 py-1 cursor-pointer"
                      >
                        Remover
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Existing Products Table */}
          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display text-base font-bold text-[#0B1D3A]">
                Produtos Cadastrados ({products.length})
              </h3>
              <span className="text-xs text-slate-500">
                Selecione destaques (máx. 5) ou altere preços e status na tabela
              </span>
            </div>

            <div className="border border-slate-200 rounded-xl overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                  <tr>
                    <th className="py-3 px-4 font-semibold">Produto</th>
                    <th className="py-3 px-4 font-semibold">Categoria</th>
                    <th className="py-3 px-4 font-semibold">Destaque (máx. 5)</th>
                    <th className="py-3 px-4 font-semibold">Disponibilidade</th>
                    <th className="py-3 px-4 font-semibold">Preço (R$)</th>
                    <th className="py-3 px-4 font-semibold text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {products.map((product) => {
                    const draft = priceDrafts[product.id] ?? product.price.toFixed(2);
                    const isSaved = savedFeedbackId === product.id;

                    return (
                      <tr key={product.id} className="hover:bg-slate-50/70">
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-3">
                            <div className="w-14 aspect-[4/3] rounded-md overflow-hidden border border-slate-200 bg-slate-50 shrink-0">
                              <ProductMedia
                                imageUrl={product.imageUrl}
                                alt={product.name}
                                visualVariant={product.visualVariant}
                                sku={product.sku}
                              />
                            </div>
                            <div>
                              <div className="font-medium text-[#0B1D3A]">{product.name}</div>
                              <div className="font-mono-num text-xs text-slate-500">
                                {product.sku} · Frete fixo {formatBRL(getProductShippingFee(product))}
                              </div>
                              <label className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold text-[#059669] hover:text-[#047857] cursor-pointer">
                                <Upload className="w-3 h-3" aria-hidden="true" />
                                <span>Alterar foto</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={(e) => handleRowPhotoChange(product.id, e)}
                                  className="sr-only"
                                />
                              </label>
                            </div>
                          </div>
                        </td>
                        <td className="py-3 px-4 text-xs font-medium text-slate-600 whitespace-nowrap">
                          {getCategoryLabel(product.category)}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => handleToggleFeatured(product.id)}
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer ${
                              featuredIds.includes(product.id)
                                ? 'bg-[#ECFDF5] border-[#059669]/30 text-[#047857]'
                                : 'bg-white border-slate-200 text-slate-600 hover:border-[#0B1D3A] hover:text-[#0B1D3A]'
                            }`}
                          >
                            <Star
                              className={`w-3.5 h-3.5 ${
                                featuredIds.includes(product.id)
                                  ? 'fill-[#059669] text-[#059669]'
                                  : 'text-slate-400'
                              }`}
                              aria-hidden="true"
                            />
                            <span>
                              {featuredIds.includes(product.id) ? 'Em destaque' : 'Destacar'}
                            </span>
                          </button>
                        </td>
                        <td className="py-3 px-4">
                          <select
                            aria-label={`Disponibilidade de ${product.name}`}
                            value={product.availability}
                            onChange={(e) =>
                              onUpdateProduct(product.id, {
                                availability: e.target.value as AvailabilityStatus,
                              })
                            }
                            className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#059669]"
                          >
                            <option value="disponivel">Disponível</option>
                            <option value="sob_consulta">Sob consulta</option>
                            <option value="indisponivel">Indisponível</option>
                          </select>
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            <input
                              type="number"
                              step="0.01"
                              min="1"
                              aria-label={`Editar preço de ${product.name}`}
                              value={draft}
                              onChange={(e) =>
                                setPriceDrafts((prev) => ({
                                  ...prev,
                                  [product.id]: e.target.value,
                                }))
                              }
                              className="w-28 px-2.5 py-1.5 text-xs font-mono-num bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#059669]"
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveInlinePrice(product)}
                              title="Atualizar preço"
                              className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg transition-colors cursor-pointer ${
                                isSaved
                                  ? 'bg-[#059669] text-white'
                                  : 'bg-[#0B1D3A] text-white hover:bg-[#132C54]'
                              }`}
                            >
                              {isSaved ? (
                                <>
                                  <Check className="w-3.5 h-3.5" />
                                  <span>Salvo</span>
                                </>
                              ) : (
                                <>
                                  <Save className="w-3.5 h-3.5" />
                                  <span>Atualizar</span>
                                </>
                              )}
                            </button>
                          </div>
                          <span className="block mt-1 font-mono-num text-[11px] text-slate-400">
                            Atual: {formatBRL(product.price)}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <button
                            type="button"
                            onClick={() => onDeleteProduct(product.id)}
                            aria-label={`Remover ${product.name}`}
                            className="p-2 text-slate-400 hover:text-red-600 rounded-lg hover:bg-red-50 transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
            </>
          )}
        </div>
          </>
        )}
      </div>
    </div>
  );
};
