// T082 — Abertura com o quarto 3D (tasks.md T082; DA-22, DA-9, DA-15; alvo visual specs/referencia/).
// Decide o modo da cena e, no modo 3D, monta o palco preso (sticky) com a sequência por etapas. Chamado por
// motion.ts (gsap e ScrollTrigger vêm por parâmetro: só o motion importa as bibliotecas de animação).
//   - '3d': com WebGL acelerado, sem "reduzir movimento" e sem celular fraco. O texto do Hero já está na tela; o
//     Three e a cena (quarto-3d-cena.ts) só são baixados por import() quando o navegador fica ocioso depois do
//     `load`, nunca no JS inicial. Textos, palavra gigante, paleta e contador seguem a rolagem desde já.
//   - 'estatico': imagem do quarto pronto + textos das etapas em fluxo normal (o CSS do Hero), sem pin.
// O módulo não toca em DOM no topo (roda em Node nos testes).
import type { Gsap, ModoMotion, ScrollTriggerTipo } from './motion';
import type { Cena, RetanguloQuarto } from './quarto-3d-cena';

export type ModoCena = '3d' | 'estatico';

export type SinaisCelular = { deviceMemory?: number; hardwareConcurrency?: number; saveData?: boolean };

/**
 * Área livre para a cena 3D (em px do palco): no computador (>= 768 px) reserva a coluna do texto das etapas
 * à esquerda + folga, para a parede do quarto nunca encostar ou cobrir o texto (T087). No celular usa margens laterais.
 * Quando `topoPalavra` > `topoHeader`, reserva também a faixa da palavra decorativa no topo (T088).
 * No celular, `textoTopo` (topo do bloco de texto inferior) limita a base da área, para o colchão ficar
 * centralizado entre a palavra do topo e o texto (T090); o computador ignora o campo.
 */
export function areaLivreQuarto(entrada: {
  largura: number;
  altura: number;
  textoDireita: number;
  topoHeader: number;
  topoPalavra?: number;
  textoTopo?: number;
}): RetanguloQuarto {
  const { largura, altura, textoDireita, topoHeader, topoPalavra, textoTopo } = entrada;
  const topoBase = typeof topoPalavra === 'number' && topoPalavra > topoHeader ? topoPalavra : topoHeader;
  if (largura >= 768) {
    const folga = Math.max(24, largura * 0.025);
    const x0 = Math.min(largura - 120, Math.max(folga, textoDireita + folga));
    const x1 = Math.max(x0 + 80, largura - folga);
    const y0 = Math.max(folga, topoBase + folga * 0.5);
    const y1 = Math.max(y0 + 120, altura - folga);
    return { x0, x1, y0, y1 };
  }
  const folga = Math.max(12, largura * 0.03);
  const y0 = Math.max(folga, topoBase + folga * 0.5);
  const base = typeof textoTopo === 'number' && textoTopo > 0 ? Math.min(altura, textoTopo) : altura;
  return {
    x0: folga,
    x1: Math.max(folga + 80, largura - folga),
    y0,
    y1: Math.max(y0 + 80, base - folga),
  };
}

/**
 * Limita a posição horizontal (`x`) e a largura máxima (`larguraMaxima`) de um rótulo das camadas do colchão
 * para evitar corte na borda direita da tela, principalmente no celular (T088).
 */
export function limitarRotuloNaTela(entrada: {
  x: number;
  larguraTela: number;
  margemDireita?: number;
  larguraMinima?: number;
}): { x: number; larguraMaxima: number } {
  const MARGEM_ESQ = 8;
  const margemDir = entrada.margemDireita ?? 12;
  const larguraMin = entrada.larguraMinima ?? 100;
  const limiteDir = Math.max(MARGEM_ESQ + 1, entrada.larguraTela - margemDir);
  const xMax = Math.max(MARGEM_ESQ, limiteDir - larguraMin);
  const x = Math.min(xMax, Math.max(MARGEM_ESQ, entrada.x));
  const larguraMaxima = Math.max(1, limiteDir - x);
  return { x, larguraMaxima };
}

