// T040 — Inicialização de motion com degradação (SPEC CA15, CA12; specs/design.md §2.3).
// Único arquivo que importa gsap/lenis. Sem JS a página é estática e legível; este script só
// aprimora: marca `<html data-motion>`, liga o Lenis sincronizado com o ScrollTrigger e reavalia
// o modo (via gsap.matchMedia) quando muda `prefers-reduced-motion` ou a janela cruza 48rem.
// As animações de entrada/faixa/fundo (T041–T043) entram por `registrarAnimacao`.
// T041: revelação de títulos por linha, cascata e parallax leve, declarados por `data-anim`.
// T042: faixa horizontal dos Destaques (pin + scrub), só no modo completo.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';

export type ModoMotion = 'reduzido' | 'movel' | 'completo';
export type RecursosMotion = { lenis: boolean; pin: boolean; horizontal: boolean; entradas: boolean };
export type ContextoMotion = { modo: ModoMotion; recursos: RecursosMotion; doc: Document };
/** Monta animações para o modo atual; pode devolver uma limpeza. Tweens/ScrollTriggers criados aqui são revertidos ao trocar de modo. */
export type Animacao = (contexto: ContextoMotion) => void | (() => void);

/** 48rem: mesmo corte do menu compacto. */
export const BREAKPOINT_MOVEL_PX = 768;

/** Reduzido vence sempre; abaixo de 768px é móvel; senão completo. */
export function decidirModoMotion({ reduzido, largura }: { reduzido: boolean; largura: number }): ModoMotion {
  if (reduzido) return 'reduzido';
  return largura < BREAKPOINT_MOVEL_PX ? 'movel' : 'completo';
}

/** O que cada modo liga. Reduzido: nada (conteúdo estático). Móvel: sem pin nem faixa horizontal. */
export function recursosDoModo(modo: ModoMotion): RecursosMotion {
  switch (modo) {
    case 'reduzido':
      return { lenis: false, pin: false, horizontal: false, entradas: false };
    case 'movel':
      return { lenis: true, pin: false, horizontal: false, entradas: true };
    case 'completo':
      return { lenis: true, pin: true, horizontal: true, entradas: true };
  }
}

/** Valores de `data-anim` que o motion entende (design §2.2). */
export const TIPOS_ANIMACAO = ['reveal-lines', 'stagger', 'parallax', 'horizontal'] as const;
export type TipoAnimacao = (typeof TIPOS_ANIMACAO)[number];

function ehTipoAnimacao(tipo: string): tipo is TipoAnimacao {
  return (TIPOS_ANIMACAO as readonly string[]).includes(tipo);
}

/**
 * Se o tipo roda no modo. Sem `entradas` (reduzido) nada roda; parallax só no completo; horizontal
 * segue `recursos.horizontal` (só completo); tipo desconhecido nunca.
 */
export function animacaoAtiva(modo: ModoMotion, tipo: string): boolean {
  const recursos = recursosDoModo(modo);
  if (!ehTipoAnimacao(tipo) || !recursos.entradas) return false;
  if (tipo === 'horizontal') return recursos.horizontal;
  return tipo === 'parallax' ? modo === 'completo' : true;
}

const animacoes: Animacao[] = [];

/** Ponto de extensão para T041–T043: registre antes de `iniciarMotion`. */
export function registrarAnimacao(animacao: Animacao): void {
  animacoes.push(animacao);
}

let lenisAtual: Lenis | null = null;

/** Lenis ativo (null no modo reduzido ou antes de iniciar). */
export function obterLenis(): Lenis | null {
  return lenisAtual;
}

