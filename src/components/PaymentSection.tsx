import React from 'react';
import { CreditCard, CheckCircle2, Landmark } from 'lucide-react';

export const PaymentSection: React.FC = () => {
  const paymentHighlights = [
    {
      title: 'Aceitamos cartões de crédito',
      description:
        'Principais bandeiras aceitas em ambiente preparado para integração segura com meios de pagamento.',
    },
    {
      title: 'Parcelamento em até 12 vezes, com juros',
      description:
        'À vista em 1x sem acréscimos ou parcelado de 2x a 12x com taxa informada de 1,99% ao mês.',
    },
    {
      title: 'Condições apresentadas antes da compra',
      description:
        'Os valores de cada parcela e o total final são exibidos de forma transparente antes da confirmação.',
    },
    {
      title: 'Outras formas de pagamento conforme disponibilidade',
      description:
        'PIX imediato e transferência bancária mediante confirmação junto ao atendimento.',
    },
  ];

  return (
    <section
      id="pagamento"
      className="bg-[#0B1D3A] text-white py-16 lg:py-20 border-b border-slate-800"
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 mb-10">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-wide text-[#34D399] mb-2">
              Pagamento &amp; Transparência Financeira
            </p>
            <h2
              className="font-display text-3xl sm:text-4xl font-bold text-white tracking-tight"
              style={{ textWrap: 'balance' }}
            >
              Condições claras antes de concluir sua escolha
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-300 shrink-0">
            <span className="inline-flex items-center gap-2">
              <CreditCard className="w-4 h-4 text-[#34D399]" aria-hidden="true" />
              Visa · Mastercard · Elo · Amex
            </span>
            <span className="inline-flex items-center gap-2">
              <Landmark className="w-4 h-4 text-[#34D399]" aria-hidden="true" />
              PIX · Transferência Bancária
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {paymentHighlights.map((item) => (
            <div
              key={item.title}
              className="p-6 rounded-xl bg-white/[0.04] border border-white/10 flex flex-col gap-3"
            >
              <CheckCircle2 className="w-5 h-5 text-[#34D399] shrink-0" aria-hidden="true" />
              <h3 className="font-display text-sm font-semibold text-white">
                {item.title}
              </h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
