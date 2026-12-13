import React from 'react';
import { ArrowRight, MessageCircle, ShieldCheck, ThermometerSnowflake, CreditCard, Microscope } from 'lucide-react';
import { Product } from '../types';
import { buildWhatsAppUrl } from '../utils/commerce';
import { FeaturedCarouselSection } from './FeaturedCarouselSection';

interface HeroProps {
  products: Product[];
  onInspectProduct: (product: Product) => void;
}

export const Hero: React.FC<HeroProps> = ({ products, onInspectProduct }) => {
  const whatsappUrl = buildWhatsAppUrl(
    'Olá, equipe paraguai ate voce! Gostaria de receber atendimento sobre os produtos do catálogo.'
  );

  const trustPillars = [
    {
      icon: ShieldCheck,
      title: 'Procedência Verificada',
      detail: 'Rastreabilidade de lotes e conformidade sanitária em toda a linha.',
    },
    {
      icon: ThermometerSnowflake,
      title: 'Conservação Rigorosa',
      detail: 'Controle térmico monitorado para produtos sensíveis e clínicos.',
    },
    {
      icon: CreditCard,
      title: 'Parcelamento Transparente',
      detail: 'Cartões de crédito em até 12x com juros exibidos antes da compra.',
    },
    {
      icon: Microscope,
      title: 'Suporte Especializado',
      detail: 'Atendimento direto para dúvidas técnicas e orientações regulatórias.',
    },
  ];

  return (
    <section id="topo" className="bg-white border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-14 lg:pt-14 lg:pb-18">
        <div className="max-w-3xl">
          <h1
            className="font-display font-bold text-[#0B1D3A] tracking-tight leading-[1.12] mb-5"
            style={{
              fontSize: 'clamp(2.25rem, 4.2vw, 3.65rem)',
              textWrap: 'balance',
            }}
          >
            Saúde, qualidade e confiança em um só lugar.
          </h1>

          <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
            Conheça nosso catálogo e encontre soluções para suas necessidades.
          </p>
        </div>

        <FeaturedCarouselSection
          products={products}
          onInspectProduct={onInspectProduct}
        />

        <div className="flex flex-wrap items-center gap-3.5">
          <a
            href="#catalogo"
            className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold text-white bg-[#0B1D3A] hover:bg-[#132C54] rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#0B1D3A]"
          >
            <span>Explorar Catálogo</span>
            <ArrowRight className="w-4 h-4" aria-hidden="true" />
          </a>

          <a
            href={whatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-6 py-3.5 text-sm font-semibold text-[#047857] bg-[#ECFDF5] hover:bg-[#D1FAE5] border border-[#059669]/20 rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#059669]"
          >
            <MessageCircle className="w-4 h-4" aria-hidden="true" />
            <span>Atendimento WhatsApp</span>
          </a>
        </div>

        {/* Full-Width 4-Column Pillar Strip */}
        <div className="mt-14 pt-10 border-t border-slate-200/80 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {trustPillars.map((pillar) => {
            const Icon = pillar.icon;
            return (
              <div key={pillar.title} className="flex items-start gap-3.5">
                <div className="w-10 h-10 rounded-lg bg-[#F8FAFC] border border-slate-200/80 flex items-center justify-center shrink-0 text-[#059669]">
                  <Icon className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-display text-sm font-semibold text-[#0B1D3A]">
                    {pillar.title}
                  </h2>
                  <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                    {pillar.detail}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