function criarLenis(doc: Document): () => void {
  const lenis = new Lenis({ autoRaf: false });
  const raf = (tempo: number): void => lenis.raf(tempo * 1000);
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add(raf);
  gsap.ticker.lagSmoothing(0);
  lenisAtual = lenis;

  // Se o seletor de loja já estiver aberto quando o Lenis nasce (troca de modo), já começa parado.
  if (doc.querySelector('dialog#seletor-loja[open]')) lenis.stop();

  return () => {
    gsap.ticker.remove(raf);
    gsap.ticker.lagSmoothing(500, 33); // padrão do gsap
    lenis.destroy();
    if (lenisAtual === lenis) lenisAtual = null;
  };
}

/** Âncoras internas rolam pelo Lenis (respeita `scroll-margin-top` do header fixo). */
function ligarAncoras(doc: Document): void {
  doc.addEventListener('click', (evento) => {
    const lenis = lenisAtual;
    if (!lenis || evento.defaultPrevented || evento.button !== 0) return;
    if (evento.metaKey || evento.ctrlKey || evento.shiftKey || evento.altKey) return;
    const link = evento.target instanceof Element ? evento.target.closest<HTMLAnchorElement>('a[href^="#"]') : null;
    const hash = link?.getAttribute('href') ?? '';
    if (hash.length < 2) return;
    let id: string;
    try {
      id = decodeURIComponent(hash.slice(1));
    } catch {
      return; // hash malformado: deixa o navegador decidir
    }
    const alvo = doc.getElementById(id);
    if (!alvo) return;
    evento.preventDefault();
    if (doc.location.hash !== hash) history.pushState(null, '', hash);
    lenis.scrollTo(destinoAncora(alvo));
    focarAlvo(alvo);
  });
}

/**
 * Alvo dentro de um pin (T042): depois que o pin termina, o elemento preso fica deslocado para o fim
 * do trecho preso; rolar até ele cairia no fim da animação. O `.pin-spacer` não se move, e o topo
 * dele é o início do pin: rola até lá, descontando o `scroll-margin-top` do alvo (título visível).
 * Fora de pin, o próprio elemento (o Lenis já respeita o `scroll-margin-top`).
 */
function destinoAncora(alvo: HTMLElement): HTMLElement | number {
  const spacer = alvo.closest<HTMLElement>('.pin-spacer');
  const janela = alvo.ownerDocument.defaultView;
  if (!spacer || !janela) return alvo;
  // Alvo pode estar dentro do elemento preso: a distância até ele não muda com o transform do pin.
  const preso = spacer.firstElementChild ?? alvo;
  const dentro = alvo.getBoundingClientRect().top - preso.getBoundingClientRect().top;
  const margem = parseFloat(janela.getComputedStyle(alvo).scrollMarginTop) || 0;
  return Math.max(0, spacer.getBoundingClientRect().top + janela.scrollY + dentro - margem);
}

/**
 * Como o salto nativo: o foco vai para o alvo (leitor de tela e próximo Tab seguem a seção).
 * Alvo não focável ganha `tabindex="-1"` temporário (sai no blur) e `data-foco-ancora`, que tira o anel.
 */
function focarAlvo(alvo: HTMLElement): void {
  if (!alvo.hasAttribute('tabindex') && alvo.tabIndex < 0) {
    alvo.setAttribute('tabindex', '-1');
    alvo.setAttribute('data-foco-ancora', '');
    alvo.addEventListener(
      'blur',
      () => {
        alvo.removeAttribute('tabindex');
        alvo.removeAttribute('data-foco-ancora');
      },
      { once: true },
    );
  }
  alvo.focus({ preventScroll: true });
}

/** Seletor de loja aberto → Lenis parado; fechado → volta. Sem acoplar store-selector ao Lenis. */
function ligarSeletor(doc: Document): void {
  const dialog = doc.getElementById('seletor-loja');
  if (!(dialog instanceof HTMLDialogElement)) return;
  // Conteúdo do dialog maior que a tela continua rolando nativamente.
  dialog.setAttribute('data-lenis-prevent', '');
  const sincronizar = (): void => {
    if (!lenisAtual) return;
    if (dialog.open) lenisAtual.stop();
    else lenisAtual.start();
  };
  new MutationObserver(sincronizar).observe(dialog, { attributes: true, attributeFilter: ['open'] });
}

