// T083 — Seção "Frete e montagem grátis" com a maquete 3D (tasks.md T083; DA-11, DA-22, DA-9; efeito da referência
// aprovada, specs/referencia/ `frete`). Chamado por motion.ts (gsap e ScrollTrigger vêm por parâmetro).
//   - '3d': mesma regra da abertura (`decidirModo` de quarto-3d.ts: WebGL acelerado, sem "reduzir movimento", sem
//     celular fraco). A seção vira um trecho de rolagem com o palco preso (sticky, sem pin); a cena
//     (frete-3d-cena.ts) e o Three só chegam por import() depois do `load`, com o navegador ocioso e a seção por
//     perto. O Three é o mesmo módulo da abertura: um só arquivo, baixado uma vez.
//   - 'estatico': imagem da maquete pronta + os 2 passos em fluxo normal (CSS do Frete.astro), sem pin.
// O módulo não toca em DOM no topo (roda em Node nos testes).
import type { Gsap, ModoMotion, ScrollTriggerTipo } from './motion';
import type { CenaFrete, Retangulo } from './frete-3d-cena';
import {
  aguardarSondagemGl,
  celularFraco,
  decidirModo,
  esperarGpuComFolga,
  liberarContextoGl,
  prepararContextoGl,
  respostaDaSondaGl,
  sinaisDoNavegador,
  temWebGL2,
} from './quarto-3d';

export type FasesFrete = { van: number; montagem: number; luminaria: number };

/** Trechos do progresso (frações exatas em binário: o fim de cada fase dá 1 exato). */
const FIM_VAN = 0.5;
const FIM_MONTAGEM = 0.875;

const trecho = (p: number, inicio: number, fim: number): number => Math.min(1, Math.max(0, (p - inicio) / (fim - inicio)));

/**
 * Progresso do trecho preso (0..1) -> fases da maquete, em ordem: a van vai da loja até a casa; com ela parada, a
 * caixa abre e o móvel se monta; com o móvel montado, a luminária entra e acende por último.
 */
export function fasesDoFrete(progresso: number): FasesFrete {
  const p = Number.isNaN(progresso) ? 0 : Math.min(1, Math.max(0, progresso));
  return { van: trecho(p, 0, FIM_VAN), montagem: trecho(p, FIM_VAN, FIM_MONTAGEM), luminaria: trecho(p, FIM_MONTAGEM, 1) };
}

const nada = (): void => {};

/**
 * Decide o modo, grava `data-frete-modo` na seção e, no 3D, monta o palco. Devolve a limpeza (troca de modo do
 * motion): desfaz tudo o que criou, inclusive a cena 3D.
 */
export function iniciarFrete3d(secao: HTMLElement, modoMotion: ModoMotion, gsap: Gsap, ScrollTrigger: ScrollTriggerTipo): () => void {
  const doc = secao.ownerDocument;
  const janela = doc.defaultView;
  if (!janela) return nada;
  const reduz = modoMotion === 'reduzido';
  const fraco = celularFraco(sinaisDoNavegador(janela.navigator));
  // T084: só sinais baratos aqui; o contexto WebGL de verdade é criado na carga (sem ele, volta ao estático).
  const modo = decidirModo({ temWebGL: !reduz && !fraco && temWebGL2(janela), reduzMovimento: reduz, celularFraco: fraco });
  secao.dataset.freteModo = modo;
  if (modo === 'estatico') return nada;
  return montar3d(secao, janela, modoMotion === 'movel', gsap, ScrollTrigger);
}

