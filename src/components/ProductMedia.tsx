import React, { useState } from 'react';
import { VisualVariant } from '../types';

interface ProductMediaProps {
  imageUrl?: string;
  alt: string;
  visualVariant: VisualVariant;
  sku: string;
  className?: string;
}

const ClinicalVisualSvg: React.FC<{ variant: VisualVariant; sku: string }> = ({ variant, sku }) => {
  const isNavyAccent =
    variant === 'tirzepatida_pen' || variant === 'tirzepatida_vial' || variant === 'botox_50' || variant === 'botox_100';

  return (
    <div className="relative w-full h-full flex items-center justify-center bg-gradient-to-br from-[#F8FAFC] via-[#F1F5F9] to-[#E2E8F0]/70 overflow-hidden select-none">
      {/* Subtle architectural grid lines */}
      <div
        className="absolute inset-0 opacity-[0.35]"
        style={{
          backgroundImage:
            'radial-gradient(circle at 1px 1px, rgba(11, 29, 58, 0.08) 1px, transparent 0)',
          backgroundSize: '20px 20px',
        }}
      />

      {/* Minimalist studio product geometry */}
      <div className="relative z-10 flex flex-col items-center justify-center">
        {variant === 'creatine' && (
          <svg viewBox="0 0 180 140" className="w-44 h-36 drop-shadow-sm" aria-hidden="true">
            <rect x="48" y="34" width="84" height="84" rx="8" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
            <rect x="54" y="20" width="72" height="14" rx="4" fill="#0B1D3A" />
            <rect x="48" y="56" width="84" height="36" fill="#0B1D3A" />
            <rect x="48" y="92" width="84" height="5" fill="#059669" />
            <text x="90" y="73" textAnchor="middle" fill="#FFFFFF" fontSize="9" fontWeight="600" letterSpacing="1.4">
              CREATINA
            </text>
            <text x="90" y="84" textAnchor="middle" fill="#A7F3D0" fontSize="6.5" letterSpacing="0.8">
              GRAU FARMACÊUTICO
            </text>
          </svg>
        )}

        {(variant === 'tirzepatida_pen' || variant === 'tirzepatida_vial') && (
          <svg viewBox="0 0 180 140" className="w-44 h-36 drop-shadow-sm" aria-hidden="true">
            <rect x="26" y="58" width="128" height="24" rx="12" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
            <rect x="26" y="58" width="44" height="24" rx="12" fill="#0B1D3A" />
            <rect x="116" y="61" width="26" height="18" rx="4" fill="#ECFDF5" stroke="#059669" strokeWidth="1" />
            <line x1="78" y1="64" x2="78" y2="76" stroke="#94A3B8" strokeWidth="1.2" />
            <line x1="86" y1="66" x2="86" y2="74" stroke="#94A3B8" strokeWidth="1" />
            <line x1="94" y1="64" x2="94" y2="76" stroke="#94A3B8" strokeWidth="1.2" />
            <line x1="102" y1="66" x2="102" y2="74" stroke="#94A3B8" strokeWidth="1" />
            <text x="129" y="72.5" textAnchor="middle" fill="#047857" fontSize="6.5" fontWeight="700">
              5.0mg
            </text>
          </svg>
        )}

        {(variant === 'hormone_ampoule' || variant === 'hormone_vial') && (
          <svg viewBox="0 0 180 140" className="w-44 h-36 drop-shadow-sm" aria-hidden="true">
            <rect x="44" y="42" width="38" height="72" rx="6" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
            <rect x="52" y="28" width="22" height="14" rx="3" fill="#059669" />
            <rect x="44" y="62" width="38" height="32" fill="#0B1D3A" />
            <rect x="98" y="42" width="38" height="72" rx="6" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
            <rect x="106" y="28" width="22" height="14" rx="3" fill="#0B1D3A" />
            <rect x="98" y="62" width="38" height="32" fill="#ECFDF5" />
            <text x="63" y="80" textAnchor="middle" fill="#FFFFFF" fontSize="7" fontWeight="600">
              12 UI
            </text>
            <text x="117" y="80" textAnchor="middle" fill="#0B1D3A" fontSize="7" fontWeight="600">
              ESTÉRIL
            </text>
          </svg>
        )}

        {(variant === 'botox_50' || variant === 'botox_100') && (
          <svg viewBox="0 0 180 140" className="w-44 h-36 drop-shadow-sm" aria-hidden="true">
            <rect x="44" y="96" width="92" height="14" rx="3" fill="#E2E8F0" />
            <rect x="64" y="42" width="52" height="54" rx="6" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
            <rect x="72" y="26" width="36" height="16" rx="3" fill="#0B1D3A" />
            <rect x="64" y="56" width="52" height="24" fill="#F8FAFC" stroke="#E2E8F0" strokeWidth="1" />
            <rect x="64" y="77" width="52" height="3" fill="#059669" />
            <text x="90" y="69" textAnchor="middle" fill="#0B1D3A" fontSize="8" fontWeight="700" letterSpacing="0.8">
              TOXINA 50U
            </text>
          </svg>
        )}

        {(variant === 'whey' || variant === 'omega') && (
          <svg viewBox="0 0 180 140" className="w-44 h-36 drop-shadow-sm" aria-hidden="true">
            <rect x="52" y="36" width="76" height="80" rx="10" fill="#FFFFFF" stroke="#CBD5E1" strokeWidth="1.5" />
            <rect x="60" y="22" width="60" height="14" rx="4" fill={isNavyAccent ? '#0B1D3A' : '#059669'} />
            <rect x="52" y="60" width="76" height="28" fill="#0B1D3A" />
            <text x="90" y="77" textAnchor="middle" fill="#FFFFFF" fontSize="8" fontWeight="600">
              NUTRIÇÃO
            </text>
          </svg>
        )}

        <span className="mt-2 font-mono-num text-[11px] tracking-wider text-slate-500">
          REF · {sku}
        </span>
      </div>
    </div>
  );
};

function isSafeMediaSrc(raw?: string): boolean {
  if (!raw) return false;
  const trimmed = raw.trim();
  if (trimmed.startsWith('/')) return true;
  if (/^data:image\/(jpeg|jpg|png|webp);base64,/i.test(trimmed)) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const ProductMedia: React.FC<ProductMediaProps> = ({
  imageUrl,
  alt,
  visualVariant,
  sku,
  className = '',
}) => {
  const [imageError, setImageError] = useState(false);

  if (!imageUrl || !isSafeMediaSrc(imageUrl) || imageError) {
    return (
      <div className={`w-full h-full ${className}`}>
        <ClinicalVisualSvg variant={visualVariant} sku={sku} />
      </div>
    );
  }

  return (
    <img
      src={imageUrl}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setImageError(true)}
      className={`w-full h-full object-cover ${className}`}
      loading="lazy"
    />
  );
};
