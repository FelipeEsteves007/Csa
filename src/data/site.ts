// Conteúdo institucional da Casa Móveis e Colchões (CLAUDE.md: conteúdo da empresa só aqui ou em src/content/**).
// T012: textos de SEO. T014: sobre, serviços, mensagem do WhatsApp, linktree e flags (specs/design.md §4.5).
// Valores desconhecidos ficam como `PENDENTE: ...` (DA-11).

export const seo = {
  nomeSite: 'Casa Móveis e Colchões',
  titulo: 'Casa Móveis e Colchões | Lojas em Cerqueira César, Itaí e Avaré',
  descricao:
    'Móveis e colchões para toda a casa, com lojas em Cerqueira César, Itaí e Avaré (SP). Escolha sua loja e fale com a gente pelo WhatsApp.',
} as const;

/** Textos da tela de carregamento na abertura (Carregador.astro). */
export const carregador = {
  boasVindas: 'Bem-vindo ao site da',
  marca: seo.nomeSite,
} as const;

/** Texto "Sobre a empresa" — aguardando história/texto do usuário (DA-11). */
export const sobre: string = 'PENDENTE: texto sobre a empresa e sua história (DA-11)';

/** Serviços oferecidos (SPEC F08/CA08). Área de entrega e custos: DA-11. */
export const servicos: readonly string[] = ['Entrega', 'Montagem'];

/** Dados da loja usados para identificar o destino do link (nome aparece em mensagens de erro). */
export type LojaMensagem = { nome: string; cidade: string };

/**
 * Mensagem inicial do WhatsApp (DA-7 decidida): texto fixo, igual para todas as lojas,
 * sem citar loja nem produto (produtos são só para ver).
 */
export function whatsappMensagem(): string {
  return 'Olá! Vim pelo site.';
}

/** Textos padrão dos botões de contato (T022) e do mapa (T037). */
export const rotulos = {
  whatsapp: 'Chamar no WhatsApp',
  instagram: 'Instagram',
  verMapa: 'Ver mapa',
  comoChegar: 'Como chegar',
  /** Título do iframe do mapa (passado pronto ao script por `data-mapa-titulo`). */
  tituloMapa: (cidade: string) => `Mapa da loja de ${cidade}`,
  /** Nome acessível do botão "Ver mapa" (começa pelo texto visível, WCAG 2.5.3). */
  verMapaDe: (cidade: string) => `Ver mapa da loja de ${cidade}`,
  /** Nome acessível do link "Como chegar". */
  comoChegarA: (cidade: string) => `Como chegar à loja de ${cidade}`,
  /** Rótulo de botões de fechar modal (ex.: mapa da loja). */
  fechar: 'Fechar',
  /** Nome acessível do <nav> do header (T030). */
  navegacaoPrincipal: 'Principal',
} as const;

/** Linktree da empresa (observado na entrevista). */
export const linktree = 'https://linktr.ee/casamoveiscolchoes';

/** Flags de funcionalidades: feed do Instagram (DA-3), desligado por padrão. */
export const flags = {
  feedInstagram: false,
} as const satisfies { feedInstagram: boolean };

/** Item do menu principal (T030): rótulo visível e âncora da seção. */
export type ItemNavegacao = { rotulo: string; ancora: string };

/**
 * Menu do header e do rodapé (T080, DA-22: referência aprovada — só Destaques e Lojas).
 * O logo leva a `#inicio` (Hero). As outras seções continuam na página, só saíram do menu.
 */
export const navegacao: readonly ItemNavegacao[] = [
  { rotulo: 'Destaques', ancora: '#destaques' },
  { rotulo: 'Lojas', ancora: '#lojas' },
];

/**
 * Textos do header (T080; alvo visual specs/referencia/ `.hdr`). Nome da marca em duas linhas;
 * o botão leva à seção Lojas (lá o visitante escolhe a loja e fala pelo WhatsApp).
 */
export const cabecalho = {
  nomeLinha1: 'Casa Móveis',
  nomeLinha2: 'e Colchões',
  botao: 'Fale com a loja',
} as const;

/**
 * Textos do Hero (T031; specs/design.md §2.2 item 01). O <h1> é `titulo` + `destaque` (destaque em ênfase).
 * provisório — validar com o usuário (DA-13)
 */
export const hero = {
  titulo: 'Móveis e colchões para deixar sua casa',
  destaque: 'do seu jeito',
  subtitulo:
    'Três lojas para atender você em Cerqueira César, Itaí e Avaré. Escolha a mais perto e fale com a gente pelo WhatsApp.',
  verLojas: 'Ver lojas',
  rolarParaContinuar: 'Role para continuar',
  /** Só no modo 3D (o quarto se monta com a rolagem); no estático vale `rolarParaContinuar`. */
  rolarParaMontar: 'Role para montar o quarto',
} as const;