/** Liga o motion no cliente. Reavalia o modo ao mudar reduced-motion ou cruzar 48rem. */
export function iniciarMotion(doc: Document = document): void {
  try {
    montarMotion(doc);
  } finally {
    // Estado inicial já aplicado (ou reduzido/erro): libera o Hero escondido pelo script do <head>.
    doc.documentElement.removeAttribute('data-motion-carregando');
  }
}

function montarMotion(doc: Document): void {
  const janela = doc.defaultView;
  if (!janela) return;

  gsap.registerPlugin(ScrollTrigger, SplitText);
  ligarAncoras(doc);
  ligarSeletor(doc);

  const mm = gsap.matchMedia();
  mm.add(
    {
      reduzido: '(prefers-reduced-motion: reduce)',
      movel: `(max-width: ${BREAKPOINT_MOVEL_PX - 0.02}px)`,
      // O gsap só roda o callback se alguma condição casar: `largo` garante que sempre casa uma.
      largo: `(min-width: ${BREAKPOINT_MOVEL_PX}px)`,
    },
    (contexto) => {
      const condicoes = contexto.conditions ?? {};
      // A condição `movel` já é a consulta de mídia do corte: basta uma largura de cada lado dele.
      const modo = decidirModoMotion({
        reduzido: Boolean(condicoes.reduzido),
        largura: condicoes.movel ? BREAKPOINT_MOVEL_PX - 1 : BREAKPOINT_MOVEL_PX,
      });
      const recursos = recursosDoModo(modo);
      doc.documentElement.dataset.motion = modo;

      const limpezas: Array<() => void> = [];
      if (recursos.lenis) limpezas.push(criarLenis(doc));
      for (const animacao of [animarEntradas, ...animacoes]) {
        const limpeza = animacao({ modo, recursos, doc });
        if (limpeza) limpezas.push(limpeza);
      }

      return () => {
        for (const limpeza of limpezas.reverse()) limpeza();
      };
    },
  );
}

// ---------------------------------------------------------------------------------------------
// T041 — entradas (reveal-lines, stagger) e parallax. Estado escondido só é aplicado aqui, no
// registro (gsap.from com immediateRender): sem JS ou em reduzido nada some. Tudo roda dentro do
// contexto do matchMedia, que reverte tweens, ScrollTriggers e SplitText ao trocar de modo.

/** Começa quando o topo do alvo passa de 85% da tela; o que já está visível (Hero) anima na hora. */
const INICIO_ENTRADA = 'top 85%';

/** Título/parágrafo revelado por linha: cada linha sobe de dentro de uma máscara (overflow clip). */
function revelarLinhas(el: HTMLElement): void {
  const ehTitulo = /^H[1-6]$/.test(el.tagName);
  let concluida = false;
  const split = SplitText.create(el, {
    type: 'lines',
    mask: 'lines',
    linesClass: 'cm-linha',
    // Título: aria-label com o texto original (linhas ficam aria-hidden). Parágrafo: sem aria
    // (aria-label em <p> não é lido); as linhas mantêm o texto e os espaços, leitura normal.
    aria: ehTitulo ? 'auto' : 'none',
    // Redivide ao mudar a largura ou carregar a fonte; a animação recomeça do mesmo ponto.
    autoSplit: true,
    onSplit: (self) => {
      if (concluida) return;
      return gsap.from(self.lines, {
        yPercent: 110,
        opacity: 0,
        duration: 0.9,
        ease: 'power3.out',
        stagger: 0.1,
        scrollTrigger: { trigger: el, start: INICIO_ENTRADA, once: true },
        onComplete: () => {
          concluida = true;
          // Terminou: devolve o HTML original (sem linhas, sem aria-label extra, sem redivisão).
          requestAnimationFrame(() => split.revert());
        },
      });
    },
  });
}

