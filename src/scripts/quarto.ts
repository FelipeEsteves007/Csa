// T053 — Experimento X01, protótipo 2: "quarto se montando ao longo do site" (SPEC X01/CA20; DA-4, tema quarto).
// Baixado sob demanda por motion.ts (import dinâmico) só quando a seção `#quarto` existe na página, isto é, só com
// `flags.experimentoQuarto` ligada no build. Anima apenas transform e opacity. gsap e ScrollTrigger vêm por
// parâmetro: só motion.ts importa as bibliotecas de animação (T040).
//   - completo (computador): o quarto aparece no palco fixo do fundo (QuartoFundo.astro), tom sobre tom; a seção
//     `#quarto` some (CSS sob `html[data-quarto-ativo]`) e cada seção que domina a tela monta mais um móvel
//     (`etapaDaSecao`). Um ScrollTrigger da página inteira, como o fundo da T043, reaplica a cada rolagem.
//   - movel (celular): nada fixo; os móveis da seção entram em cascata quando o desenho entra na tela;
//   - reduzido: nada se move; quarto completo estático na seção.
import type { Gsap, ModoMotion, ScrollTriggerTipo } from './motion';

/** Ordem de montagem dos móveis (igual a `quartoSecao.moveis` e aos `[data-movel]` do desenho). */
export const MOVEIS = ['cama', 'colchao', 'criado-mudo', 'guarda-roupa', 'tapete'] as const;
export type Movel = (typeof MOVEIS)[number];

/** Quantos móveis estão montados para o progresso: `total + 1` faixas iguais (0 = vazio, total = completo). */
export function movelAtivo(progresso: number, total: number): number {
  if (!(total > 0)) return 0;
  const p = Math.min(1, Math.max(0, progresso));
  // Epsilon: produtos como 0,5 × 6 em ponto flutuante não podem cair na faixa anterior.
  return Math.min(total, Math.floor(p * (total + 1) + 1e-9));
}

/** Móveis montados enquanto a seção domina a tela (Lojas cobre como cortina: quarto já completo). */
const ETAPAS: ReadonlyMap<string, number> = new Map([
  ['inicio', 0],
  ['sobre', 1],
  ['destaques', 2],
  ['parceiros', 3],
  ['pagamento', 4],
  ['depoimentos', 5],
  ['lojas', 5],
]);

export function etapaDaSecao(id: string): number | null {
  return ETAPAS.get(id) ?? null;
}

/** A seção passa a valer quando o topo dela chega a 60% da altura da tela (mesmo fim da troca de fundo, T043). */
const LINHA_SECAO = 0.6;

type Partes = {
  moveis: Map<Movel, Element>;
  camadas: Element[];
  luminaria: Element | null;
  quadro: Element | null;
};

function lerPartes(raiz: ParentNode): Partes | null {
  const moveis = new Map<Movel, Element>();
  for (const id of MOVEIS) {
    const el = raiz.querySelector(`[data-movel="${id}"]`);
    if (!el) return null;
    moveis.set(id, el);
  }
  return {
    moveis,
    camadas: Array.from(raiz.querySelectorAll('[data-camada]')),
    luminaria: raiz.querySelector('[data-luminaria]'),
    quadro: raiz.querySelector('[data-quadro]'),
  };
}

/** De onde cada móvel chega (estado escondido). O colchão não se move inteiro: as camadas caem uma a uma. */
const CHEGADA: Readonly<Record<Exclude<Movel, 'colchao'>, { x?: number; y?: number }>> = {
  cama: { y: -40 },
  'criado-mudo': { x: 60 },
  'guarda-roupa': { x: -60 },
  tapete: { y: 24 },
};
const CHEGADA_CAMADA = { y: -60 };
const CHEGADA_QUADRO = { y: -30 };

/** Monta o experimento para o modo atual; devolve a limpeza (chamada ao trocar de modo). */
export function iniciarQuarto(
  secao: HTMLElement,
  modo: ModoMotion,
  gsap: Gsap,
  scrollTrigger: ScrollTriggerTipo,
): () => void {
  if (modo === 'reduzido') return () => {};
  const doc = secao.ownerDocument;
  const raiz = doc.documentElement;
  let ctx: ReturnType<Gsap['context']> | undefined;
  let alvos: Element[] = [];

  if (modo === 'completo') {
    const fundo = doc.querySelector<HTMLElement>('[data-anim="quarto-fundo"]');
    const partes = fundo ? lerPartes(fundo) : null;
    if (!fundo || !partes) return () => {};
    alvos = todasAsPecas(partes);
    // Primeiro mostra o palco do quarto e esconde a seção (CSS) e recalcula os gatilhos já criados (pin dos
    // Destaques): assim a etapa inicial é lida nas posições finais e aplicada direto, mesmo recarregando a
    // página no meio do site (sem animar a diferença nem saltar).
    raiz.setAttribute('data-quarto-ativo', '');
    scrollTrigger.refresh();
    ctx = gsap.context(() => montarFundo(gsap, scrollTrigger, doc, partes));
  } else {
    const partes = lerPartes(secao);
    const desenho = secao.querySelector('svg');
    if (!partes || !desenho) return () => {};
    alvos = todasAsPecas(partes);
    ctx = gsap.context(() => montarCascata(gsap, desenho, partes));
  }

  return () => {
    // Tweens criados no onUpdate do gatilho ficam fora do contexto: mata antes do revert, para que nenhum
    // continue escrevendo opacity/transform depois; o clearProps devolve o desenho ao estado estático.
    gsap.killTweensOf(alvos);
    ctx?.revert();
    gsap.set(alvos, { clearProps: 'transform,opacity' });
    if (raiz.hasAttribute('data-quarto-ativo')) {
      raiz.removeAttribute('data-quarto-ativo');
      // A seção reaparece e a página muda de altura (troca completo → reduzido/celular).
      scrollTrigger.refresh();
    }
  };
}

