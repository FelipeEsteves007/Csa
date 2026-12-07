// T050 — Experimento X01 "montagem em camadas" (SPEC X01/CA20; design.md §2.2 item 03b; DA-4, tema colchão).
// Baixado sob demanda por motion.ts (import dinâmico) só quando a seção do experimento existe na página, isto é,
// só com `flags.experimentoCamadas` ligada no build. Anima apenas transform e opacity. O gsap vem por parâmetro:
// só motion.ts importa as bibliotecas de animação (T040).
//   - completo (desktop): pin + scrub; cada faixa do progresso faz a próxima camada cair e encaixar, o contador
//     avança, o texto da camada ativa troca e o fundo muda de tom (opacidade das camadas `[data-camada-tom]`);
//   - movel (celular): sem pin; as camadas caem em cascata quando o desenho entra na tela; contador até o total;
//   - reduzido: nada se move; colchão completo e lista inteira (contador mostra o total).
import type { Gsap, ModoMotion } from './motion';

/** "NN / MM", sempre com pelo menos dois dígitos. */
export function formatarContador(indice: number, total: number): string {
  const dd = (n: number): string => String(n).padStart(2, '0');
  return `${dd(indice)} / ${dd(total)}`;
}

/** Camada ativa (1-based) para o progresso do pin: faixas iguais, progresso limitado a 0..1. */
export function camadaAtiva(progresso: number, total: number): number {
  const p = Math.min(1, Math.max(0, progresso));
  // Epsilon: 0,6 × 5 em ponto flutuante não pode cair na faixa anterior.
  return Math.min(total, Math.floor(p * total + 1e-9) + 1);
}

/** Altura (unidades do desenho) de onde cada camada cai no desktop. */
const QUEDA_COMPLETO = 150;
/** Fração da faixa usada pela queda; a camada encaixa exatamente quando o contador avança. */
const DURACAO_QUEDA = 0.5;
/** Fração da faixa da troca de texto (sai antes da virada, entra logo depois). */
const DURACAO_TEXTO = 0.2;

/** Monta o experimento para o modo atual; devolve a limpeza (chamada ao trocar de modo). */
export function iniciarCamadas(secao: HTMLElement, modo: ModoMotion, gsap: Gsap): () => void {
  const contador = secao.querySelector<HTMLElement>('[data-camada-contador]');
  const pecas = Array.from(secao.querySelectorAll<SVGGElement>('[data-camada-peca]'));
  const textos = Array.from(secao.querySelectorAll<HTMLElement>('[data-camada]'));
  const tons = Array.from(secao.querySelectorAll<HTMLElement>('[data-camada-tom]'));
  const total = textos.length;
  if (!contador || total === 0 || pecas.length !== total) return () => {};

  let atual = 0;
  const mostrar = (indice: number): void => {
    if (indice === atual) return;
    atual = indice;
    contador.textContent = formatarContador(indice, total);
  };

  if (modo === 'reduzido') {
    mostrar(total);
  }

  const ctx = gsap.context(() => {
    if (modo === 'completo') montarPin(gsap, secao, pecas, textos, tons, mostrar);
    else if (modo === 'movel') montarCascata(gsap, pecas, mostrar);
  });

  return () => {
    ctx.revert();
    delete secao.dataset.camadasAtivo;
    contador.textContent = formatarContador(1, total);
  };
}

/**
 * Desktop: seção presa; linha do tempo de `total` unidades (uma por faixa de `camadaAtiva`). A camada k cai
 * na meia faixa anterior à faixa dela e encaixa na virada (o contador muda junto); o tom k acende junto.
 */
function montarPin(
  gsap: Gsap,
  secao: HTMLElement,
  pecas: SVGGElement[],
  textos: HTMLElement[],
  tons: HTMLElement[],
  mostrar: (indice: number) => void,
): void {
  const total = textos.length;
  // Layout empilhado (CSS) antes do estado inicial: sem piscar a lista inteira.
  secao.dataset.camadasAtivo = 'completo';
  mostrar(1);

  const tl = gsap.timeline({
    defaults: { ease: 'none' },
    scrollTrigger: {
      trigger: secao,
      start: 'top top',
      end: () => `+=${window.innerHeight * (total - 1) * 0.8}`,
      pin: true,
      scrub: true,
      anticipatePin: 1,
      invalidateOnRefresh: true,
      onUpdate: (st) => mostrar(camadaAtiva(st.progress, total)),
      onRefresh: (st) => mostrar(camadaAtiva(st.progress, total)),
    },
  });

  for (let k = 2; k <= total; k++) {
    const virada = k - 1;
    const peca = pecas[k - 1];
    tl.fromTo(peca, { y: -QUEDA_COMPLETO }, { y: 0, duration: DURACAO_QUEDA, ease: 'back.out(1.6)' }, virada - DURACAO_QUEDA);
    tl.fromTo(peca, { opacity: 0 }, { opacity: 1, duration: DURACAO_QUEDA * 0.4 }, virada - DURACAO_QUEDA);
    const tom = tons[k - 1];
    if (tom) tl.fromTo(tom, { opacity: 0 }, { opacity: 1, duration: DURACAO_QUEDA }, virada - DURACAO_QUEDA);
    tl.to(textos[k - 2], { opacity: 0, y: -12, duration: DURACAO_TEXTO }, virada - DURACAO_TEXTO);
    tl.fromTo(textos[k - 1], { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: DURACAO_TEXTO }, virada);
  }
  // Última faixa: colchão completo parado até o fim do pin (duração total = número de faixas).
  tl.to({}, { duration: 1 }, total - 1);
}

/** Celular: sem pin; quando o desenho entra na tela, as camadas caem em sequência e o contador acompanha. */
function montarCascata(gsap: Gsap, pecas: SVGGElement[], mostrar: (indice: number) => void): void {
  const desenho = pecas[0].ownerSVGElement ?? pecas[0];
  const tl = gsap.timeline({ scrollTrigger: { trigger: desenho, start: 'top 75%', once: true } });
  pecas.slice(1).forEach((peca, i) => {
    tl.from(
      peca,
      { y: -70, opacity: 0, duration: 0.55, ease: 'back.out(1.5)', onComplete: () => mostrar(i + 2) },
      i * 0.22,
    );
  });
}

