import React, { useMemo, useState } from 'react';
import {
  MessageCircle,
  ShoppingBag,
  Info,
  SearchX,
  Check,
  ShieldAlert,
} from 'lucide-react';
import { CATEGORIES } from '../data/catalog';
import { CategoryId, Product } from '../types';
import {
  buildProductWhatsAppMessage,
  buildWhatsAppUrl,
  calculateInstallmentTable,
  formatBRL,
  getAvailabilityLabel,
  getCategoryLabel,
} from '../utils/commerce';
import { ProductMedia } from './ProductMedia';

interface ProductShowcaseProps {
  products: Product[];
  activeCategory: CategoryId | 'all';
  onCategoryChange: (category: CategoryId | 'all') => void;
  searchQuery: string;
  onClearSearch: () => void;
  onAddToCart: (product: Product) => void;
  onInspectProduct: (product: Product) => void;
}

type SortOption = 'featured' | 'price_asc' | 'price_desc';

export const ProductShowcase: React.FC<ProductShowcaseProps> = ({
  products,
  activeCategory,
  onCategoryChange,
  searchQuery,
  onClearSearch,
  onAddToCart,
  onInspectProduct,
}) => {
  const [sortBy, setSortBy] = useState<SortOption>('featured');
  const [justAddedId, setJustAddedId] = useState<string | null>(null);

  const selectedCategoryMeta = useMemo(
    () => CATEGORIES.find((c) => c.id === activeCategory),
    [activeCategory]
  );

  const filteredProducts = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    const list = products.filter((item) => {
      const matchesCategory = activeCategory === 'all' || item.category === activeCategory;
      if (!matchesCategory) return false;
      if (!query) return true;
      return (
        item.name.toLowerCase().includes(query) ||
        item.description.toLowerCase().includes(query) ||
        item.sku.toLowerCase().includes(query) ||
        getCategoryLabel(item.category).toLowerCase().includes(query)
      );
    });

    if (sortBy === 'price_asc') {
      return [...list].sort((a, b) => a.price - b.price);
    }
    if (sortBy === 'price_desc') {
      return [...list].sort((a, b) => b.price - a.price);
    }
    return [...list].sort((a, b) => Number(Boolean(b.featured)) - Number(Boolean(a.featured)));
  }, [products, activeCategory, searchQuery, sortBy]);

  const handleQuickAdd = (product: Product) => {
    onAddToCart(product);
    setJustAddedId(product.id);
    window.setTimeout(() => {
      setJustAddedId((curr) => (curr === product.id ? null : curr));
    }, 1500);
  };

  return (
    <section id="catalogo" className="bg-white py-16 lg:py-24 border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section Header + Controls */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div>
            <p className="text-xs font-medium tracking-wide text-[#059669] mb-2">
              Vitrine Oficial · Catálogo Atualizado
            </p>
            <h2
              className="font-display text-3xl sm:text-4xl font-bold text-[#0B1D3A] tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              Vitrine de Produtos e Orientações
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <label htmlFor="sort-catalog" className="sr-only">
              Ordenar catálogo
            </label>
            <select
              id="sort-catalog"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="px-3.5 py-2 text-sm font-medium text-[#0B1D3A] bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:border-[#059669] cursor-pointer"
            >
              <option value="featured">Destaques</option>
              <option value="price_asc">Menor valor</option>
              <option value="price_desc">Maior valor</option>
            </select>
          </div>
        </div>

        {/* Interactive Filter Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-4 mb-8 pb-6 border-b border-slate-200/80">
          <div
            role="tablist"
            aria-label="Filtrar catálogo por categoria"
            className="inline-flex flex-wrap items-center gap-1.5 p-1.5 bg-slate-100 rounded-xl"
          >
            <button
              type="button"
              role="tab"
              aria-selected={activeCategory === 'all'}
              onClick={() => onCategoryChange('all')}
              className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activeCategory === 'all'
                  ? 'bg-white text-[#0B1D3A] shadow-sm'
                  : 'text-slate-600 hover:text-[#0B1D3A]'
              }`}
            >
              Todos
            </button>
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={activeCategory === cat.id}
                onClick={() => onCategoryChange(cat.id)}
                className={`px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeCategory === cat.id
                    ? 'bg-white text-[#0B1D3A] shadow-sm'
                    : 'text-slate-600 hover:text-[#0B1D3A]'
                }`}
              >
                {cat.shortLabel}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3 text-sm text-slate-500">
            <span className="font-mono-num">
              {filteredProducts.length}{' '}
              {filteredProducts.length === 1 ? 'item encontrado' : 'itens encontrados'}
            </span>
            {searchQuery.trim() && (
              <>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={onClearSearch}
                  className="text-[#059669] hover:text-[#047857] font-medium underline underline-offset-4 cursor-pointer"
                >
                  Limpar busca (“{searchQuery}”)
                </button>
              </>
            )}
          </div>
        </div>

        {/* Regulatory Context Banner for Informative Categories */}
        {selectedCategoryMeta && selectedCategoryMeta.regulatoryMode !== 'commercial' && (
          <div className="mb-8 p-5 rounded-xl bg-[#F8FAFC] border border-slate-200 flex items-start gap-3.5">
            <ShieldAlert className="w-5 h-5 text-[#0B1D3A] shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <h3 className="font-display text-sm font-semibold text-[#0B1D3A]">
                Informação Regulatória — {selectedCategoryMeta.title}
              </h3>
              <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                {selectedCategoryMeta.description} Itens desta categoria não são adicionados diretamente ao carrinho automático; utilize{' '}
                <strong className="font-semibold text-[#0B1D3A]">Consultar disponibilidade</strong> ou{' '}
                <strong className="font-semibold text-[#0B1D3A]">Atendimento pelo WhatsApp</strong> para orientações documentais e sanitárias.
              </p>
            </div>
          </div>
        )}

        {/* Product Grid */}
        {filteredProducts.length === 0 ? (
          <div className="py-16 px-6 text-center bg-[#F8FAFC] rounded-xl border border-slate-200/80">
            <SearchX className="w-10 h-10 text-slate-400 mx-auto mb-3" aria-hidden="true" />
            <h3 className="font-display text-lg font-semibold text-[#0B1D3A]">
              Nenhum produto encontrado
            </h3>
            <p className="mt-1.5 text-sm text-slate-600 max-w-md mx-auto">
              Não encontramos itens correspondentes aos filtros atuais. Tente outro termo de pesquisa ou visualize todas as categorias.
            </p>
            <button
              type="button"
              onClick={() => {
                onCategoryChange('all');
                onClearSearch();
              }}
              className="mt-5 px-5 py-2.5 text-sm font-semibold text-white bg-[#0B1D3A] hover:bg-[#132C54] rounded-lg transition-colors cursor-pointer"
            >
              Ver todo o catálogo
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
            {filteredProducts.map((product) => {
              const installments = calculateInstallmentTable(product.price);
              const twelfth = installments[11];
              const whatsappHref = buildWhatsAppUrl(buildProductWhatsAppMessage(product));
              const isJustAdded = justAddedId === product.id;

              return (
                <article
                  key={product.id}
                  onClick={() => onInspectProduct(product)}
                  className="group flex flex-col bg-white rounded-xl border border-slate-200/80 shadow-sm hover:shadow-md hover:-translate-y-0.5 transition-all duration-200 overflow-hidden cursor-pointer"
                >
                  {/* 4:3 Product Media */}
                  <div className="aspect-[4/3] w-full bg-slate-100 overflow-hidden">
                    <ProductMedia
                      imageUrl={product.imageUrl}
                      alt={product.name}
                      visualVariant={product.visualVariant}
                      sku={product.sku}
                      className="transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </div>

                  {/* Card Content */}
                  <div className="p-6 flex flex-col flex-1">
                    {/* Unboxed Clean Metadata */}
                    <div className="flex items-center gap-2 text-xs text-slate-500 mb-2">
                      <span className="font-semibold tracking-wider text-[#047857]">
                        {getCategoryLabel(product.category)}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{getAvailabilityLabel(product.availability)}</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num">{product.sku}</span>
                    </div>

                    <h3 className="font-display text-lg font-semibold text-[#0B1D3A] leading-snug group-hover:text-[#059669] transition-colors">
                      {product.name}
                    </h3>

                    <p className="mt-2 text-sm text-slate-600 leading-relaxed line-clamp-2 flex-1">
                      {product.description}
                    </p>

                    <p className="mt-3 text-xs text-slate-500 leading-snug">
                      {product.regulatoryNotice}
                    </p>

                    {/* Pricing */}
                    <div className="mt-5 pt-4 border-t border-slate-100">
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-mono-num text-xl font-bold text-[#0B1D3A]">
                          {formatBRL(product.price)}
                        </span>
                        <span className="text-xs text-slate-500">
                          {product.allowDirectCart ? 'À vista ou parcelado' : 'Valor referencial'}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-slate-500 font-mono-num">
                        até 12x de {formatBRL(twelfth.monthlyAmount)} com juros
                      </p>
                    </div>

                    {/* Actions */}
                    <div className="mt-5 space-y-2.5">
                      {product.allowDirectCart && product.availability !== 'indisponivel' && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleQuickAdd(product);
                          }}
                          className={`w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg transition-colors cursor-pointer ${
                            isJustAdded
                              ? 'bg-[#059669] text-white'
                              : 'bg-[#0B1D3A] hover:bg-[#132C54] text-white'
                          }`}
                        >
                          {isJustAdded ? (
                            <>
                              <Check className="w-4 h-4" aria-hidden="true" />
                              <span>Adicionado ao carrinho</span>
                            </>
                          ) : (
                            <>
                              <ShoppingBag className="w-4 h-4" aria-hidden="true" />
                              <span>Adicionar ao carrinho</span>
                            </>
                          )}
                        </button>
                      )}

                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            onInspectProduct(product);
                          }}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs sm:text-sm font-semibold text-[#0B1D3A] bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                        >
                          <Info className="w-3.5 h-3.5 text-[#0B1D3A]" aria-hidden="true" />
                          <span>Consultar disponibilidade</span>
                        </button>

                        <a
                          href={whatsappHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="inline-flex items-center justify-center gap-1.5 px-3 py-2.5 text-xs sm:text-sm font-semibold text-[#047857] bg-[#ECFDF5] hover:bg-[#D1FAE5] border border-[#059669]/20 rounded-lg transition-colors whitespace-nowrap"
                        >
                          <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>WhatsApp</span>
                        </a>
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </section>
  );
};
