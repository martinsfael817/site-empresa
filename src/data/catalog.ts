import { CategoryMeta, Product } from '../types';

export const HERO_IMAGE_URL = '/src/assets/images/hero_health_science_1797125080728.jpg';

export const CATEGORIES: CategoryMeta[] = [
  {
    id: 'academia',
    title: 'ACADEMIA',
    shortLabel: 'Academia',
    subtitle: 'Suplementação e desempenho esportivo',
    description:
      'Suplementos nutricionais, proteínas isoladas, aminoácidos e fórmulas para recuperação muscular com procedência verificada e rotulagem transparente.',
    regulatorySummary: 'Comercialização direta · Suplementos alimentares regulares',
    regulatoryMode: 'commercial',
    imageUrl: '/src/assets/images/cat_academia_1797125080311.jpg',
    iconName: 'Dumbbell',
  },
  {
    id: 'tirzepatidas',
    title: 'TIRZEPATIDAS',
    shortLabel: 'Tirzepatidas',
    subtitle: 'Categoria informativa · Regulamentação e procedência',
    description:
      'Conteúdo informativo sobre produtos relacionados à tirzepatida, cadeia fria de conservação, rastreabilidade de lote e obrigatoriedade de prescrição médica quando aplicável.',
    regulatorySummary: 'Informativo · Sujeito a prescrição médica e normas sanitárias',
    regulatoryMode: 'prescription_info',
    imageUrl: '/src/assets/images/cat_tirzepatidas_1797125081499.jpg',
    iconName: 'Activity',
  },
  {
    id: 'hormonios',
    title: 'HORMÔNIOS',
    shortLabel: 'Hormônios',
    subtitle: 'Conformidade legal e orientação sanitária',
    description:
      'Informações técnicas sobre apresentações hormonais, respeitando integralmente a legislação sanitária vigente, retenção de receituário e acompanhamento clínico.',
    regulatorySummary: 'Informativo · Dispensação condicionada às exigências legais',
    regulatoryMode: 'sanitary_info',
    imageUrl: '/src/assets/images/cat_hormonios_1797125080197.jpg',
    iconName: 'ShieldCheck',
  },
  {
    id: 'botox',
    title: 'BOTOX',
    shortLabel: 'Botox',
    subtitle: 'Toxina botulínica · Uso profissional',
    description:
      'Informações sobre apresentações de toxina botulínica, critérios de armazenamento refrigerado e fornecimento exclusivo para profissionais legalmente habilitados.',
    regulatorySummary: 'Informativo · Uso exclusivo profissional habilitado',
    regulatoryMode: 'professional_info',
    imageUrl: '/src/assets/images/cat_botox_1797125080731.jpg',
    iconName: 'Sparkles',
  },
];

