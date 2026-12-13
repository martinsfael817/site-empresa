import React, { useEffect, useState } from 'react';
import {
  X,
  MessageCircle,
  ShoppingBag,
  ShieldCheck,
  Zap,
  Plus,
  Minus,
  Check,
  FileText,
  CreditCard,
  Truck,
} from 'lucide-react';
import { Product } from '../types';
import {
  buildWhatsAppUrl,
  calculateInstallmentTable,
  formatBRL,
  getAvailabilityLabel,
  getCategoryLabel,
  getProductShippingFee,
} from '../utils/commerce';
import { ProductMedia } from './ProductMedia';

interface ProductModalProps {
  product: Product | null;
  onClose: () => void;
  onAddToCart: (product: Product, quantity: number) => void;
  onBuyNow: (product: Product, quantity: number) => void;
}

type DetailTab = 'detalhes' | 'parcelamento' | 'regulatorio';

export const ProductModal: React.FC<ProductModalProps> = ({
  product,
  onClose,
  onAddToCart,
  onBuyNow,
}) => {
  const [quantity, setQuantity] = useState(1);
  const [detailTab, setDetailTab] = useState<DetailTab>('detalhes');
  const [addedFeedback, setAddedFeedback] = useState(false);

  useEffect(() => {
    setQuantity(1);
    setDetailTab('detalhes');
    setAddedFeedback(false);
  }, [product?.id]);

  if (!product) return null;

  const isAvailable = product.availability !== 'indisponivel';
  const totalForQuantity = product.price * quantity;
  const installments = calculateInstallmentTable(totalForQuantity);

  const whatsappUrl = buildWhatsAppUrl(
    `Olá, equipe paraguai ate voce! Gostaria de atendimento sobre o produto: ${product.name} (Ref.: ${product.sku}) — Quantidade: ${quantity} un.`
  );

  const handleAdd = () => {
    if (!isAvailable) return;
    onAddToCart(product, quantity);
    setAddedFeedback(true);
    window.setTimeout(() => setAddedFeedback(false), 1600);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#071326]/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="product-modal-title"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl max-h-[92vh] overflow-y-auto bg-white rounded-2xl shadow-2xl border border-slate-200"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar detalhes do produto"
          className="absolute top-4 right-4 z-10 w-10 h-10 rounded-lg bg-white/95 border border-slate-200 flex items-center justify-center text-slate-600 hover:text-[#0B1D3A] hover:bg-slate-50 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-12">
          {/* Left Media & Regulatory Card */}
          <div className="md:col-span-5 bg-slate-50 border-b md:border-b-0 md:border-r border-slate-200 flex flex-col justify-between">
            <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
              <ProductMedia
                imageUrl={product.imageUrl}
                alt={product.name}
                visualVariant={product.visualVariant}
                sku={product.sku}
              />
            </div>

            <div className="p-6 bg-[#F8FAFC] border-t border-slate-200/80 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#0B1D3A]">
                <ShieldCheck className="w-4 h-4 text-[#059669] shrink-0" aria-hidden="true" />
                <span>Procedência &amp; Garantia Sanitária</span>
              </div>
              <p className="text-xs text-slate-600 leading-relaxed">
                {product.regulatoryNotice}
              </p>
              <p className="font-mono-num text-[11px] text-slate-400">
                Atualizado em {product.updatedAt} · Ref. {product.sku}
              </p>
            </div>
          </div>

          {/* Right Rich Details & 3 Action Tabs */}
          <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-xs text-slate-500 mb-2 pr-10">
                <span className="font-semibold text-[#047857]">
                  {getCategoryLabel(product.category)}
                </span>
                <span aria-hidden="true">·</span>
                <span>{getAvailabilityLabel(product.availability)}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono-num">{product.sku}</span>
              </div>

              <h2
                id="product-modal-title"
                className="font-display text-2xl sm:text-3xl font-bold text-[#0B1D3A] leading-tight"
              >
                {product.name}
              </h2>

              {/* Price + Quantity */}
              <div className="mt-5 pb-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="block text-xs font-medium text-slate-500">
                    {product.allowDirectCart ? 'Valor unitário' : 'Valor referencial'}
                  </span>
                  <span className="font-mono-num text-2xl sm:text-3xl font-bold text-[#0B1D3A]">
                    {formatBRL(totalForQuantity)}
                  </span>
                  <span className="block text-xs text-slate-500 font-mono-num mt-0.5">
                    ou até 12x de {formatBRL(installments[11].monthlyAmount)} com juros
                  </span>
                  <span className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-[#047857]">
                    <Truck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="font-mono-num">
                      Frete fixo: {formatBRL(getProductShippingFee(product))}
                    </span>
                  </span>
                </div>

                {isAvailable && (
                  <div className="flex items-center gap-2.5">
                    <span className="text-xs font-medium text-slate-500">Qtd.:</span>
                    <div className="inline-flex items-center border border-slate-200 rounded-lg bg-slate-50">
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        aria-label="Diminuir quantidade"
                        className="w-9 h-9 flex items-center justify-center text-slate-600 hover:text-[#0B1D3A] cursor-pointer"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="font-mono-num px-3 text-sm font-semibold text-[#0B1D3A]">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => q + 1)}
                        aria-label="Aumentar quantidade"
                        className="w-9 h-9 flex items-center justify-center text-slate-600 hover:text-[#0B1D3A] cursor-pointer"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Detail Tabs */}
              <div className="mt-5">
                <div
                  role="tablist"
                  aria-label="Informações do produto"
                  className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-lg mb-4"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={detailTab === 'detalhes'}
                    onClick={() => setDetailTab('detalhes')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      detailTab === 'detalhes'
                        ? 'bg-white text-[#0B1D3A] shadow-xs'
                        : 'text-slate-600 hover:text-[#0B1D3A]'
                    }`}
                  >
                    <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Detalhes</span>
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={detailTab === 'parcelamento'}
                    onClick={() => setDetailTab('parcelamento')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      detailTab === 'parcelamento'
                        ? 'bg-white text-[#0B1D3A] shadow-xs'
                        : 'text-slate-600 hover:text-[#0B1D3A]'
                    }`}
                  >
                    <CreditCard className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Parcelamento (12x)</span>
                  </button>

                  <button
                    type="button"
                    role="tab"
                    aria-selected={detailTab === 'regulatorio'}
                    onClick={() => setDetailTab('regulatorio')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer ${
                      detailTab === 'regulatorio'
                        ? 'bg-white text-[#0B1D3A] shadow-xs'
                        : 'text-slate-600 hover:text-[#0B1D3A]'
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Regulatório</span>
                  </button>
                </div>

                {detailTab === 'detalhes' && (
                  <div className="space-y-3 text-sm text-slate-600 leading-relaxed min-h-[150px]">
                    <p>{product.description}</p>
                    <div className="p-3.5 rounded-xl bg-[#F8FAFC] border border-slate-200/80 text-xs text-slate-600 leading-relaxed">
                      <strong className="block text-[#0B1D3A] mb-1">
                        Especificações &amp; Conservação
                      </strong>
                      {product.technicalDetails}
                    </div>
                  </div>
                )}

                {detailTab === 'parcelamento' && (
                  <div className="border border-slate-200 rounded-lg overflow-hidden max-h-48 overflow-y-auto">
                    <table className="w-full text-xs text-left">
                      <thead className="bg-slate-50 text-slate-500 border-b border-slate-200 sticky top-0">
                        <tr>
                          <th className="py-2 px-3 font-medium">Parcelas</th>
                          <th className="py-2 px-3 font-medium">Valor mensal</th>
                          <th className="py-2 px-3 font-medium text-right">Total</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {installments.map((opt) => (
                          <tr key={opt.installments} className="hover:bg-slate-50/70">
                            <td className="py-1.5 px-3 font-mono-num font-medium text-[#0B1D3A]">
                              {opt.installments}x {opt.hasInterest ? '(c/ juros)' : '(à vista)'}
                            </td>
                            <td className="py-1.5 px-3 font-mono-num text-slate-700">
                              {formatBRL(opt.monthlyAmount)}
                            </td>
                            <td className="py-1.5 px-3 font-mono-num text-slate-500 text-right">
                              {formatBRL(opt.totalAmount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}

                {detailTab === 'regulatorio' && (
                  <div className="p-4 rounded-xl bg-[#F8FAFC] border border-slate-200 space-y-2 text-xs text-slate-600 leading-relaxed min-h-[150px]">
                    <p className="font-semibold text-[#0B1D3A]">
                      Orientações Legais e Sanitárias — {getCategoryLabel(product.category)}
                    </p>
                    <p>{product.regulatoryNotice}</p>
                    <p>{product.technicalDetails}</p>
                  </div>
                )}
              </div>
            </div>

            {/* 3 Clear Action Tabs / Buttons */}
            <div className="mt-6 pt-5 border-t border-slate-200 space-y-3">
              {!product.allowDirectCart && isAvailable && (
                <p className="text-xs text-slate-500">
                  Item sujeito a conferência documental/sanitária após o pedido ou diretamente pelo WhatsApp.
                </p>
              )}

              {isAvailable ? (
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <button
                    type="button"
                    onClick={handleAdd}
                    className={`inline-flex items-center justify-center gap-2 px-4 py-3 text-xs sm:text-sm font-semibold rounded-lg border transition-colors cursor-pointer ${
                      addedFeedback
                        ? 'bg-[#059669] text-white border-[#059669]'
                        : 'bg-white text-[#0B1D3A] border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {addedFeedback ? (
                      <>
                        <Check className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Adicionado</span>
                      </>
                    ) : (
                      <>
                        <ShoppingBag className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>Adicionar ao carrinho</span>
                      </>
                    )}
                  </button>

                  <button
                    type="button"
                    onClick={() => onBuyNow(product, quantity)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 text-xs sm:text-sm font-semibold text-white bg-[#0B1D3A] hover:bg-[#132C54] rounded-lg transition-colors cursor-pointer"
                  >
                    <Zap className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Comprar agora</span>
                  </button>

                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 text-xs sm:text-sm font-semibold text-white bg-[#059669] hover:bg-[#047857] rounded-lg transition-colors"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Atendimento WhatsApp</span>
                  </a>
                </div>
              ) : (
                <div className="space-y-2.5">
                  <p className="text-xs text-slate-500">
                    Produto temporariamente indisponível no catálogo. Fale com nossa equipe pelo WhatsApp para consultar reposição.
                  </p>
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-3.5 text-sm font-semibold text-white bg-[#059669] hover:bg-[#047857] rounded-lg transition-colors"
                  >
                    <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Atendimento WhatsApp</span>
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