/** Aparelho fraco: memória <= 2 GB, <= 2 núcleos ou economia de dados. Sinal ausente não conta. */
export function celularFraco(sinais: SinaisCelular): boolean {
  const { deviceMemory, hardwareConcurrency, saveData } = sinais;
  if (typeof deviceMemory === 'number' && deviceMemory <= 2) return true;
  if (typeof hardwareConcurrency === 'number' && hardwareConcurrency <= 2) return true;
  return saveData === true;
}

/** '3d' só quando tudo permite; qualquer outro caso é estático. */
export function decidirModo(entrada: { temWebGL: boolean; reduzMovimento: boolean; celularFraco: boolean }): ModoCena {
  return entrada.temWebGL && !entrada.reduzMovimento && !entrada.celularFraco ? '3d' : 'estatico';
}

/** Progresso (0..1) do trecho preso -> índice da etapa, em faixas iguais; limitado a 0..total-1. */
export function etapaDoProgresso(progresso: number, total: number): number {
  if (!(total > 0)) return 0;
  const n = Math.floor(total);
  const p = Number.isNaN(progresso) ? 0 : Math.min(1, Math.max(0, progresso));
  // Epsilon: produtos como 0,5 × 6 em ponto flutuante não podem cair na faixa anterior.
  return Math.min(n - 1, Math.floor(p * n + 1e-9));
}

/** Tempo (na linha do tempo da cena) em que a primeira etapa começa; antes disso é a abertura (texto do Hero). */
export const INICIO_ETAPAS = 0.7;
/** Duração de cada etapa na linha do tempo (faixas iguais, como em `etapaDoProgresso`). */
export const DURACAO_ETAPA = 1.6;

/** Início de cada etapa (e o fim, no último item): a cena e os textos usam os mesmos marcos. */
export function marcosDasEtapas(total: number): number[] {
  return Array.from({ length: total + 1 }, (_, i) => INICIO_ETAPAS + i * DURACAO_ETAPA);
}

type NavegadorComSinais = Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };

/** Sinais de aparelho fraco lidos do navegador (também usado pela maquete do frete, T083). */
export function sinaisDoNavegador(nav: Navigator): SinaisCelular {
  const n = nav as NavegadorComSinais;
  return { deviceMemory: n.deviceMemory, hardwareConcurrency: n.hardwareConcurrency, saveData: n.connection?.saveData };
}

/** Nome de renderizador por software (SwiftShader, llvmpipe...): conta como sem WebGL. */
export const PADRAO_GL_SOFTWARE = /swiftshader|llvmpipe|softpipe|software|basic render/i;

/** Atributos do contexto WebGL 2 da abertura (criado por `prepararContextoGl` e entregue ao THREE.WebGLRenderer). */
export const ATRIBUTOS_GL = {
  alpha: true,
  antialias: true,
  depth: true,
  stencil: false,
  premultipliedAlpha: true,
  preserveDrawingBuffer: false,
  powerPreference: 'high-performance',
} as const;

const nada = (): void => {};

/** Sinal barato de WebGL 2 no navegador (o three exige WebGL 2), sem criar contexto. */
export function temWebGL2(janela: Window): boolean {
  return typeof (janela as unknown as { WebGL2RenderingContext?: unknown }).WebGL2RenderingContext !== 'undefined';
}

/**
 * T084 — espera a GPU ter folga: `seguidos` quadros em ritmo normal (intervalo <= 40 ms), no máximo `limite` ms.
 * Criar um contexto WebGL é uma chamada síncrona ao processo da GPU: com ela ocupada (as primeiras pinturas da
 * página), o main thread fica parado esperando (0,1 a 0,7 s medidos). Sem quadros (aba oculta), segue no limite.
 */
export function esperarGpuComFolga(janela: Window, seguidos = 4, limite = 2500): Promise<void> {
  return new Promise((pronto) => {
    let anterior = -1;
    let bons = 0;
    let fim = false;
    const terminar = (): void => {
      if (fim) return;
      fim = true;
      janela.clearTimeout(espera);
      pronto();
    };
    const espera = janela.setTimeout(terminar, limite);
    const quadro = (t: number): void => {
      if (fim) return;
      bons = anterior >= 0 && t - anterior <= 40 ? bons + 1 : 0;
      anterior = t;
      if (bons >= seguidos) terminar();
      else janela.requestAnimationFrame(quadro);
    };
    janela.requestAnimationFrame(quadro);
  });
}

type JanelaComSonda = Window & { __cmSondaGl?: Promise<string | null> };