export const INITIAL_PRODUCTS: Product[] = [
  {
    id: 'acad-whey-iso-900',
    name: 'Isolate Pro Whey 900g',
    category: 'academia',
    description:
      'Proteína isolada do soro do leite com 27g de proteína por dose, baixo teor de sódio e rápida absorção pós-treino.',
    technicalDetails:
      'Lote rastreável com laudo laboratorial de pureza proteica. Zero adição de açúcares refinados. Embalagem lacrada de 900g.',
    price: 289.9,
    sku: 'PAV-ACA-001',
    availability: 'disponivel',
    allowDirectCart: true,
    shippingFee: 50,
    regulatoryNotice: 'Suplemento alimentar dispensado de registro sanitário conforme RDC vigente.',
    imageUrl: '/src/assets/images/cat_academia_1797125080311.jpg',
    visualVariant: 'whey',
    featured: true,
    updatedAt: '2026-12-10',
  },
  {
    id: 'acad-omega-ultra',
    name: 'Omega+ Ultra Pure EPA/DHA 60 Cáps.',
    category: 'academia',
    description:
      'Óleo de peixe purificado por destilação molecular (EPA 400mg / DHA 300mg) para suporte cardiovascular, articular e cognitivo.',
    technicalDetails:
      'Frasco em vidro fosco com proteção UV. Livre de metais pesados, com vitamina E antioxidante para estabilidade lipídica.',
    price: 149.9,
    sku: 'PAV-ACA-002',
    availability: 'disponivel',
    allowDirectCart: true,
    shippingFee: 50,
    regulatoryNotice: 'Suplemento alimentar de uso adulto. Comercialização permitida sem prescrição.',
    imageUrl: '/src/assets/images/product_supplement_omega_1797125080853.jpg',
    visualVariant: 'omega',
    featured: true,
    updatedAt: '2026-12-10',
  },
  {
    id: 'acad-creatina-300',
    name: 'Creatina Monohidratada Pura 300g',
    category: 'academia',
    description:
      'Creatina micronizada de grau farmacêutico (200 mesh) para ganho de força, explosão muscular e recuperação entre séries.',
    technicalDetails:
      '100% pura sem aditivos ou aromatizantes. Solubilidade instantânea com dosador calibrado de 3g incluso.',
    price: 119.9,
    sku: 'PAV-ACA-003',
    availability: 'disponivel',
    allowDirectCart: true,
    shippingFee: 50,
    regulatoryNotice: 'Suplemento nutricional regularizado para venda direta ao consumidor.',
    visualVariant: 'creatine',
    featured: false,
    updatedAt: '2026-12-10',
  },
  {
    id: 'tirz-vial-25',
    name: 'Tirzepatida 2,5 mg / 0,5 mL — Informativo Clínico',
    category: 'tirzepatidas',
    description:
      'Informações sobre apresentação inicial de agonista duplo GIP/GLP-1, com procedência certificada e protocolo de conservação refrigerada.',
    technicalDetails:
      'Armazenamento rigoroso entre 2°C e 8°C. Produto sujeito à avaliação clínica individualizada, validação de receituário médico e conferência sanitária.',
    price: 1890.0,
    sku: 'PAV-TIR-101',
    availability: 'sob_consulta',
    allowDirectCart: false,
    shippingFee: 50,
    regulatoryNotice:
      'Categoria informativa: produto sujeito a regulamentação sanitária e apresentação de prescrição médica válida quando aplicável.',
    imageUrl: '/src/assets/images/cat_tirzepatidas_1797125081499.jpg',
    visualVariant: 'tirzepatida_vial',
    featured: true,
    updatedAt: '2026-12-11',
  },
  {
    id: 'tirz-pen-50',
    name: 'Tirzepatida 5,0 mg / 0,5 mL — Caneta Aplicadora',
    category: 'tirzepatidas',
    description:
      'Detalhamento técnico sobre apresentação em caneta dosadora de 5,0 mg, rastreabilidade de origem e exigências documentais.',
    technicalDetails:
      'Transporte monitorado por registrador térmico. Atendimento dedicado para verificação de elegibilidade documental e disponibilidade em estoque regulado.',
    price: 2340.0,
    sku: 'PAV-TIR-102',
    availability: 'sob_consulta',
    allowDirectCart: false,
    shippingFee: 50,
    regulatoryNotice:
      'Dispensação condicionada à legislação sanitária e orientação médica. Não comercializado via carrinho automático.',
    visualVariant: 'tirzepatida_pen',
    featured: false,
    updatedAt: '2026-12-11',
  },
  {
    id: 'horm-testo-200',
    name: 'Cipionato de Testosterona 200mg/mL — Linha Regulada',
    category: 'hormonios',
    description:
      'Informações sobre solução injetável hormonal para protocolos médicos de reposição endócrina, com controle sanitário rigoroso.',
    technicalDetails:
      'Substância sujeita a controle especial conforme portarias sanitárias aplicáveis. Consulta exclusiva mediante apresentação de prescrição médica.',
    price: 320.0,
    sku: 'PAV-HOR-201',
    availability: 'sob_consulta',
    allowDirectCart: false,
    shippingFee: 50,
    regulatoryNotice:
      'Uso sob prescrição médica com retenção de receita conforme normas sanitárias vigentes.',
    imageUrl: '/src/assets/images/cat_hormonios_1797125080197.jpg',
    visualVariant: 'hormone_vial',
    featured: true,
    updatedAt: '2026-12-11',
  },
  {
    id: 'horm-soma-12ui',
    name: 'Somatropina Recombinante 12UI — Informativo Endócrino',
    category: 'hormonios',
    description:
      'Especificações técnicas e regulatórias para hormônio de crescimento humano recombinante de uso restrito sob acompanhamento médico.',
    technicalDetails:
      'Liofilizado estéril para reconstituição com diluente bacteriostático. Exige cadeia fria contínua e documentação clínica completa.',
    price: 1150.0,
    sku: 'PAV-HOR-202',
    availability: 'sob_consulta',
    allowDirectCart: false,
    shippingFee: 50,
    regulatoryNotice:
      'Item informativo sujeito às exigências legais e sanitárias. Consulte nossa equipe farmacêutica.',
    visualVariant: 'hormone_ampoule',
    featured: false,
    updatedAt: '2026-12-11',
  },
  {
    id: 'botox-100u',
    name: 'Toxina Botulínica Tipo A 100U — Uso Profissional',
    category: 'botox',
    description:
      'Complexo de toxina botulínica purificada liofilizada (100 Unidades) para procedimentos clínicos e estéticos por profissionais habilitados.',
    technicalDetails:
      'Frasco-ampola estéril a vácuo. Requer registro profissional ativo (CRM, CRO ou conselho equivalente autorizado) e conservação refrigerada.',
    price: 980.0,
    sku: 'PAV-BOT-301',
    availability: 'sob_consulta',
    allowDirectCart: false,
    shippingFee: 50,
    regulatoryNotice:
      'Uso exclusivo profissional habilitado. Fornecimento mediante comprovação de registro em conselho de classe.',
    imageUrl: '/src/assets/images/cat_botox_1797125080731.jpg',
    visualVariant: 'botox_100',
    featured: true,
    updatedAt: '2026-12-12',
  },
  {
    id: 'botox-50u',
    name: 'Toxina Botulínica Tipo A 50U — Frasco Clínico',
    category: 'botox',
    description:
      'Apresentação fracionada de 50 Unidades destinada a protocolos dermatológicos e odontológicos de precisão em ambiente ambulatorial.',
    technicalDetails:
      'Acompanha documentação de lote, validade e protocolo térmico de transporte para clínicas e consultórios credenciados.',
    price: 590.0,
    sku: 'PAV-BOT-302',
    availability: 'sob_consulta',
    allowDirectCart: false,
    shippingFee: 50,
    regulatoryNotice:
      'Produto biológico sujeito a regulamentação sanitária e restrito a profissionais habilitados.',
    visualVariant: 'botox_50',
    featured: false,
    updatedAt: '2026-12-12',
  },
];
