// T040 — Inicialização de motion com degradação (SPEC CA15, CA12; specs/design.md §2.3).
// Único arquivo que importa gsap/lenis. Sem JS a página é estática e legível; este script só
// aprimora: marca `<html data-motion>`, liga o Lenis sincronizado com o ScrollTrigger e reavalia
// o modo (via gsap.matchMedia) quando muda `prefers-reduced-motion` ou a janela cruza 48rem.
// As animações de entrada/faixa/fundo (T041–T043) entram por `registrarAnimacao`.
// T041: revelação de títulos por linha, cascata e parallax leve, declarados por `data-anim`.
// T042: faixa horizontal dos Destaques (pin + scrub), só no modo completo.
// T043: transição de fundo entre seções claras (T081: papel ↔ linho) por opacidade de camadas fixas; seções escuras (cacau) entram como cortina.
// T082: abertura com o quarto 3D (quarto-3d.ts): decide 3d/estático e monta o palco; roda antes das outras
// animações para a altura do palco já valer quando os gatilhos delas forem medidos.
// T083: maquete do frete (frete-3d.ts), mesma regra e mesmo lugar na ordem (a altura da seção muda no modo 3d).
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';
import { iniciarQuarto3d } from './quarto-3d';
import { iniciarFrete3d } from './frete-3d';

export type ModoMotion = 'reduzido' | 'movel' | 'completo';
/** Tipo do gsap para módulos que o recebem por parâmetro em vez de importar (quarto-3d.ts, T082). */
export type Gsap = typeof gsap;
/** Idem para o ScrollTrigger. */
export type ScrollTriggerTipo = typeof ScrollTrigger;
export type RecursosMotion = { lenis: boolean; pin: boolean; horizontal: boolean; entradas: boolean };
export type ContextoMotion = {
  modo: ModoMotion;
  recursos: RecursosMotion;
  doc: Document;
  /** Roda `fn` mais tarde dentro do contexto do modo atual (o que ela criar é desfeito ao trocar de modo). */
  depois?: (fn: () => void) => void;
};
/** Monta animações para o modo atual; pode devolver uma limpeza. Tweens/ScrollTriggers criados aqui são revertidos ao trocar de modo. */
export type Animacao = (contexto: ContextoMotion) => void | (() => void);

/** 48rem: abaixo disso, layout de celular (sem pin nem faixa horizontal). */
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
export const TIPOS_ANIMACAO = ['reveal-lines', 'stagger', 'parallax', 'horizontal', 'fundo'] as const;
export type TipoAnimacao = (typeof TIPOS_ANIMACAO)[number];

function ehTipoAnimacao(tipo: string): tipo is TipoAnimacao {
  return (TIPOS_ANIMACAO as readonly string[]).includes(tipo);
}

/**
 * Se o tipo roda no modo. Sem `entradas` (reduzido) nada roda; parallax só no completo; horizontal
 * segue `recursos.horizontal` (só completo); fundo (T043) em completo e móvel; tipo desconhecido nunca.
 */
export function animacaoAtiva(modo: ModoMotion, tipo: string): boolean {
  const recursos = recursosDoModo(modo);
  if (!ehTipoAnimacao(tipo) || !recursos.entradas) return false;
  if (tipo === 'horizontal') return recursos.horizontal;
  return tipo === 'parallax' ? modo === 'completo' : true;
}

/**
 * T043/T081: cores que o palco mistura, na ordem das camadas (de baixo para cima). Só fundos claros da paleta
 * nova (linho e papel): seções escuras (`data-fundo="cacau"`: Destaques) e o Hero (`pessego`, até a
 * T082) têm fundo próprio e ficam fora da mistura; as escuras entram como cortina.
 */
export const CORES_FUNDO = ['linho', 'papel'] as const;
export type CorFundo = (typeof CORES_FUNDO)[number];

export function ehCorFundo(valor: string): valor is CorFundo {
  return (CORES_FUNDO as readonly string[]).includes(valor);
}

/**
 * T043/T081: opacidade de cada camada para mostrar `cor`. Linho é a base (sempre 1); papel fica por cima.
 * Cor fora do palco (ex.: cacau) não acende nada além da base.
 */
