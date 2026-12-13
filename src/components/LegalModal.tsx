import React from 'react';
import { X } from 'lucide-react';
import { LegalDocumentKey } from '../types';
import { CONTACT_EMAIL, WHATSAPP_DISPLAY } from '../utils/commerce';

interface LegalModalProps {
  docKey: LegalDocumentKey | null;
  onClose: () => void;
}

const LEGAL_CONTENT: Record<
  LegalDocumentKey,
  { title: string; subtitle: string; paragraphs: string[] }
> = {
  about: {
    title: 'Sobre a paraguai ate voce',
    subtitle: 'Compromisso com ciência, qualidade e rastreabilidade',
    paragraphs: [
      'A paraguai ate voce atua no segmento de saúde, suplementação esportiva e bem-estar com foco em transparência, procedência verificada e atendimento técnico qualificado.',
      'Nossa operação diferencia com rigor os suplementos alimentares de comercialização livre das categorias informativas sujeitas a controle sanitário, prescrição médica ou uso profissional exclusivo.',
    ],
  },
  contact: {
    title: 'Canais de Atendimento',
    subtitle: 'Suporte ao cliente e orientação técnica',
    paragraphs: [
      `E-mail institucional: ${CONTACT_EMAIL}`,
      `Atendimento pelo WhatsApp (${WHATSAPP_DISPLAY}): Segunda a Sexta-feira, das 08h30 às 18h30, e Sábados das 09h00 às 13h00.`,
      'Para consultas sobre disponibilidade de lotes, orientações regulatórias ou acompanhamento de pedidos, utilize o botão de atendimento pelo WhatsApp em qualquer página.',
    ],
  },
  privacy: {
    title: 'Política de Privacidade',
    subtitle: 'Tratamento de dados em conformidade com a LGPD',
    paragraphs: [
      'Respeitamos a privacidade dos usuários em conformidade com a Lei Geral de Proteção de Dados (Lei nº 13.709/2018). Os dados fornecidos para atendimento ou registro de pedido são utilizados exclusivamente para processamento de solicitações, validação cadastral e comunicação direta.',
      'Não comercializamos nem compartilhamos dados pessoais com terceiros alheios à execução do pagamento ou logística contratada.',
    ],
  },
  terms: {
    title: 'Termos de Uso',
    subtitle: 'Condições gerais de navegação e consulta',
    paragraphs: [
      'O conteúdo apresentado nas categorias Tirzepatidas, Hormônios e Botox possui caráter estritamente informativo e técnico, não substituindo avaliação médica presencial ou prescrição de profissional habilitado.',
      'Os valores parcelados no cartão de crédito (em até 12x com juros) são apresentados de forma transparente antes da confirmação de qualquer aquisição.',
    ],
  },
  returns: {
    title: 'Política de Troca e Devolução',
    subtitle: 'Critérios sanitários para integridade dos produtos',
    paragraphs: [
      'Em observância às normas de segurança sanitária, produtos de suplementação podem ser devolvidos ou trocados em até 7 dias corridos após o recebimento, desde que permaneçam com lacre original intacto, sem sinais de violação ou uso.',
      'Itens termolábeis ou sujeitos a cadeia fria não são passíveis de devolução por desistência após o rompimento do lacre térmico, exceto em caso de divergência comprovada no recebimento. Os custos e prazos logísticos são informados caso a caso pelo atendimento.',
    ],
  },
  regulatory: {
    title: 'Informações Regulatórias e Sanitárias',
    subtitle: 'Conformidade legal e responsabilidade técnica',
    paragraphs: [
      'Suplementos da categoria Academia são comercializados de acordo com as resoluções vigentes para suplementos alimentares.',
      'Produtos relacionados a Tirzepatidas e Hormônios seguem rigorosamente a legislação sanitária aplicável, exigindo prescrição médica válida e retenção documental quando previsto em norma.',
      'Produtos da linha Toxina Botulínica destinam-se exclusivamente a profissionais da saúde legalmente habilitados e inscritos em seus respectivos conselhos de classe.',
    ],
  },
};

export const LegalModal: React.FC<LegalModalProps> = ({ docKey, onClose }) => {
  if (!docKey) return null;
  const doc = LEGAL_CONTENT[docKey];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#071326]/60 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="legal-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl bg-white rounded-2xl shadow-2xl border border-slate-200 p-6 sm:p-8 relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar documento"
          className="absolute top-4 right-4 w-10 h-10 rounded-lg border border-slate-200 flex items-center justify-center text-slate-600 hover:bg-slate-50 cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        <p className="text-xs font-medium text-[#059669] mb-1">Documentação Institucional</p>
        <h2 id="legal-modal-title" className="font-display text-2xl font-bold text-[#0B1D3A] pr-10">
          {doc.title}
        </h2>
        <p className="text-sm text-slate-500 mt-1">{doc.subtitle}</p>

        <div className="mt-6 space-y-4 text-sm text-slate-600 leading-relaxed">
          {doc.paragraphs.map((text, idx) => (
            <p key={idx}>{text}</p>
          ))}
        </div>

        <div className="mt-8 pt-4 border-t border-slate-100 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 text-sm font-semibold text-white bg-[#0B1D3A] hover:bg-[#132C54] rounded-lg cursor-pointer"
          >
            Entendido
          </button>
        </div>
      </div>
    </div>
  );
};