/** Uma etapa da abertura com o quarto 3D (T082). `palavra` = palavra gigante; `cta` = rótulo do link para as lojas. */
export type EtapaQuarto = { palavra: string; titulo: string; texto: string; cta?: string };
/** Camada do colchão mostrada na etapa "Descanso" (rótulo ao lado da camada). */
export type CamadaQuarto = { nome: string; detalhe: string };

/**
 * Textos da abertura com o quarto 3D (T082; DA-22, textos da referência aprovada — specs/referencia/main.js STEPS).
 * Ordem da montagem: colchão em camadas → cama → paredes e janela → roupa de cama, tapete, quadro e banco →
 * criados-mudos e luminária acesa → guarda-roupa (quarto completo, com link para as lojas).
 * A frase final não cita cidades nem datas de loja (Itaí segue PENDENTE, DA-5). `camadas` de cima para baixo.
 * `imagemAlt` descreve a imagem estática do quarto pronto (sem WebGL, reduzir movimento, sem JS, celular fraco).
 * provisório — validar com o usuário (DA-13, T085)
 */
export const quartoCena: { imagemAlt: string; camadas: CamadaQuarto[]; etapas: EtapaQuarto[] } = {
  imagemAlt:
    'Quarto montado: cama de casal com cabeceira estofada e roupa de cama clara, criados-mudos com luminária acesa, guarda-roupa, tapete, quadro e banco aos pés da cama',
  camadas: [
    { nome: 'Tecido', detalhe: 'toque macio e respirável' },
    { nome: 'Pillow top', detalhe: 'maciez extra por cima' },
    { nome: 'Camada de conforto', detalhe: 'acompanha o corpo' },
    { nome: 'Espuma de alta resiliência', detalhe: 'sustenta sem afundar' },
    { nome: 'Molas ensacadas', detalhe: 'cada mola trabalha sozinha' },
  ],
  etapas: [
    {
      palavra: 'Descanso',
      titulo: 'Tudo começa por dentro.',
      texto:
        'Molas ensacadas, espuma de alta resiliência e camadas de conforto. É o que você não vê que decide como você acorda.',
    },
    {
      palavra: 'Estrutura',
      titulo: 'Uma base que segura o dia.',
      texto: 'Base firme e cabeceira estofada. O colchão encaixa e a cama ganha presença no quarto.',
    },
    {
      palavra: 'Abrigo',
      titulo: 'O quarto ganha paredes.',
      texto: 'Janela, luz da manhã e espaço para respirar. Tudo em volta de onde você dorme.',
    },
    {
      palavra: 'Aconchego',
      titulo: 'Agora ele é seu.',
      texto:
        'Edredom, travesseiros, manta, tapete e um banco nos pés da cama. Os detalhes que fazem o quarto parecer casa.',
    },
    {
      palavra: 'Luz',
      titulo: 'O fim do dia tem outra cor.',
      texto: 'Criados-mudos, livros na cabeceira e a luminária acesa. A luz baixa avisa que é hora de desacelerar.',
    },
    {
      palavra: 'Casa',
      titulo: 'O quarto inteiro, numa loja perto de você.',
      texto: 'Do colchão ao guarda-roupa: venha ver de perto, escolha com calma e fale direto com a loja mais perto de você.',
      cta: 'Ver as lojas',
    },
  ],
};

/**
 * Textos da seção Sobre (T032; specs/design.md §2.2 item 02). O texto institucional é `sobre` (DA-11).
 * provisório — validar com o usuário (DA-13)
 */
export const sobreSecao = {
  titulo: 'Sobre a Casa',
  fotoAlt: 'Salão da loja com sofás expostos',
} as const;

/**
 * Textos da seção "Frete e montagem grátis" (T083; textos da referência aprovada, specs/referencia/ `.frete` — DA-22).
 * Sem condição de entrega: frete e montagem valem sempre (DA-11).
 */
export const freteSecao: { titulo: string; descontos: string; imagemAlt: string; passos: { titulo: string; texto: string }[] } = {
  titulo: 'Frete e montagem grátis',
  /** Frase dos descontos (DA-23): sem preço, sem condição. */
  descontos: 'E na Casa Móveis sempre tem descontos especiais.',
  imagemAlt:
    'Maquete da cidade: a van da Casa Móveis estacionada em frente à casa do cliente, depois de sair da loja, com um criado-mudo montado na porta e a luminária acesa em cima dele',
  passos: [
    { titulo: 'Entrega', texto: 'Você escolhe na loja e a loja leva até a sua casa.' },
    { titulo: 'Montagem', texto: 'A equipe da loja monta os móveis para você, no lugar onde eles vão ficar.' },
  ],
};