function todasAsPecas(partes: Partes): Element[] {
  return [
    ...partes.moveis.values(),
    ...partes.camadas,
    ...(partes.luminaria ? [partes.luminaria] : []),
    ...(partes.quadro ? [partes.quadro] : []),
  ];
}

/** Elementos de cada etapa (1..5), na ordem em que entram. */
function porEtapa(partes: Partes): Element[][] {
  const m = partes.moveis;
  return [
    [m.get('cama')!],
    partes.camadas,
    [m.get('criado-mudo')!],
    [m.get('guarda-roupa')!],
    [m.get('tapete')!, ...(partes.quadro ? [partes.quadro] : []), ...(partes.luminaria ? [partes.luminaria] : [])],
  ];
}

function chegadaDe(el: Element, partes: Partes): { x?: number; y?: number } {
  if (partes.camadas.includes(el)) return CHEGADA_CAMADA;
  if (el === partes.quadro) return CHEGADA_QUADRO;
  if (el === partes.luminaria) return {};
  const id = el.getAttribute('data-movel') as Movel;
  return id === 'colchao' ? {} : CHEGADA[id];
}

/**
 * Computador: mostra os móveis de `etapa` montados. Na carga (sem animar) aplica direto; depois, cada mudança
 * de etapa anima só o que entrou (desliza e encaixa; camadas caem em sequência; a luz acende) ou saiu.
 */
function montarFundo(gsap: Gsap, scrollTrigger: ScrollTriggerTipo, doc: Document, partes: Partes): void {
  const janela = doc.defaultView;
  if (!janela) return;
  const grupos = porEtapa(partes);
  const secoes = Array.from(doc.querySelectorAll<HTMLElement>('main section[id]')).flatMap((secao) => {
    const etapa = etapaDaSecao(secao.id);
    return etapa === null ? [] : [{ secao, etapa }];
  });

  const etapaAtual = (): number => {
    const linha = janela.innerHeight * LINHA_SECAO;
    let etapa = 0;
    for (const { secao, etapa: e } of secoes) {
      if (secao.getBoundingClientRect().top > linha) break;
      etapa = e;
    }
    return etapa;
  };

  const escondido = (el: Element) => ({ ...chegadaDe(el, partes), opacity: 0 });
  const montado = { x: 0, y: 0, opacity: 1 };

  // Estado da posição atual antes de mostrar o palco (sem animar). Cada elemento tem a própria chegada
  // (tapete, quadro e luz entram juntos, de lados diferentes).
  let mostrada = etapaAtual();
  grupos.forEach((els, i) => {
    for (const el of els) gsap.set(el, i < mostrada ? montado : escondido(el));
  });

  const aplicar = (): void => {
    const nova = etapaAtual();
    if (nova === mostrada) return;
    grupos.forEach((els, i) => {
      const deveFicar = i < nova;
      const estava = i < mostrada;
      if (deveFicar === estava) return;
      if (deveFicar) {
        gsap.to(els, {
          ...montado,
          duration: els === partes.camadas ? 0.45 : 0.7,
          ease: els === partes.camadas ? 'back.out(1.6)' : 'power3.out',
          stagger: els === partes.camadas ? 0.12 : 0.15,
          overwrite: 'auto',
        });
      } else {
        for (const el of els) gsap.to(el, { ...escondido(el), duration: 0.35, ease: 'power2.in', overwrite: 'auto' });
      }
    });
    mostrada = nova;
  };

  scrollTrigger.create({ start: 0, end: 'max', onUpdate: aplicar, onRefresh: aplicar });
}

/** Celular: quando o desenho entra na tela, os móveis entram em sequência e a luz acende por último. */
function montarCascata(gsap: Gsap, desenho: Element, partes: Partes): void {
  const tl = gsap.timeline({ scrollTrigger: { trigger: desenho, start: 'top 75%', once: true } });
  const entrar = (el: Element, pos: string | number, duracao = 0.6): void => {
    tl.from(el, { ...chegadaDe(el, partes), opacity: 0, duration: duracao, ease: 'power3.out' }, pos);
  };
  const m = partes.moveis;
  entrar(m.get('cama')!, 0);
  partes.camadas.forEach((camada, i) => entrar(camada, i === 0 ? '>-0.2' : '>-0.3', 0.4));
  entrar(m.get('criado-mudo')!, '>-0.1');
  entrar(m.get('guarda-roupa')!, '>-0.3');
  entrar(m.get('tapete')!, '>-0.3');
  if (partes.quadro) entrar(partes.quadro, '<');
  if (partes.luminaria) entrar(partes.luminaria, '>', 0.8);
}
