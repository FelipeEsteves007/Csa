// Conteúdo institucional da Casa Móveis e Colchões (CLAUDE.md: conteúdo da empresa só aqui ou em src/content/**).
// T012: textos de SEO. T014: sobre, pagamento, serviços, mensagem do WhatsApp, linktree e flags (specs/design.md §4.5).
// Valores desconhecidos ficam como `PENDENTE: ...` (DA-7, DA-11).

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

/** Dados mínimos da loja de que a mensagem precisa. */
export type LojaMensagem = { nome: string; cidade: string };

/** Contexto opcional da mensagem (ex.: produto que originou o clique). */
export type ContextoMensagem = { produto?: string };

/**
 * Mensagem inicial do WhatsApp para a loja escolhida. Texto provisório (DA-7 aberta:
 * texto final e se cita o produto ainda não decididos).
 */
export function whatsappMensagem(loja: LojaMensagem, contexto?: ContextoMensagem): string {
  const base = `PENDENTE (DA-7): Olá! Vim pelo site e gostaria de falar com a loja de ${loja.cidade}.`;
  return contexto?.produto ? `${base} Tenho interesse em: ${contexto.produto}.` : base;
}

/** Textos padrão dos botões de contato (T022). */
export const rotulos = {
  whatsapp: 'Chamar no WhatsApp',
  instagram: 'Instagram',
} as const;

/** Linktree da empresa (observado na entrevista). */
export const linktree = 'https://linktr.ee/casamoveiscolchoes';

/** Flags de funcionalidades: X01 (DA-4) e feed do Instagram (DA-3), ambos desligados. */
export const flags = {
  experimentoCamadas: false,
  feedInstagram: false,
} as const satisfies { experimentoCamadas: boolean; feedInstagram: boolean };

/** Item do menu principal (T030): rótulo visível e âncora da seção. */
export type ItemNavegacao = { rotulo: string; ancora: string };

/**
 * Menu do header, na ordem das seções (specs/design.md §2.2, sem o experimento X01).
 * O logo leva a `#inicio` (Hero). "Depoimentos" só aparece se a coleção tiver itens (DA-1) — filtrado no Header.
 */
export const navegacao: readonly ItemNavegacao[] = [
  { rotulo: 'Sobre', ancora: '#sobre' },
  { rotulo: 'Destaques', ancora: '#destaques' },
  { rotulo: 'Parceiros', ancora: '#parceiros' },
  { rotulo: 'Pagamento e entrega', ancora: '#pagamento' },
  { rotulo: 'Depoimentos', ancora: '#depoimentos' },
  { rotulo: 'Lojas', ancora: '#lojas' },
];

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

/**
 * Textos da seção Sobre (T032; specs/design.md §2.2 item 02). O texto institucional é `sobre` (DA-11).
 * provisório — validar com o usuário (DA-13)
 */
export const sobreSecao = {
  titulo: 'Sobre a Casa',
  fotoAlt: 'Salão da loja com sofás expostos',
} as const;

/**
 * Textos da seção Destaques (T033; specs/design.md §2.2 item 03). Produtos vêm de src/content/produtos (DA-10).
 * provisório — validar com o usuário (DA-13)
 */
export const destaquesSecao = {
  titulo: 'Destaques da loja',
  subtitulo: 'Alguns dos móveis e colchões que você encontra nas nossas lojas.',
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
