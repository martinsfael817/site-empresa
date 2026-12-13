import React, { useState } from 'react';
import { Search, ShoppingBag, MessageCircle, Menu, X } from 'lucide-react';
import { buildWhatsAppUrl } from '../utils/commerce';

interface HeaderProps {
  searchQuery: string;
  onSearchChange: (value: string) => void;
  onSearchSubmit: () => void;
  cartCount: number;
  onOpenCart: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  cartCount,
  onOpenCart,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const whatsappGeneralUrl = buildWhatsAppUrl(
    'Olá, equipe paraguai ate voce! Gostaria de falar com um especialista sobre o catálogo.'
  );

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSearchSubmit();
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200/80">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4 lg:gap-8">
        {/* Zone 1: Brand Wordmark */}
        <a
          href="#topo"
          className="flex items-center gap-3 text-[#0B1D3A] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669] rounded-md py-1"
        >
          <div className="w-12 h-12 rounded-lg overflow-hidden bg-white border border-slate-200/80 shadow-xs shrink-0">
            <img
              src="/assets/aistudio/WhatsApp_Image_2026-12-11_at_14.08.17_16d73ac3.jpeg"
              alt="Logo paraguai ate voce"
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-center scale-[1.16]"
            />
          </div>
          <span className="font-display text-lg font-bold tracking-tight text-[#0B1D3A] hidden sm:inline">
            paraguai ate voce
          </span>
        </a>

        {/* Zone 2: Primary Navigation */}
        <nav
          aria-label="Navegação principal"
          className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-600"
        >
          <a
            href="#categorias"
            className="hover:text-[#0B1D3A] transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:border-[#059669]"
          >
            Categorias
          </a>
          <a
            href="#catalogo"
            className="hover:text-[#0B1D3A] transition-colors whitespace-nowrap shrink-0 py-1 border-b-2 border-transparent hover:border-[#059669]"
          >
            Catálogo
          </a>
        </nav>

        {/* Zone 3: Search, Cart, WhatsApp */}
        <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
          <form onSubmit={handleFormSubmit} className="hidden md:flex items-center relative">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Pesquisar produtos..."
              aria-label="Pesquisar produtos no catálogo"
              className="w-48 xl:w-60 pl-9 pr-3 py-2 text-sm bg-slate-50 border border-slate-200 rounded-lg text-[#0B1D3A] placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#059669] focus:ring-2 focus:ring-[#059669]/15 transition-all"
            />
          </form>

          <button
            type="button"
            onClick={onOpenCart}
            aria-label={`Abrir carrinho de compras (${cartCount} itens)`}
            className="relative inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 bg-white text-[#0B1D3A] hover:border-slate-300 hover:bg-slate-50 transition-colors cursor-pointer shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]"
          >
            <ShoppingBag className="w-[18px] h-[18px]" aria-hidden="true" />
            {cartCount > 0 && (
              <span className="font-mono-num absolute -top-1.5 -right-1.5 min-w-5 h-5 px-1 rounded-full bg-[#059669] text-white text-[11px] font-semibold flex items-center justify-center">
                {cartCount}
              </span>
            )}
          </button>

          <a
            href={whatsappGeneralUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden sm:inline-flex items-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#059669] hover:bg-[#047857] rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[#059669]"
          >
            <MessageCircle className="w-4 h-4" aria-hidden="true" />
            <span>WhatsApp</span>
          </a>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            aria-label={mobileMenuOpen ? 'Fechar menu' : 'Abrir menu'}
            aria-expanded={mobileMenuOpen}
            className="lg:hidden inline-flex items-center justify-center w-10 h-10 rounded-lg border border-slate-200 text-[#0B1D3A] hover:bg-slate-50 cursor-pointer shrink-0"
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-4 py-4 space-y-4">
          <form onSubmit={handleFormSubmit} className="relative">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              placeholder="Pesquisar produtos..."
              aria-label="Pesquisar produtos"
              className="w-full pl-9 pr-3 py-2.5 text-sm bg-slate-50 border border-slate-200 rounded-lg text-[#0B1D3A] focus:outline-none focus:border-[#059669]"
            />
          </form>

          <nav className="flex flex-col space-y-1 text-sm font-medium text-slate-700">
            <a
              href="#categorias"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2.5 rounded-lg hover:bg-slate-50"
            >
              Categorias
            </a>
            <a
              href="#catalogo"
              onClick={() => setMobileMenuOpen(false)}
              className="px-3 py-2.5 rounded-lg hover:bg-slate-50"
            >
              Catálogo
            </a>
          </nav>

          <a
            href={whatsappGeneralUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-medium text-white bg-[#059669] hover:bg-[#047857] rounded-lg transition-colors"
          >
            <MessageCircle className="w-4 h-4" aria-hidden="true" />
            <span>Atendimento pelo WhatsApp</span>
          </a>
        </div>
      )}
    </header>
  );
};