/**
 * Resposta do Worker do <head> (Base.astro, T084), que pergunta o nome do renderizador fora do main thread: `true`
 * placa de vídeo, `false` renderizador por software, `undefined` inconclusivo (Worker sem contexto WebGL 2 — Safari 16
 * só tem OffscreenCanvas 2D em Worker —, erro ou sem sonda). Só um nome de renderizador decide; no inconclusivo quem
 * decide é `prepararContextoGl`, no main thread. Chega cedo: sem placa de vídeo, a página volta ao estático logo.
 */
export function respostaDaSondaGl(janela: Window): Promise<boolean | undefined> {
  const sonda = (janela as JanelaComSonda).__cmSondaGl;
  if (!sonda) return Promise.resolve(undefined);
  return sonda.then(
    (nome) => (typeof nome !== 'string' || nome === '' ? undefined : !PADRAO_GL_SOFTWARE.test(nome)),
    () => undefined,
  );
}

type Sondagem = { pronta: Promise<boolean>; resolver: (acelerado: boolean) => void; feita: boolean };
const sondagens = new WeakMap<Window, Sondagem>();

function sondagemDa(janela: Window): Sondagem {
  let s = sondagens.get(janela);
  if (!s) {
    let resolver: (acelerado: boolean) => void = () => {};
    const pronta = new Promise<boolean>((r) => (resolver = r));
    const nova: Sondagem = { pronta, resolver, feita: false };
    // Um "não" do Worker já vale como resposta (o "sim" espera o contexto de verdade).
    void respostaDaSondaGl(janela).then((acelerado) => {
      if (acelerado !== false || nova.feita) return;
      nova.feita = true;
      nova.resolver(false);
    });
    s = nova;
    sondagens.set(janela, s);
  }
  return s;
}

/**
 * Resultado do primeiro contexto WebGL preparado na página (a abertura prepara o dela cedo; a maquete do frete usa a
 * resposta para cair no estático sem criar outro contexto). `undefined`: ninguém preparou um contexto em `limite` ms.
 */
export function aguardarSondagemGl(janela: Window, limite: number): Promise<boolean | undefined> {
  return Promise.race([sondagemDa(janela).pronta, new Promise<undefined>((r) => janela.setTimeout(() => r(undefined), limite))]);
}

/** Tempo máximo da montagem da cena (T084): depois disso, fica o estático. */
const LIMITE_MONTAGEM_MS = 30000;

/** Libera na hora a GPU de um contexto que não vai ser usado (carga cancelada, montagem falhou). */
export function liberarContextoGl(gl: WebGL2RenderingContext | null): void {
  try {
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    // contexto já perdido
  }
}

/**
 * T084 — contexto WebGL 2 da cena criado sem travar a página. A primeira pergunta à GPU (nome, limites, extensões)
 * ficaria parada no main thread até ela terminar de iniciar o contexto; aqui um fence é consultado sem bloquear até a
 * GPU responder, e só então o nome do renderizador é lido. `null`: sem WebGL 2, contexto perdido ou renderizador por
 * software (nele a cena fica lenta, e a imagem estática é a experiência melhor).
 */
export async function prepararContextoGl(canvas: HTMLCanvasElement, janela: Window): Promise<WebGL2RenderingContext | null> {
  const gl = await criarContextoGl(canvas, janela);
  const sondagem = sondagemDa(janela);
  if (!sondagem.feita) {
    sondagem.feita = true;
    sondagem.resolver(gl !== null);
  }
  return gl;
}

async function criarContextoGl(canvas: HTMLCanvasElement, janela: Window): Promise<WebGL2RenderingContext | null> {
  let gl: WebGL2RenderingContext | null;
  try {
    gl = canvas.getContext('webgl2', ATRIBUTOS_GL) as WebGL2RenderingContext | null;
  } catch {
    return null;
  }
  if (!gl) return null;
  const cerca = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (cerca) {
    gl.flush();
    // Até ~6 s; depois segue (no pior caso, a primeira pergunta espera a GPU, como sem o fence).
    for (let i = 0; i < 400 && gl.clientWaitSync(cerca, 0, 0) === gl.TIMEOUT_EXPIRED; i++) {
      await new Promise((pronto) => janela.setTimeout(pronto, 16));
    }
    gl.deleteSync(cerca);
  }
  if (gl.isContextLost()) return null;
  const info = gl.getExtension('WEBGL_debug_renderer_info');
  const nome = String(gl.getParameter(info ? info.UNMASKED_RENDERER_WEBGL : gl.RENDERER) ?? '');
  if (PADRAO_GL_SOFTWARE.test(nome)) {
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return null;
  }
  return gl;
}

