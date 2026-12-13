import React from 'react';
import { Dumbbell, Activity, ShieldCheck, Sparkles, ArrowRight } from 'lucide-react';
import { CATEGORIES } from '../data/catalog';
import { CategoryId } from '../types';

interface CategoriesSectionProps {
  activeCategory: CategoryId | 'all';
  onSelectCategory: (category: CategoryId) => void;
}

const ICON_MAP = {
  Dumbbell,
  Activity,
  ShieldCheck,
  Sparkles,
};

export const CategoriesSection: React.FC<CategoriesSectionProps> = ({
  activeCategory,
  onSelectCategory,
}) => {
  const handleChoose = (id: CategoryId) => {
    onSelectCategory(id);
    const catalogEl = document.getElementById('catalogo');
    if (catalogEl) {
      catalogEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <section id="categorias" className="bg-[#F8FAFC] py-16 lg:py-24 border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mb-12">
          <p className="text-xs font-medium tracking-wide text-[#059669] mb-2">
            Áreas de Atuação · Catálogo Estruturado
          </p>
          <h2
            className="font-display text-3xl sm:text-4xl font-bold text-[#0B1D3A] tracking-tight"
            style={{ textWrap: 'balance' }}
          >
            Categorias Principais
          </h2>
          <p className="mt-3 text-base text-slate-600 leading-relaxed">
            Navegue pelas quatro frentes da paraguai ate voce, organizadas com transparência regulatória entre itens de suplementação esportiva e categorias informativas sujeitas a normas sanitárias.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
          {CATEGORIES.map((category) => {
            const Icon = ICON_MAP[category.iconName];
            const isSelected = activeCategory === category.id;

            return (
              <article
                key={category.id}
                className={`group flex flex-col bg-white rounded-xl overflow-hidden transition-all duration-200 ${
                  isSelected
                    ? 'ring-2 ring-[#059669] shadow-md'
                    : 'border border-slate-200/80 shadow-sm hover:-translate-y-0.5 hover:shadow-md'
                }`}
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-slate-100">
                  <img
                    src={category.imageUrl}
                    alt={`${category.title} — ${category.subtitle}`}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    loading="lazy"
                  />
                </div>

                <div className="p-6 flex flex-col flex-1">
                  <div className="flex items-center justify-between gap-2 mb-3">
                    <div className="w-9 h-9 rounded-lg bg-[#F8FAFC] border border-slate-200/80 flex items-center justify-center text-[#0B1D3A]">
                      <Icon className="w-4 h-4 text-[#059669]" aria-hidden="true" />
                    </div>
                    <span className="text-xs font-medium text-slate-500">
                      {category.regulatoryMode === 'commercial'
                        ? 'Venda direta'
                        : 'Informativo · Regulado'}
                    </span>
                  </div>

                  <h3 className="font-display text-lg font-bold text-[#0B1D3A] tracking-tight">
                    {category.title}
                  </h3>

                  <p className="mt-1 text-xs font-medium text-[#047857]">
                    {category.subtitle}
                  </p>

                  <p className="mt-3 text-sm text-slate-600 leading-relaxed flex-1">
                    {category.description}
                  </p>

                  <div className="mt-5 pt-4 border-t border-slate-100">
                    <p className="text-xs text-slate-500 mb-3 leading-snug">
                      {category.regulatorySummary}
                    </p>
                    <button
                      type="button"
                      onClick={() => handleChoose(category.id)}
                      className="w-full inline-flex items-center justify-between px-4 py-2.5 text-sm font-semibold text-[#0B1D3A] bg-slate-50 hover:bg-[#0B1D3A] hover:text-white rounded-lg transition-colors cursor-pointer"
                    >
                      <span>Acessar catálogo</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
};