export function opacidadesFundo(cor: CorFundo): Record<CorFundo, number> {
  return { linho: 1, papel: cor === 'papel' ? 1 : 0 };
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

  // Se algum modal já estiver aberto quando o Lenis nasce (troca de modo), já começa parado.
  if (doc.querySelector('dialog#seletor-loja[open], dialog#mapa-loja[open]')) lenis.stop();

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
    // O Lenis guarda a altura da página; o pin dos Destaques a aumenta depois. Sem medir de novo, o salto
    // para no limite antigo, antes de seções mais abaixo (#lojas).
    lenis.resize();
    // Salta direto para a seção (evita atravessar todo o trajeto de cenas 3D/pins no clique do menu).
    lenis.scrollTo(destinoAncora(alvo), { immediate: true });
    ScrollTrigger.update();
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

const DIALOGS_MODAIS = ['seletor-loja', 'mapa-loja'] as const;

/** Modais abertos (#seletor-loja ou #mapa-loja) → Lenis parado; todos fechados → volta. */
function ligarModais(doc: Document): void {
  const dialogs = DIALOGS_MODAIS.map((id) => doc.getElementById(id)).filter(
    (el): el is HTMLDialogElement => el instanceof HTMLDialogElement,
  );
  if (dialogs.length === 0) return;

  const sincronizar = (): void => {
    if (!lenisAtual) return;
    if (dialogs.some((dialog) => dialog.open)) lenisAtual.stop();
    else lenisAtual.start();
  };

  for (const dialog of dialogs) {
    // Conteúdo do dialog maior que a tela continua rolando nativamente.
    dialog.setAttribute('data-lenis-prevent', '');
    new MutationObserver(sincronizar).observe(dialog, { attributes: true, attributeFilter: ['open'] });
  }
}

/** Liga o motion no cliente. Reavalia o modo ao mudar reduced-motion ou cruzar 48rem. */
export function iniciarMotion(doc: Document = document): void {
  try {
    montarMotion(doc);
  } finally {
    // Estado inicial já aplicado (ou reduzido/erro): libera o Hero escondido pelo script do <head>.
    doc.documentElement.removeAttribute('data-motion-carregando');
    // Se não entrou no modo 3D do quarto (nem está previsto nele, T084), libera a tela de loading na hora.
    if (!doc.querySelector('[data-quarto-cena]:is([data-quarto-modo="3d"], [data-quarto-previsto])')) {
      doc.documentElement.removeAttribute('data-carregando');
    }
  }
}

function montarMotion(doc: Document): void {
  const janela = doc.defaultView;
  if (!janela) return;

  gsap.registerPlugin(ScrollTrigger, SplitText);
  ligarAncoras(doc);
  ligarModais(doc);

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
      const depois = (fn: () => void): void => {
        contexto.add(fn);
      };
      for (const animacao of [animarQuarto3d, animarFrete3d, animarEntradas, animarFundo, ...animacoes]) {
        const limpeza = animacao({ modo, recursos, doc, depois });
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

/**
 * Título/parágrafo revelado por linha: cada linha sobe de dentro de uma máscara (overflow clip). Padrão: com
 * esmaecer e quando o elemento entra na tela. `naHora` (título da abertura, T084): só transform, começa já.
 */
function revelarLinhas(el: HTMLElement, naHora = false): void {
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
        ...(naHora ? {} : { opacity: 0, scrollTrigger: { trigger: el, start: INICIO_ENTRADA, once: true } }),
        duration: 0.9,
        ease: 'power3.out',
        stagger: 0.1,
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
  const linha = gsap.timeline({
    defaults: { ease: 'none' },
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
  linha.to(trilho, { x: () => -distancia() }, 0);
  // T081: barra de progresso da faixa (decorativa; só existe/aparece no modo completo, via CSS). Só scaleX.
  const barra = el.querySelector<HTMLElement>('[data-faixa-progresso]');
  if (barra) linha.fromTo(barra, { scaleX: 0 }, { scaleX: 1 }, 0);
}

/** 'fundo' não é por elemento: o palco único é montado por `animarFundo` (T043). */
const EXECUTORES: Record<Exclude<TipoAnimacao, 'fundo'>, (el: HTMLElement) => void> = {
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

/**
 * T084 — título da abertura (o maior texto da primeira tela, o LCP): fica visível desde o HTML, sem esperar o JS.
 * A entrada por linhas (só transform) acontece quando a tela de carregamento sai, que é quando ela pode ser vista;
 * sem tela de carregamento (celular fraco, ou ela já saiu) o título fica parado.
 */
function revelarNaAbertura(el: HTMLElement, doc: Document, depois: (fn: () => void) => void): () => void {
  const raiz = doc.documentElement;
  if (!raiz.hasAttribute('data-carregando')) return () => {};
  const observador = new MutationObserver(() => {
    if (raiz.hasAttribute('data-carregando')) return;
    observador.disconnect();
    depois(() => revelarLinhas(el, true));
  });
  observador.observe(raiz, { attributes: true, attributeFilter: ['data-carregando'] });
  return () => observador.disconnect();
}

function animarEntradas({ modo, doc, depois }: ContextoMotion): () => void {
  const limpezas: Array<() => void> = [];
  // Ordem do documento: o pin dos Destaques nasce antes dos gatilhos das seções abaixo dele.
  doc.querySelectorAll<HTMLElement>('[data-anim]').forEach((el) => {
    const tipo = el.dataset.anim ?? '';
    if (!ehTipoAnimacao(tipo) || tipo === 'fundo' || !animacaoAtiva(modo, tipo)) return;
    if (tipo === 'stagger' && cascataDentroDeFaixa(modo, el)) return;
    if (tipo === 'reveal-lines' && el.closest('[data-hero]')) {
      if (depois) limpezas.push(revelarNaAbertura(el, doc, depois));
      return;
    }
    EXECUTORES[tipo](el);
  });
  return () => {
    for (const limpar of limpezas) limpar();
  };
}

// ---------------------------------------------------------------------------------------------
// T043 — transição de fundo entre seções. O palco `[data-anim="fundo"]` (FundoPalco.astro) fica fixo
// atrás do conteúdo com duas camadas empilhadas (T081: linho, papel); só a opacidade delas muda. Seções
// escuras (cacau) ficam fora da mistura (o palco segue com a última cor clara) e mantêm o próprio fundo sólido.
// Sem JS ou em reduzido o palco fica escondido e cada seção mantém sua cor sólida (CSS). Com o fundo
// montado, `<html data-fundo-ativo>` mostra o palco e deixa as seções claras transparentes.

/**
 * A troca para a cor de uma seção começa com o topo dela em 85% da altura da tela (como as entradas):
 * a seção anterior, se for mais baixa que a tela, mantém a cor dela enquanto ocupa a maior parte da vista...
 */
const FUNDO_INICIO = 0.85;
/** ...e termina com o topo em 60% da altura: a seção clara seguinte já domina a tela antes de chegar ao meio. */
const FUNDO_FIM = 0.6;

/** Progresso (0–1) da troca de fundo de uma seção, pela posição do topo dela na tela. */
function progressoFundo(topo: number, altura: number): number {
  const p = (FUNDO_INICIO * altura - topo) / ((FUNDO_INICIO - FUNDO_FIM) * altura);
  return Math.min(1, Math.max(0, p));
}

/**
 * Lê as posições reais das seções (já com o pin-spacer dos Destaques no desktop) e mistura, em ordem,
 * as opacidades de cada seção pelo progresso dela: reversível, e certo mesmo abrindo a página já rolada
 * (âncora) ou depois de um salto. Um único ScrollTrigger (página inteira) reaplica a cada rolagem/refresh.
 */
function animarFundo({ modo, doc }: ContextoMotion): void | (() => void) {
  if (!animacaoAtiva(modo, 'fundo')) return;
  const janela = doc.defaultView;
  const palco = doc.querySelector<HTMLElement>('[data-anim="fundo"]');
  if (!janela || !palco) return;
  const camadas = CORES_FUNDO.map((cor) => palco.querySelector<HTMLElement>(`[data-fundo-camada="${cor}"]`));
  if (camadas.some((camada) => !camada)) return;
  const secoes = Array.from(doc.querySelectorAll<HTMLElement>('main section[data-fundo]')).flatMap((secao) => {
    const cor = secao.dataset.fundo ?? '';
    return ehCorFundo(cor) ? [{ secao, cor }] : [];
  });
  if (secoes.length === 0) return;

  const aplicar = (): void => {
    const altura = janela.innerHeight;
    // Parte do linho (base do palco), não da cor da primeira seção clara: sem Parceiros (linho) a primeira
    // clara é Depoimentos (papel), e o topo da página não pode já começar em papel.
    const atual = opacidadesFundo('linho');
    for (const { secao, cor } of secoes) {
      const p = progressoFundo(secao.getBoundingClientRect().top, altura);
      if (p <= 0) break; // as seções seguintes estão ainda mais abaixo
      const alvo = opacidadesFundo(cor);
      for (const c of CORES_FUNDO) atual[c] += (alvo[c] - atual[c]) * p;
    }
    CORES_FUNDO.forEach((c, i) => {
      camadas[i]!.style.opacity = String(atual[c]);
    });
  };

  // Estado da posição atual antes de mostrar o palco: sem piscar outra cor no carregamento.
  aplicar();
  doc.documentElement.setAttribute('data-fundo-ativo', '');
  ScrollTrigger.create({ start: 0, end: 'max', onUpdate: aplicar, onRefresh: aplicar });

  return () => {
    doc.documentElement.removeAttribute('data-fundo-ativo');
    for (const camada of camadas) camada!.style.removeProperty('opacity');
  };
}

// ---------------------------------------------------------------------------------------------
// T082 — abertura com o quarto 3D. Em todo modo (inclusive reduzido) grava `data-quarto-modo` na seção; o Three
// só é baixado por quarto-3d.ts, no modo 3d, depois do `load`.

function animarQuarto3d({ modo, doc }: ContextoMotion): void | (() => void) {
  const secao = doc.querySelector<HTMLElement>('[data-quarto-cena]');
  if (!secao) return;
  return iniciarQuarto3d(secao, modo, gsap, ScrollTrigger);
}

// ---------------------------------------------------------------------------------------------
// T083 — maquete do frete. Em todo modo grava `data-frete-modo` na seção; o Three (o mesmo da abertura) só é
// baixado por frete-3d.ts, no modo 3d, depois do `load` e com a seção por perto.

function animarFrete3d({ modo, doc }: ContextoMotion): void | (() => void) {
  const secao = doc.querySelector<HTMLElement>('[data-frete-cena]');
  if (!secao) return;
  return iniciarFrete3d(secao, modo, gsap, ScrollTrigger);
}