/** Valor de `elementtiming` do título da abertura (Hero.astro). */
export const TITULO_ELEMENT_TIMING = 'abertura-titulo';

/**
 * Espera o título da abertura ser mostrado na tela (Element Timing: `elementtiming` no <h1>), no máximo 1,5 s.
 * Sem suporte à API, segue depois de dois quadros.
 */
function esperarTituloNaTela(janela: Window): Promise<void> {
  return new Promise((pronto) => {
    const Observador = (janela as unknown as typeof globalThis).PerformanceObserver;
    if (!Observador?.supportedEntryTypes?.includes('element')) {
      janela.requestAnimationFrame(() => janela.requestAnimationFrame(() => pronto()));
      return;
    }
    let limite = 0;
    const observador = new Observador((lista) => {
      const entradas = lista.getEntries() as Array<PerformanceEntry & { identifier?: string }>;
      if (entradas.some((e) => e.identifier === TITULO_ELEMENT_TIMING)) fim();
    });
    function fim(): void {
      observador.disconnect();
      janela.clearTimeout(limite);
      pronto();
    }
    observador.observe({ type: 'element', buffered: true });
    limite = janela.setTimeout(fim, 1500);
  });
}

/**
 * Decide o modo, grava `data-quarto-modo` na seção e, no 3D, monta a abertura. Devolve a limpeza (troca de modo
 * do motion): desfaz tudo o que criou, inclusive a cena 3D.
 * T084: quando os sinais baratos permitem 3D, a seção fica `data-quarto-previsto` (layout do 3D) e o modo só é
 * gravado depois do teste do WebGL de verdade (contexto criado sem travar, depois do título na tela).
 */
export function iniciarQuarto3d(secao: HTMLElement, modoMotion: ModoMotion, gsap: Gsap, ScrollTrigger: ScrollTriggerTipo): () => void {
  const doc = secao.ownerDocument;
  const janela = doc.defaultView;
  if (!janela) return nada;
  const reduz = modoMotion === 'reduzido';
  const fraco = celularFraco(sinaisDoNavegador(janela.navigator));
  const modo = decidirModo({ temWebGL: !reduz && !fraco && temWebGL2(janela), reduzMovimento: reduz, celularFraco: fraco });
  if (modo === 'estatico') {
    secao.removeAttribute('data-quarto-previsto');
    secao.dataset.quartoModo = modo;
    doc.documentElement.removeAttribute('data-carregando');
    return nada;
  }
  secao.setAttribute('data-quarto-previsto', '');
  delete secao.dataset.quartoModo;
  return montar3d(secao, janela, modoMotion === 'movel', gsap, ScrollTrigger);
}

