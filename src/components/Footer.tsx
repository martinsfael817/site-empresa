import React from 'react';
import { MessageCircle, Mail, Clock, Lock } from 'lucide-react';
import { LegalDocumentKey } from '../types';
import { buildWhatsAppUrl, CONTACT_EMAIL, WHATSAPP_DISPLAY } from '../utils/commerce';

interface FooterProps {
  onOpenLegal: (key: LegalDocumentKey) => void;
  onOpenAdmin: () => void;
}

export const Footer: React.FC<FooterProps> = ({ onOpenLegal, onOpenAdmin }) => {
  const whatsappUrl = buildWhatsAppUrl(
    'Olá, equipe paraguai ate voce! Gostaria de informações sobre atendimento e catálogo.'
  );

  return (
    <footer className="bg-[#071326] text-slate-300 border-t border-slate-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10">
          {/* Sobre a empresa */}
          <div className="lg:col-span-4 space-y-4">
            <div className="flex items-center gap-3 text-white">
              <div className="w-12 h-12 rounded-lg overflow-hidden bg-white border border-white/15 shrink-0">
                <img
                  src="/assets/aistudio/WhatsApp_Image_2026-12-11_at_14.08.17_16d73ac3.jpeg"
                  alt="Logo paraguai ate voce"
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-center scale-[1.16]"
                />
              </div>
              <span className="font-display text-lg font-bold tracking-tight">
                paraguai ate voce
              </span>
            </div>

            <p className="text-sm text-slate-400 leading-relaxed">
              Referência em suplementação esportiva, bem-estar e informação técnica em saúde. Procedência verificada, condições de parcelamento transparentes e atendimento humano especializado.
            </p>

            <button
              type="button"
              onClick={() => onOpenLegal('about')}
              className="text-xs font-semibold text-[#34D399] hover:text-white transition-colors cursor-pointer"
            >
              Sobre a empresa
            </button>
          </div>

          {/* Contato */}
          <div className="lg:col-span-4 space-y-3">
            <h2 className="font-display text-sm font-semibold text-white">Contato</h2>
            <ul className="space-y-2.5 text-sm text-slate-400">
              <li className="flex items-center gap-2.5">
                <MessageCircle className="w-4 h-4 text-[#34D399] shrink-0" aria-hidden="true" />
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="hover:text-white transition-colors"
                >
                  Atendimento pelo WhatsApp ({WHATSAPP_DISPLAY})
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="w-4 h-4 text-[#34D399] shrink-0" aria-hidden="true" />
                <a
                  href={`mailto:${CONTACT_EMAIL}`}
                  className="hover:text-white transition-colors"
                >
                  {CONTACT_EMAIL}
                </a>
              </li>
              <li className="flex items-center gap-2.5">
                <Clock className="w-4 h-4 text-[#34D399] shrink-0" aria-hidden="true" />
                <span>Seg. a Sex., 08h30 às 18h30 · Sáb., 09h às 13h</span>
              </li>
            </ul>
            <button
              type="button"
              onClick={() => onOpenLegal('contact')}
              className="text-xs font-medium text-slate-300 hover:text-white underline underline-offset-4 cursor-pointer"
            >
              Ver todos os canais de contato
            </button>
          </div>

          {/* Políticas e Regulamentação */}
          <div className="lg:col-span-4 space-y-3">
            <h2 className="font-display text-sm font-semibold text-white">
              Políticas e Conformidade Sanitária
            </h2>
            <ul className="grid grid-cols-1 gap-2 text-sm text-slate-400">
              <li>
                <button
                  type="button"
                  onClick={() => onOpenLegal('privacy')}
                  className="hover:text-white transition-colors cursor-pointer text-left"
                >
                  Política de privacidade
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenLegal('terms')}
                  className="hover:text-white transition-colors cursor-pointer text-left"
                >
                  Termos de uso
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenLegal('returns')}
                  className="hover:text-white transition-colors cursor-pointer text-left"
                >
                  Política de troca e devolução
                </button>
              </li>
              <li>
                <button
                  type="button"
                  onClick={() => onOpenLegal('regulatory')}
                  className="hover:text-white transition-colors cursor-pointer text-left"
                >
                  Informações regulatórias e sanitárias aplicáveis
                </button>
              </li>
            </ul>
          </div>
        </div>

        {/* Regulatory Notice Bar */}
        <div className="mt-12 pt-8 border-t border-white/10 space-y-3">
          <p className="text-xs text-slate-400 leading-relaxed">
            <strong className="text-slate-200 font-semibold">Aviso Regulatório e Sanitário:</strong>{' '}
            As seções dedicadas a Tirzepatidas, Hormônios e Toxina Botulínica têm caráter informativo e seguem integralmente as normas sanitárias vigentes, incluindo exigência de prescrição médica, retenção de receituário quando aplicável e fornecimento restrito a profissionais habilitados para produtos de uso clínico. A venda direta via carrinho destina-se exclusivamente a suplementos legalmente comercializáveis.
          </p>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-slate-500">
            <span>© {new Date().getFullYear()} paraguai ate voce. Todos os direitos reservados.</span>
            <div className="flex items-center gap-4">
              <span>Parcelamento no cartão em até 12x com juros apresentados previamente.</span>
              <button
                type="button"
                onClick={onOpenAdmin}
                className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-300 transition-colors cursor-pointer"
              >
                <Lock className="w-3 h-3" aria-hidden="true" />
                <span>Acesso restrito</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
};