/** Filhos diretos entram em sequência, subindo pouco. */
function cascata(el: HTMLElement): void {
  const itens = Array.from(el.children);
  if (itens.length === 0) return;
  gsap.from(itens, {
    y: 28,
    opacity: 0,
    duration: 0.7,
    ease: 'power3.out',
    stagger: 0.1,
    clearProps: 'transform,opacity',
    scrollTrigger: { trigger: el, start: INICIO_ENTRADA, once: true },
  });
}

/**
 * Parallax leve na imagem (filho), nunca no contêiner `[data-anim]`, que tem overflow hidden.
 * A imagem é ampliada um pouco para as bordas não aparecerem ao deslocar ±8%.
 */
function parallax(el: HTMLElement): void {
  const imagem = el.querySelector('img');
  if (!imagem) return;
  gsap.fromTo(
    imagem,
    { yPercent: -8, scale: 1.2 },
    {
      yPercent: 8,
      scale: 1.2,
      ease: 'none',
      scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: true },
    },
  );
}

/**
 * T042 — `[data-anim="horizontal"]` fica dentro da seção dos Destaques; a seção inteira fica presa
 * (pin, título visível) e a rolagem vertical desloca o `[data-faixa-trilho]` para a esquerda até o fim
 * dele encostar na borda direita do contêiner pai (o último card fica inteiro na tela).
 * Pin e deslocamento ficam em elementos sem `data-anim` (seção e trilho): o pin deixa um translateY
 * na seção ao terminar. Distância e duração são funções: `invalidateOnRefresh` recalcula no resize.
 * O layout em linha vem do CSS de `html[data-motion="completo"]`, já aplicado quando isto roda.
 */
function faixaHorizontal(el: HTMLElement): void {
  const secao = el.closest<HTMLElement>('section') ?? el;
  const trilho = el.querySelector<HTMLElement>('[data-faixa-trilho]');
  const janela = trilho?.parentElement;
  if (!trilho || !janela) return;
  const distancia = (): number => Math.max(0, trilho.scrollWidth - janela.clientWidth);
  // Um pouco mais lenta que 1:1 e nunca mais curta que ~1 tela de rolagem, para dar tempo de ver os cards.
  const duracao = (): number => Math.max(distancia() * 1.5, window.innerHeight * 1.25);
  gsap.to(trilho, {
    x: () => -distancia(),
    ease: 'none',
    scrollTrigger: {
      trigger: secao,
      start: 'top top',
      end: () => `+=${duracao()}`,
      pin: secao,
      scrub: true,
      anticipatePin: 1,
      invalidateOnRefresh: true,
    },
  });
}

const EXECUTORES: Record<TipoAnimacao, (el: HTMLElement) => void> = {
  'reveal-lines': revelarLinhas,
  stagger: cascata,
  parallax,
  horizontal: faixaHorizontal,
};

/**
 * Cascata dentro de uma faixa horizontal ativa não roda: em linha, a maioria dos cards começa fora
 * da tela, e entraria "em cascata" sem ninguém ver. No celular (sem faixa) a cascata continua.
 */
function cascataDentroDeFaixa(modo: ModoMotion, el: HTMLElement): boolean {
  return animacaoAtiva(modo, 'horizontal') && el.closest('[data-anim="horizontal"]') !== null;
}

function animarEntradas({ modo, doc }: ContextoMotion): void {
  // Ordem do documento: o pin dos Destaques nasce antes dos gatilhos das seções abaixo dele.
  doc.querySelectorAll<HTMLElement>('[data-anim]').forEach((el) => {
    const tipo = el.dataset.anim ?? '';
    if (!ehTipoAnimacao(tipo) || !animacaoAtiva(modo, tipo)) return;
    if (tipo === 'stagger' && cascataDentroDeFaixa(modo, el)) return;
    EXECUTORES[tipo](el);
  });
}
