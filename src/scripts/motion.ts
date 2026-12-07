// T040 — Inicialização de motion com degradação (SPEC CA15, CA12; specs/design.md §2.3).
// Único arquivo que importa gsap/lenis. Sem JS a página é estática e legível; este script só
// aprimora: marca `<html data-motion>`, liga o Lenis sincronizado com o ScrollTrigger e reavalia
// o modo (via gsap.matchMedia) quando muda `prefers-reduced-motion` ou a janela cruza 48rem.
// As animações de entrada/faixa/fundo (T041–T043) entram por `registrarAnimacao`.
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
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
    const alvo = doc.getElementById(decodeURIComponent(hash.slice(1)));
    if (!alvo) return;
    evento.preventDefault();
    history.pushState(null, '', hash);
    lenis.scrollTo(alvo);
    focarAlvo(alvo);
  });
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
  const janela = doc.defaultView;
  if (!janela) return;

  gsap.registerPlugin(ScrollTrigger);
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
      const modo = decidirModoMotion({
        reduzido: Boolean(condicoes.reduzido),
        // A condição `movel` é a mesma consulta de mídia do corte; innerWidth é só fallback coerente.
        largura: condicoes.movel ? Math.min(janela.innerWidth, BREAKPOINT_MOVEL_PX - 1) : Math.max(janela.innerWidth, BREAKPOINT_MOVEL_PX),
      });
      const recursos = recursosDoModo(modo);
      doc.documentElement.dataset.motion = modo;

      const limpezas: Array<() => void> = [];
      if (recursos.lenis) limpezas.push(criarLenis(doc));
      for (const animacao of animacoes) {
        const limpeza = animacao({ modo, recursos, doc });
        if (limpeza) limpezas.push(limpeza);
      }

      return () => {
        for (const limpeza of limpezas.reverse()) limpeza();
      };
    },
  );
}
