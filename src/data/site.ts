// Conteúdo institucional da Casa Móveis e Colchões (CLAUDE.md: conteúdo da empresa só aqui ou em src/content/**).
// T012: textos de SEO. T014: sobre, pagamento, serviços, mensagem do WhatsApp, linktree e flags (specs/design.md §4.5).
// Valores desconhecidos ficam como `PENDENTE: ...` (DA-11).

export const seo = {
  nomeSite: 'Casa Móveis e Colchões',
  titulo: 'Casa Móveis e Colchões | Lojas em Cerqueira César, Itaí e Avaré',
  descricao:
    'Móveis e colchões para toda a casa, com lojas em Cerqueira César, Itaí e Avaré (SP). Escolha sua loja e fale com a gente pelo WhatsApp.',
} as const;

/** Texto "Sobre a empresa" — aguardando história/texto do usuário (DA-11). */
export const sobre: string = 'PENDENTE: texto sobre a empresa e sua história (DA-11)';

/** Formas de pagamento (SPEC F08/CA08). Bandeiras, parcelas e condições do crediário: DA-11. */
export const pagamento: readonly string[] = ['Cartão', 'Crediário'];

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
  /** Nome acessível do <nav> do header (T030). */
  navegacaoPrincipal: 'Principal',
} as const;

/** Linktree da empresa (observado na entrevista). */
export const linktree = 'https://linktr.ee/casamoveiscolchoes';

/**
 * Variável de ambiente igual a "1" (lida no Node: build, dev e testes). Este módulo também vai para o navegador
 * (src/scripts/whatsapp.ts): o `typeof` evita erro sem `process`, e a chamada marcada como pura some do bundle
 * do cliente, que não usa `flags`.
 */
function variavelLigada(nome: string): boolean {
  return typeof process !== 'undefined' && process.env[nome] === '1';
}

/**
 * Flags de funcionalidades: X01 (DA-4) e feed do Instagram (DA-3), desligados por padrão.
 * `experimentoCamadas` (T050) liga o protótipo "montagem em camadas" entre Destaques e Parceiros. Só é lido
 * no build/dev (Node), pela variável de ambiente `CM_EXPERIMENTO_CAMADAS=1`, para ver o protótipo localmente:
 *   PowerShell: $env:CM_EXPERIMENTO_CAMADAS='1'; npm run dev
 * Sem a variável (CI, Vercel), o experimento não entra no HTML nem no JS.
 */
export const flags = {
  experimentoCamadas: /* @__PURE__ */ variavelLigada('CM_EXPERIMENTO_CAMADAS'),
  /**
   * T053 — 2º protótipo X01 (tema quarto), independente do colchão: `CM_EXPERIMENTO_QUARTO=1`.
   *   PowerShell: $env:CM_EXPERIMENTO_QUARTO='1'; npm run dev
   */
  experimentoQuarto: /* @__PURE__ */ variavelLigada('CM_EXPERIMENTO_QUARTO'),
  feedInstagram: false,
} as const satisfies { experimentoCamadas: boolean; experimentoQuarto: boolean; feedInstagram: boolean };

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
 * Textos da seção Pagamento, entrega e montagem (T035; specs/design.md §2.2 item 05). Itens vêm de
 * `pagamento` e `servicos` acima. Bandeiras, parcelas e área de entrega seguem PENDENTES (DA-11): o
 * subtítulo não promete condições.
 * provisório — validar com o usuário (DA-13)
 */
export const pagamentoSecao = {
  titulo: 'Pagamento, entrega e montagem',
  subtitulo: 'Facilidades para você levar o que precisa. Consulte as condições com a loja pelo WhatsApp.',
  tituloPagamento: 'Formas de pagamento',
  tituloServicos: 'Entrega e montagem',
} as const;

/**
 * Textos da seção Depoimentos (T036; specs/design.md §2.2 item 06). A seção só aparece se
 * src/content/depoimentos tiver itens (DA-1). `origens` = rótulo legível de cada origem do schema.
 * provisório — validar com o usuário (DA-13)
 */
export const depoimentosSecao = {
  titulo: 'O que dizem nossos clientes',
  origens: {
    google: 'via Google',
    instagram: 'via Instagram',
    loja: 'na loja',
  },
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
} as const;

/**
 * Textos do experimento X01 "montagem em camadas" (T050; specs/design.md §2.2 item 03b; DA-4, tema colchão).
 * `camadas` vai de baixo para cima (base → tecido). Descrições genéricas de como um colchão é feito, sem citar
 * produto, marca nem valores.
 * provisório — validar com o usuário (DA-13, T051)
 */
export const camadasSecao = {
  sobretitulo: 'Camada por camada',
  titulo: 'Por dentro do colchão',
  subtitulo: 'Da base ao tecido: veja o que forma um colchão confortável.',
  /** Nome acessível da ilustração (o colchão desenhado). */
  rotuloIlustracao: 'Ilustração de um colchão montado em cinco camadas, da base com molas ao tecido',
  camadas: [
    { nome: 'Base com molas', frase: 'Sustenta o corpo e distribui o peso por igual.' },
    { nome: 'Espuma', frase: 'Dá firmeza e mantém o formato do colchão.' },
    { nome: 'Camada de conforto', frase: 'Acolhe o corpo e alivia os pontos de pressão.' },
    { nome: 'Pillow top', frase: 'Uma almofada extra por cima, para um toque mais macio.' },
    { nome: 'Tecido', frase: 'O acabamento acolchoado que fica em contato com você.' },
  ],
} as const;

/**
 * Textos do experimento X01, protótipo 2 "quarto se montando" (T053; DA-4, tema quarto). `moveis` na ordem de
 * montagem (igual a MOVEIS em src/scripts/quarto.ts). Frases genéricas, sem produto, marca nem valores.
 * provisório — validar com o usuário (DA-13, T051)
 */
export type MovelQuarto = { id: string; nome: string; frase: string };
export const quartoSecao: { sobretitulo: string; titulo: string; subtitulo: string; moveis: MovelQuarto[] } = {
  sobretitulo: 'Peça por peça',
  titulo: 'Monte o seu quarto',
  subtitulo: 'Da cama ao tapete: tudo o que deixa o quarto pronto para descansar.',
  moveis: [
    { id: 'cama', nome: 'Cama', frase: 'O ponto de partida do quarto, firme e do tamanho certo.' },
    { id: 'colchao', nome: 'Colchão', frase: 'Montado em camadas, da base com molas ao tecido macio.' },
    { id: 'criado-mudo', nome: 'Criado-mudo', frase: 'Ao lado da cama, com lugar para a luminária.' },
    { id: 'guarda-roupa', nome: 'Guarda-roupa', frase: 'Espaço para as roupas e a roupa de cama.' },
    { id: 'tapete', nome: 'Tapete e quadro', frase: 'O toque final: a luz acesa e o quarto completo.' },
  ],
};