function montar3d(secao: HTMLElement, janela: Window, movel: boolean, gsap: Gsap, ScrollTrigger: ScrollTriggerTipo): () => void {
  const doc = secao.ownerDocument;
  const palco = secao.querySelector<HTMLElement>('[data-frete-palco]');
  const copia = secao.querySelector<HTMLElement>('[data-frete-copia]');
  const passos = Array.from(secao.querySelectorAll<HTMLElement>('[data-frete-passo]'));
  if (!palco || !copia || passos.length < 2) {
    secao.dataset.freteModo = 'estatico';
    return nada;
  }
  const barras = passos.map((li) => li.querySelector<HTMLElement>('.frete__barra > span'));

  // ---- Rolagem -> fases. Os passos e as barras seguem desde já; a cena, quando chegar, segue as mesmas fases. ----
  let cena: CenaFrete | null = null;
  const estado = { p: 0 };
  let ativo = -1;
  const atualizar = (): void => {
    const f = fasesDoFrete(estado.p);
    const i = f.van < 1 ? 0 : 1;
    if (i !== ativo) {
      ativo = i;
      passos.forEach((li, k) => li.toggleAttribute('data-frete-ativo', k === i));
    }
    const escalas = [f.van, f.montagem * 0.8 + f.luminaria * 0.2];
    barras.forEach((b, k) => {
      if (b) b.style.transform = `scaleX(${escalas[k] ?? 0})`;
    });
    cena?.definirFases(f);
  };
  const linha = gsap.to(estado, { p: 1, ease: 'none', paused: true, onUpdate: atualizar });
  const gatilho = ScrollTrigger.create({ trigger: secao, start: 'top top', end: 'bottom bottom', scrub: 0.6, animation: linha });
  atualizar();

  // ---- Área livre para a maquete (fora do texto e do header), em px do canvas. ----
  const area = (): Retangulo => {
    const tela = palco.getBoundingClientRect();
    const texto = copia.getBoundingClientRect();
    const header = doc.querySelector('[data-header]')?.getBoundingClientRect();
    const topo = Math.max(0, (header?.bottom ?? 0) - tela.top);
    const folga = Math.max(12, tela.width * 0.025);
    if (tela.width >= 768) {
      return { x0: texto.right - tela.left + folga, x1: tela.width - folga, y0: topo + folga, y1: tela.height - folga };
    }
    return { x0: folga, x1: tela.width - folga, y0: topo + folga * 0.5, y1: Math.max(topo + 120, texto.top - tela.top - folga * 0.5) };
  };

  // ---- Cena 3D: carga tardia (load + ocioso + seção por perto); render só com o palco na tela. ----
  let cancelado = false;
  let visivel = false;
  let perto = false;
  let liberado = false;
  let carregando = false;
  let gl: WebGL2RenderingContext | null = null;
  const canvas = doc.createElement('canvas');
  canvas.className = 'frete__canvas';
  canvas.setAttribute('aria-hidden', 'true');

  const voltarEstatico = (): void => {
    // T084: com a tela de carregamento por cima, a troca de layout acontece escondida (como na abertura).
    const coberta = doc.documentElement.hasAttribute('data-carregando');
    if (coberta) secao.style.visibility = 'hidden';
    try {
      limpar();
      secao.dataset.freteModo = 'estatico';
      ScrollTrigger.refresh();
    } finally {
      // Aconteça o que for na troca, a seção nunca fica escondida.
      if (coberta) janela.requestAnimationFrame(() => janela.requestAnimationFrame(() => secao.style.removeProperty('visibility')));
    }
  };

  const lerCor = (nome: string): string => janela.getComputedStyle(doc.documentElement).getPropertyValue(`--cm-3d-${nome}`).trim();

  const carregar = async (): Promise<void> => {
    // T084: contexto WebGL criado com a GPU folgada e usado só depois que ela o iniciou (sem travar a página).
    await esperarGpuComFolga(janela);
    if (cancelado) return;
    const contexto = await prepararContextoGl(canvas, janela);
    if (cancelado) {
      liberarContextoGl(contexto);
      return;
    }
    gl = contexto;
    if (!gl) throw new Error('sem WebGL acelerado');
    // Mesmo especificador da abertura: o Three vem do mesmo chunk (já baixado, se a abertura carregou antes).
    const [, modulo] = await Promise.all([import('three'), import('./frete-3d-cena')]);
    if (cancelado) return;
    gsap.set(canvas, { autoAlpha: 0 });
    palco.insertBefore(canvas, palco.firstChild);
    cena = modulo.montarCenaFrete({
      canvas,
      contexto: gl ?? undefined,
      gsap,
      movel,
      cor: lerCor,
      letreiro: secao.dataset.freteLetreiro ?? '',
      fonte: janela.getComputedStyle(doc.body).fontFamily,
      area,
    });
    cena.definirFases(fasesDoFrete(estado.p));
    cena.ativar(visivel);
    gsap.to(canvas, { autoAlpha: 1, duration: 0.9, ease: 'power2.out' });
  };
  const tentarCarregar = (): void => {
    if (carregando || cancelado || !liberado || !perto) return;
    carregando = true;
    carregar().catch(() => {
      // Sem o módulo (rede) ou sem contexto WebGL: fica a versão estática, que é completa.
      if (!cancelado) voltarEstatico();
    });
  };

  const observaPerto = new IntersectionObserver(
    ([entrada]) => {
      perto = entrada?.isIntersecting ?? false;
      tentarCarregar();
    },
    { rootMargin: '100% 0px 100% 0px' },
  );
  observaPerto.observe(secao);
  const observaVisivel = new IntersectionObserver(([entrada]) => {
    visivel = entrada?.isIntersecting ?? false;
    cena?.ativar(visivel);
  });
  observaVisivel.observe(secao);

  let idle: number | null = null;
  let espera: number | null = null;
  const agendar = (): void => {
    // T084: sem WebGL acelerado (resposta do contexto que a abertura prepara), estático sem baixar o Three e sem
    // criar outro contexto. Sem resposta (abertura sem 3D), a própria carga verifica.
    const liberar = (): void => {
      void aguardarSondagemGl(janela, 6000).then((acelerado) => {
        if (cancelado) return;
        if (acelerado === false) {
          voltarEstatico();
          return;
        }
        liberado = true;
        tentarCarregar();
      });
    };
    if (typeof janela.requestIdleCallback === 'function') idle = janela.requestIdleCallback(liberar, { timeout: 2500 });
    else espera = janela.setTimeout(liberar, 300);
  };
  if (doc.readyState === 'complete') agendar();
  else janela.addEventListener('load', agendar, { once: true });
  // T084: sem placa de vídeo (resposta do Worker do <head>), volta ao estático já (junto com a abertura).
  void respostaDaSondaGl(janela).then((acelerado) => {
    if (acelerado === false && !cancelado) voltarEstatico();
  });

  function limpar(): void {
    cancelado = true;
    janela.removeEventListener('load', agendar);
    if (idle !== null) janela.cancelIdleCallback(idle);
    if (espera !== null) janela.clearTimeout(espera);
    observaPerto.disconnect();
    observaVisivel.disconnect();
    gatilho.kill();
    linha.kill();
    // Contexto criado sem cena (montagem falhou): libera a GPU.
    if (cena) cena.destruir();
    else liberarContextoGl(gl);
    cena = null;
    gl = null;
    gsap.killTweensOf(canvas);
    canvas.remove();
    for (const li of passos) li.removeAttribute('data-frete-ativo');
    for (const b of barras) b?.style.removeProperty('transform');
  }

  return limpar;
}