function montar3d(secao: HTMLElement, janela: Window, movel: boolean, gsap: Gsap, ScrollTrigger: ScrollTriggerTipo): () => void {
  const doc = secao.ownerDocument;
  const sel = <T extends HTMLElement>(s: string): T | null => secao.querySelector<T>(s);
  const todos = (s: string): HTMLElement[] => Array.from(secao.querySelectorAll<HTMLElement>(s));

  const palco = sel('[data-quarto-palco]');
  const abertura = sel('[data-quarto-abertura]');
  const palavraCaixa = sel('[data-quarto-palavra-caixa]');
  const palavraEl = sel('[data-quarto-palavra]');
  const etapas = todos('[data-quarto-etapa]');
  if (!palco || !abertura || !palavraCaixa || !palavraEl || etapas.length === 0) {
    secao.removeAttribute('data-quarto-previsto');
    secao.dataset.quartoModo = 'estatico';
    doc.documentElement.removeAttribute('data-carregando');
    return nada;
  }
  const fundos = todos('[data-quarto-camada]');
  const brilho = sel('[data-quarto-brilho]');
  const contador = sel('[data-quarto-contador]');
  const contadorNum = sel('[data-quarto-contador-num]');
  const contadorNome = sel('[data-quarto-contador-nome]');
  const contadorBarra = sel('[data-quarto-contador-barra]');
  const rolarProgresso = sel('[data-quarto-rolar-progresso]');
  const rotulosCaixa = sel('[data-quarto-rotulos]');
  const rotulos = todos('[data-quarto-rotulo]');
  const palavras = etapas.map((el) => el.dataset.palavra ?? '');

  const total = etapas.length;
  const marcos = marcosDasEtapas(total);
  const fim = marcos[total];

  // ---- Palavra gigante: letras saem por cima e as novas sobem (só transform/opacity). ----
  let trocaPalavra: ReturnType<Gsap['timeline']> | null = null;
  const letras = (palavra: string): HTMLElement[] => {
    const spans = [...palavra].map((c) => {
      const s = doc.createElement('span');
      s.textContent = c;
      return s;
    });
    palavraEl.replaceChildren(...spans);
    return spans;
  };
  const trocarPalavra = (palavra: string, animar: boolean): void => {
    trocaPalavra?.kill();
    if (!animar) {
      letras(palavra);
      return;
    }
    const antigas = Array.from(palavraEl.children);
    trocaPalavra = gsap.timeline();
    if (antigas.length) trocaPalavra.to(antigas, { yPercent: -110, opacity: 0, duration: 0.35, ease: 'power3.in', stagger: 0.02 });
    trocaPalavra.add(() => {
      gsap.fromTo(letras(palavra), { yPercent: 110, opacity: 0 }, { yPercent: 0, opacity: 1, duration: 0.8, ease: 'expo.out', stagger: 0.035 });
    });
  };

  // ---- Etapa atual: texto, paleta, contador e palavra. ----
  let atual = -2;
  let trocaPaleta: ReturnType<Gsap['delayedCall']> | null = null;
  const definirEtapa = (i: number): void => {
    if (i === atual) return;
    const anterior = atual;
    atual = i;
    // A paleta do texto troca quando o texto anterior já saiu (o fundo cruza por opacidade na linha do tempo).
    trocaPaleta?.kill();
    trocaPaleta = gsap.delayedCall(anterior >= 0 ? 0.22 : 0, () => {
      palco.dataset.quartoPaleta = String(Math.max(0, i));
    });
    etapas.forEach((el, k) => {
      if (k !== i) gsap.to(el, { autoAlpha: 0, y: -14, duration: 0.22, ease: 'power2.in', overwrite: true });
    });
    if (i >= 0) {
      gsap.fromTo(
        etapas[i],
        { autoAlpha: 0, y: 22 },
        { autoAlpha: 1, y: 0, duration: 0.7, ease: 'expo.out', delay: anterior >= 0 ? 0.22 : 0, overwrite: true },
      );
      if (contadorNum) contadorNum.textContent = String(i + 1).padStart(2, '0');
      if (contadorNome) contadorNome.textContent = palavras[i];
    }
    if (contador) gsap.to(contador, { autoAlpha: i >= 0 ? 1 : 0, duration: 0.4, overwrite: true });
    trocarPalavra(palavras[Math.max(0, i)], anterior !== -2 && Math.max(0, anterior) !== Math.max(0, i));
  };

  // ---- Linha do tempo da rolagem (scrub). A cena 3D, quando chegar, segue o mesmo tempo. ----
  let cena: Cena | null = null;
  const linha = gsap.timeline({ paused: true, defaults: { ease: 'none' } });
  linha.set({}, {}, fim);
  linha.to(abertura, { autoAlpha: 0, y: -40, duration: 0.45, ease: 'power2.in' }, 0.15);
  // Indicador "Role para montar o quarto": o trecho laranja já aparece um pouco e completa enquanto a abertura sai.
  if (rolarProgresso) linha.fromTo(rolarProgresso, { scaleX: 0.3 }, { scaleX: 1, duration: 0.5 }, 0);
  linha.fromTo(palavraCaixa, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.5, immediateRender: false }, marcos[0] - 0.2);
  if (brilho) linha.to(brilho, { autoAlpha: 0, duration: 0.6 }, marcos[1]);
  fundos.forEach((f, i) => {
    if (i > 0 && i < total) linha.fromTo(f, { opacity: 0 }, { opacity: 1, duration: 0.5, immediateRender: false }, marcos[i] - 0.05);
  });
  if (contadorBarra) linha.fromTo(contadorBarra, { scaleX: 0 }, { scaleX: 1, duration: fim - marcos[0], immediateRender: false }, marcos[0]);

  const atualizar = (): void => {
    const t = linha.time();
    definirEtapa(t < marcos[0] ? -1 : etapaDoProgresso((t - marcos[0]) / (fim - marcos[0]), total));
    cena?.definirTempo(t);
  };
  linha.eventCallback('onUpdate', atualizar);
  const gatilho = ScrollTrigger.create({ trigger: secao, start: 'top top', end: 'bottom bottom', scrub: 0.6, animation: linha });
  atualizar();

  // ---- Cena 3D: carga tardia, render só com o palco na tela. ----
  let cancelado = false;
  let visivel = true;
  const canvas = doc.createElement('canvas');
  canvas.className = 'hero__canvas';
  canvas.setAttribute('aria-hidden', 'true');
  const observador = new IntersectionObserver(([entrada]) => {
    visivel = entrada?.isIntersecting ?? true;
    cena?.ativar(visivel);
  });
  observador.observe(secao);

  const lerCor = (nome: string): string => janela.getComputedStyle(doc.documentElement).getPropertyValue(`--cm-3d-${nome}`).trim();

  const liberarCarregador = (): void => {
    doc.documentElement.removeAttribute('data-carregando');
  };

  const voltarEstatico = (): void => {
    // T084: com a tela de carregamento por cima (o normal: o teste do WebGL vem logo depois do título na tela), a
    // abertura troca de layout escondida e só reaparece no quadro seguinte, já no lugar; ninguém vê a troca.
    const coberta = doc.documentElement.hasAttribute('data-carregando');
    if (coberta) secao.style.visibility = 'hidden';
    try {
      limpar();
      secao.removeAttribute('data-quarto-previsto');
      secao.dataset.quartoModo = 'estatico';
      ScrollTrigger.refresh();
    } finally {
      // Aconteça o que for na troca, a seção nunca fica escondida.
      if (coberta) {
        doc.documentElement.setAttribute('data-carregando', '');
        janela.requestAnimationFrame(() =>
          janela.requestAnimationFrame(() => {
            secao.style.removeProperty('visibility');
            liberarCarregador();
          }),
        );
      }
    }
  };

  const listaEtapas = sel('[data-quarto-etapas]');
  const area = (): RetanguloQuarto => {
    const tela = palco.getBoundingClientRect();
    const header = doc.querySelector('[data-header]')?.getBoundingClientRect();
    const texto = listaEtapas?.getBoundingClientRect();
    const topoHeader = Math.max(0, (header?.bottom ?? 0) - tela.top);
    const rPalavra = palavraEl.getBoundingClientRect();
    const topoPalavra =
      rPalavra.height > 0
        ? rPalavra.bottom - tela.top
        : topoHeader + (tela.width >= 768 ? Math.min(120, Math.max(64, tela.height * 0.13)) : 56);
    // T090: topo do texto inferior (celular). Na abertura é o texto do Hero; nas etapas, o bloco das etapas.
    // Cruza de um para o outro enquanto a abertura sai, para o colchão não dar salto.
    const topoAbertura = abertura.getBoundingClientRect().top - tela.top;
    const topoEtapas = texto && texto.height > 0 ? texto.top - tela.top : tela.height;
    const kTexto = Math.min(1, Math.max(0, (linha.time() - 0.15) / Math.max(0.01, marcos[0] - 0.15)));
    const textoTopo = topoAbertura + (topoEtapas - topoAbertura) * kTexto;
    return areaLivreQuarto({
      largura: tela.width,
      altura: tela.height,
      textoDireita: texto ? texto.right - tela.left : 0,
      topoHeader,
      topoPalavra: Math.max(topoHeader, topoPalavra),
      textoTopo,
    });
  };

  const carregar = async (): Promise<void> => {
    // T084: antes do 3D, as fontes, o título da abertura já na tela e um momento ocioso do navegador: o trabalho
    // pesado da cena não atrasa a primeira tela.
    await doc.fonts?.ready;
    await esperarTituloNaTela(janela);
    await new Promise<void>((pronto) => {
      if (typeof janela.requestIdleCallback === 'function') janela.requestIdleCallback(() => pronto(), { timeout: 500 });
      else janela.setTimeout(pronto, 50);
    });
    if (cancelado) return;
    await esperarGpuComFolga(janela);
    if (cancelado) return;
    // Contexto WebGL primeiro: sem WebGL de verdade, o Three nem é baixado (e o catch abaixo volta ao estático).
    const contexto = prepararContextoGl(canvas, janela);
    const [gl, modulos] = await Promise.all([
      contexto,
      contexto.then((g) => (g ? Promise.all([import('three'), import('./quarto-3d-cena')]) : null)),
    ]);
    if (cancelado) {
      liberarContextoGl(gl);
      return;
    }
    if (!gl || !modulos) throw new Error('sem WebGL acelerado');
    // WebGL de verdade: o modo previsto vira o modo (mesmo layout, nada se mexe).
    secao.dataset.quartoModo = '3d';
    secao.removeAttribute('data-quarto-previsto');
    const [, modulo] = modulos;
    gsap.set(canvas, { autoAlpha: 0 });
    palco.insertBefore(canvas, palco.firstChild);
    // A montagem é assíncrona (em fatias, T084); se a abertura for desfeita no meio, a cena pronta é descartada.
    // Contexto perdido no meio (a compilação dos shaders nunca terminaria) ou montagem travada: estático.
    let limiteMontagem = 0;
    let aoPerder = (): void => {};
    const interrompida = new Promise<never>((_, rejeitar) => {
      aoPerder = () => rejeitar(new Error('contexto WebGL perdido'));
      canvas.addEventListener('webglcontextlost', aoPerder, { once: true });
      limiteMontagem = janela.setTimeout(() => rejeitar(new Error('montagem da cena sem resposta')), LIMITE_MONTAGEM_MS);
    });
    const montagem = modulo.montarCena({
      canvas,
      contexto: gl,
      gsap,
      movel,
      cor: lerCor,
      rotulos,
      rotulosCaixa,
      marcos,
      entrada: janela.scrollY < 5,
      area,
    });
    let nova: Awaited<typeof montagem>;
    try {
      nova = await Promise.race([montagem, interrompida]);
    } catch (erro) {
      // Se a montagem ainda terminar, descarta; o contexto é liberado de qualquer jeito.
      void montagem.then(
        (c) => c.destruir(),
        () => {},
      );
      liberarContextoGl(gl);
      throw erro;
    } finally {
      janela.clearTimeout(limiteMontagem);
      canvas.removeEventListener('webglcontextlost', aoPerder);
    }
    if (cancelado) {
      nova.destruir();
      liberarContextoGl(gl);
      return;
    }
    cena = nova;
    cena.definirTempo(linha.time());
    cena.ativar(visivel);
    gsap.to(canvas, { autoAlpha: 1, duration: 0.5, ease: 'power2.out' });
    // Espera 1 quadro pintado pela GPU antes de revelar a tela (evita piscada na entrada).
    janela.requestAnimationFrame(() => liberarCarregador());
  };

  // T084: sem placa de vídeo (resposta do Worker do <head>), volta ao estático já, sem esperar o load.
  void respostaDaSondaGl(janela).then((acelerado) => {
    if (acelerado === false && !cancelado) voltarEstatico();
  });

  const agendar = (): void => {
    carregar().catch(() => {
      // Sem o módulo (rede) ou sem contexto WebGL: fica a versão estática, que é completa.
      if (!cancelado) voltarEstatico();
    });
  };
  if (doc.readyState === 'complete') agendar();
  else janela.addEventListener('load', agendar, { once: true });

  function limpar(): void {
    cancelado = true;
    janela.removeEventListener('load', agendar);
    liberarCarregador();
    observador.disconnect();
    gatilho.kill();
    linha.kill();
    trocaPalavra?.kill();
    trocaPaleta?.kill();
    cena?.destruir();
    cena = null;
    canvas.remove();
    const tocados = [abertura, palavraCaixa, ...etapas, ...fundos, brilho, contador, contadorBarra, rolarProgresso, canvas].filter(
      (el): el is HTMLElement => el !== null,
    );
    gsap.killTweensOf(tocados);
    gsap.set(tocados, { clearProps: 'all' });
    palavraEl?.replaceChildren();
    delete palco?.dataset.quartoPaleta;
  }

  return limpar;
}