/**
 * Textos da seção Destaques (T033, T081; alvo visual specs/referencia/ `.feat`, textos da referência aprovada — DA-22).
 * Produtos vêm de src/content/produtos (DA-10). `dica` só aparece na faixa horizontal (computador, com animação).
 * provisório — validar com o usuário (DA-13)
 */
export const destaquesSecao = {
  titulo: 'Experimente antes de levar.',
  subtitulo:
    'Deite no colchão, sente no sofá, abra a porta do guarda-roupa. Nas nossas lojas tudo está montado para você testar com calma.',
  dica: 'Arraste a página para ver mais',
} as const;

/**
 * Textos da seção Parceiros (T034; specs/design.md §2.2 item 04). Marcas vêm de src/content/parceiros (DA-10).
 * `nomeProvisorio` é exibido no lugar de nomes ainda PENDENTE.
 * provisório — validar com o usuário (DA-13)
 */
export const parceirosSecao = {
  titulo: 'Marcas parceiras',
  subtitulo:
    'Trabalhamos com fabricantes de confiança. Conheça algumas das marcas que você encontra nas nossas lojas.',
  nomeProvisorio: 'Marca parceira',
} as const;

/**
 * Textos da seção Depoimentos (T036, DA-1; specs/design.md §2.2 item 06). A seção só aparece se
 * src/content/depoimentos tiver itens (DA-1). `origens` = rótulo legível de cada origem do schema.
 * provisório — validar com o usuário (DA-13)
 */
export const depoimentosSecao = {
  titulo: 'O que dizem nossos clientes',
  subtitulo: 'Avaliações no Google de quem já comprou e recebeu em casa.',
  origens: {
    google: 'via Google',
    instagram: 'via Instagram',
    loja: 'na loja',
  },
  /** Texto acessível das estrelas de nota (1–5). */
  notaAria: (nota: number) => `${nota} de 5 estrelas`,
  /** Rótulo do bloco de links para as avaliações no Google (DA-1). */
  verNoGoogle: 'Ver avaliações no Google',
  /** Nome acessível do link de avaliações no Google de cada loja (WCAG 2.5.3). */
  verNoGoogleDe: (cidade: string) => `Ver avaliações no Google – ${cidade}`,
} as const;

/**
 * Textos da seção Lojas (T038, T081; specs/design.md §2.2 item 07). Lojas vêm de src/content/lojas.
 * `titulo` e `subtitulo` decididos pelo usuário na referência (DA-22); o "\n" do título é a quebra de linha da
 * referência (renderizada como <br>). `emBreve` aparece no lugar de endereço/horário ainda PENDENTE (DA-5) —
 * nunca o "PENDENTE" cru.
 */
export const lojasSecao = {
  titulo: 'Visite uma de\nnossas lojas.',
  subtitulo: 'Escolha a mais perto de você e fale direto com ela pelo WhatsApp.',
  emBreve: 'Informação em breve',
  rotuloEndereco: 'Endereço',
  rotuloHorario: 'Horário',
  /** Texto alternativo da foto da fachada. */
  fotoAlt: (cidade: string) => `Fachada da loja de ${cidade}`,
  /** Nome acessível do WhatsApp do card (começa pelo texto visível, WCAG 2.5.3). */
  whatsappDe: (cidade: string) => `${rotulos.whatsapp} – ${cidade}`,
} as const;

/**
 * Textos do rodapé (T039, T080; alvo visual specs/referencia/ `.ftr`). Lojas vêm de src/content/lojas.
 * Sem slogan (DA-22). provisório — validar com o usuário (DA-13)
 */
export const rodape = {
  /** Nome acessível do <nav> do rodapé (diferente do "Principal" do header). */
  ariaNavegacao: 'Rodapé',
  voltarAoTopo: 'Voltar ao topo',
  direitos: (ano: number) => `© ${ano} ${seo.nomeSite}`,
  /** Assinatura do autor (DA-24): "Feito por" + nome com link. Sem e-mail. */
  assinatura: {
    prefixo: 'Feito por',
    nome: 'Felipe Esteves',
    url: 'https://www.linkedin.com/in/felipe-esteves-c007/',
    ariaLabel: 'Felipe Esteves no LinkedIn (abre em nova aba)',
  },
} as const;
