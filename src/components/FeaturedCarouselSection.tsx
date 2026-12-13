import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, ArrowUpRight } from 'lucide-react';
import { Product } from '../types';
import { formatBRL, getCategoryLabel } from '../utils/commerce';
import { ProductMedia } from './ProductMedia';

interface FeaturedCarouselSectionProps {
  products: Product[];
  onInspectProduct: (product: Product) => void;
}

function normalizeTrackOffset(value: number, halfWidth: number): number {
  if (halfWidth <= 0) return 0;
  let next = value % halfWidth;
  if (next >= 0) {
    next -= halfWidth;
  }
  return next;
}

export const FeaturedCarouselSection: React.FC<FeaturedCarouselSectionProps> = ({
  products,
  onInspectProduct,
}) => {
  const featuredProducts = useMemo(() => {
    const selected = products.filter((p) => Boolean(p.featured));
    return [...selected]
      .sort((a, b) => (a.featuredOrder ?? 999) - (b.featuredOrder ?? 999))
      .slice(0, 5);
  }, [products]);

  const halfTrack = useMemo(() => {
    if (featuredProducts.length === 0) return [];
    const repeatCount = Math.max(1, Math.ceil(6 / featuredProducts.length));
    return Array.from({ length: repeatCount }, () => featuredProducts).flat();
  }, [featuredProducts]);

  const trackRef = useRef<HTMLDivElement | null>(null);
  const firstHalfRef = useRef<HTMLDivElement | null>(null);
  const offsetRef = useRef(0);
  const halfWidthRef = useRef(0);
  const isHoveredRef = useRef(false);
  const isDraggingRef = useRef(false);
  const dragStartXRef = useRef(0);
  const dragMovedRef = useRef(0);
  const lastPointerXRef = useRef(0);
  const [isDragging, setIsDragging] = useState(false);

  const applyTransform = useCallback((offset: number) => {
    if (trackRef.current) {
      trackRef.current.style.transform = `translate3d(${offset}px, 0, 0)`;
    }
  }, []);

  useEffect(() => {
    if (featuredProducts.length === 0) return;

    const measure = () => {
      if (!firstHalfRef.current) return;
      const width = firstHalfRef.current.offsetWidth;
      if (width > 0) {
        halfWidthRef.current = width;
        if (offsetRef.current === 0 || offsetRef.current < -width) {
          offsetRef.current = -width / 2;
        }
        applyTransform(offsetRef.current);
      }
    };

    measure();
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined' && firstHalfRef.current) {
      observer = new ResizeObserver(measure);
      observer.observe(firstHalfRef.current);
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    let rafId = 0;
    let lastTime = performance.now();
    const speedPxPerSec = 38;

    const tick = (now: number) => {
      const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
      lastTime = now;

      if (
        !prefersReducedMotion &&
        !isHoveredRef.current &&
        !isDraggingRef.current &&
        halfWidthRef.current > 0
      ) {
        offsetRef.current = normalizeTrackOffset(
          offsetRef.current + speedPxPerSec * dt,
          halfWidthRef.current
        );
        applyTransform(offsetRef.current);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      if (observer) observer.disconnect();
    };
  }, [featuredProducts, halfTrack, applyTransform]);

  if (featuredProducts.length === 0) return null;

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    isDraggingRef.current = true;
    setIsDragging(true);
    dragStartXRef.current = e.clientX;
    lastPointerXRef.current = e.clientX;
    dragMovedRef.current = 0;
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    const deltaX = e.clientX - lastPointerXRef.current;
    lastPointerXRef.current = e.clientX;
    dragMovedRef.current = Math.max(
      dragMovedRef.current,
      Math.abs(e.clientX - dragStartXRef.current)
    );
    if (halfWidthRef.current > 0) {
      offsetRef.current = normalizeTrackOffset(
        offsetRef.current + deltaX,
        halfWidthRef.current
      );
      applyTransform(offsetRef.current);
    }
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    setIsDragging(false);
    try {
      e.currentTarget.releasePointerCapture(e.pointerId);
    } catch {
      // Ignore if pointer capture already released
    }
  };

  const nudgeTrack = (delta: number) => {
    if (halfWidthRef.current <= 0) return;
    offsetRef.current = normalizeTrackOffset(offsetRef.current + delta, halfWidthRef.current);
    applyTransform(offsetRef.current);
  };

  return (
    <div id="destaques" aria-label="Produtos em destaque" className="my-7">
      <div className="flex items-center justify-between gap-3 mb-3">
        <p className="text-xs font-medium text-[#047857]">
          Produtos em destaque · {featuredProducts.length}{' '}
          {featuredProducts.length === 1 ? 'selecionado' : 'selecionados'}
        </p>

        <div className="flex items-center gap-2.5">
          <span className="hidden sm:inline text-xs text-slate-400">
            Arraste ou clique para ver detalhes
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => nudgeTrack(-240)}
              aria-label="Mover destaques para a esquerda"
              className="w-9 h-9 rounded-lg border border-slate-200 bg-[#F8FAFC] hover:bg-slate-100 text-[#0B1D3A] flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]"
            >
              <ChevronLeft className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => nudgeTrack(240)}
              aria-label="Mover destaques para a direita"
              className="w-9 h-9 rounded-lg border border-slate-200 bg-[#F8FAFC] hover:bg-slate-100 text-[#0B1D3A] flex items-center justify-center transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#059669]"
            >
              <ChevronRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>

      {/* Interactive Rightward Animated Strip */}
      <div
        className={`relative w-full overflow-hidden touch-pan-y select-none ${
          isDragging ? 'cursor-grabbing' : 'cursor-grab'
        }`}
        onMouseEnter={() => {
          isHoveredRef.current = true;
        }}
        onMouseLeave={() => {
          isHoveredRef.current = false;
        }}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 left-0 w-8 sm:w-12 bg-gradient-to-r from-white to-transparent z-10"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-8 sm:w-12 bg-gradient-to-l from-white to-transparent z-10"
        />

        <div ref={trackRef} className="flex will-change-transform">
          {[0, 1].map((copyIndex) => (
            <div
              key={copyIndex}
              ref={copyIndex === 0 ? firstHalfRef : undefined}
              aria-hidden={copyIndex === 1 ? true : undefined}
              className="flex gap-4 pr-4 shrink-0"
            >
              {halfTrack.map((product, idx) => (
                <article
                  key={`${copyIndex}-${product.id}-${idx}`}
                  onClick={() => {
                    if (dragMovedRef.current > 6) return;
                    onInspectProduct(product);
                  }}
                  className="group w-[196px] sm:w-[220px] shrink-0 rounded-xl bg-[#F8FAFC] border border-slate-200/90 hover:border-[#059669]/60 overflow-hidden transition-colors duration-200 cursor-pointer flex flex-col"
                >
                  <div className="aspect-[4/3] w-full bg-white overflow-hidden">
                    <ProductMedia
                      imageUrl={product.imageUrl}
                      alt={product.name}
                      visualVariant={product.visualVariant}
                      sku={product.sku}
                      className="transition-transform duration-300 group-hover:scale-[1.03] pointer-events-none"
                    />
                  </div>

                  <div className="p-3 flex flex-col flex-1 justify-between gap-2">
                    <div>
                      <p className="text-[11px] font-medium text-[#047857] truncate">
                        {getCategoryLabel(product.category)}
                      </p>
                      <h3 className="mt-0.5 font-display text-xs sm:text-sm font-semibold text-[#0B1D3A] leading-snug truncate group-hover:text-[#059669] transition-colors">
                        {product.name}
                      </h3>
                    </div>

                    <div className="pt-2 border-t border-slate-200/70 flex items-center justify-between gap-2">
                      <span className="font-mono-num text-xs sm:text-sm font-bold text-[#0B1D3A]">
                        {formatBRL(product.price)}
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-slate-500 group-hover:text-[#059669] transition-colors">
                        <span>Ver</span>
                        <ArrowUpRight className="w-3 h-3" aria-hidden="true" />
                      </span>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
