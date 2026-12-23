// T082 — Cena 3D do quarto (efeito da referência aprovada, specs/referencia/main.js; DA-22). Carregado só por
// import() a partir de quarto-3d.ts, no modo 3D, depois do `load` (nunca no JS inicial). Monta o colchão em camadas
// e o quarto em volta, e expõe `definirTempo(t)`: a rolagem (linha do tempo de quarto-3d.ts) dita o tempo.
// Cores: todas vêm dos tokens --cm-3d-* de tokens.css (lidos por `cor`). gsap vem por parâmetro (Art. "só o
// motion importa gsap"). Desempenho (DA-9): pixelRatio limitado, sombra de 1024/512 px, texturas pequenas,
// render pausado fora da tela e tudo liberado em `destruir`.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { Gsap } from './motion';
import { ATRIBUTOS_GL, limitarRotuloNaTela } from './quarto-3d';

export type RetanguloQuarto = { x0: number; x1: number; y0: number; y1: number };

export type OpcoesCena = {
  canvas: HTMLCanvasElement;
  /** Contexto WebGL 2 do canvas já iniciado pela GPU (quarto-3d.ts `prepararContextoGl`, T084). Sem ele, o three cria. */
  contexto?: WebGL2RenderingContext;
  gsap: Gsap;
  /** Layout de celular (abaixo de 48rem): menos geometria, sombra menor, câmera própria. */
  movel: boolean;
  /** Valor do token `--cm-3d-<nome>` (cor CSS que o Three entende: hex). */
  cor: (nome: string) => string;
  /** Rótulos das camadas do colchão, de cima (tecido) para baixo (molas), e a caixa que os contém. */
  rotulos: HTMLElement[];
  rotulosCaixa: HTMLElement | null;
  /** Início de cada etapa na linha do tempo, mais o fim (quarto-3d.ts `marcosDasEtapas`). */
  marcos: number[];
  /** Colchão sobe na entrada (só quando a página abre no topo). */
  entrada: boolean;
  /** Área livre da tela (fora do texto das etapas e do header), em px do canvas (T087). */
  area?: () => RetanguloQuarto;
};

/** Dimensões da caixa do quarto (piso + paredes + folga mínima de moldura/peitoril). */
const QUARTO_FX = 2.8;
const QUARTO_FZ = 2.2;
const QUARTO_WH = 2.7;

/** 8 cantos do volume do quarto usados para enquadrar a câmera fora da coluna de texto (T087). */
export const CANTOS_QUARTO: readonly THREE.Vector3[] = (() => {
  const xs = [-QUARTO_FX - 0.1, QUARTO_FX + 0.05];
  const ys = [-0.28, QUARTO_WH + 0.05];
  const zs = [-QUARTO_FZ - 0.05, QUARTO_FZ + 0.05];
  const pts: THREE.Vector3[] = [];
  for (const x of xs) for (const y of ys) for (const z of zs) pts.push(new THREE.Vector3(x, y, z));
  return pts;
})();

const vEnq = new THREE.Vector3();

/**
 * Calcula a menor distância >= `rMin` e o recorte `setViewOffset(ox, oy)` para que TODOS os `pontos`
 * projetados caibam inteiros dentro de `area` (T087 — mesma técnica da maquete do frete).
 * Não aproxima mais do que `rMin`: só afasta quando a largura/altura livre pede.
 */
export function enquadrarPontosNaArea(entrada: {
  camera: THREE.PerspectiveCamera;
  pontos: readonly THREE.Vector3[];
  alvo: THREE.Vector3;
  rMin: number;
  th: number;
  ph: number;
  vw: number;
  vh: number;
  area: RetanguloQuarto;
}): { r: number; ox: number; oy: number } {
  const { camera, pontos, alvo, rMin, th, ph, vw, vh, area } = entrada;
  const larg = Math.max(40, area.x1 - area.x0);
  const alt = Math.max(40, area.y1 - area.y0);
  const cosPh = Math.cos(ph);
  const sinPh = Math.sin(ph);
  const sinTh = Math.sin(th);
  const cosTh = Math.cos(th);

  camera.clearViewOffset();

  const medirEm = (r: number): { cabe: boolean; cx: number; cy: number } => {
    camera.position.set(alvo.x + r * cosPh * sinTh, alvo.y + r * sinPh, alvo.z + r * cosPh * cosTh);
    camera.lookAt(alvo);
    camera.updateMatrixWorld();
    let x0 = Infinity;
    let x1 = -Infinity;
    let y0 = Infinity;
    let y1 = -Infinity;
    for (const p of pontos) {
      vEnq.copy(p).applyMatrix4(camera.matrixWorldInverse);
      if (vEnq.z > -camera.near) return { cabe: false, cx: 0, cy: 0 };
      vEnq.applyMatrix4(camera.projectionMatrix);
      const x = (vEnq.x * vw) / 2;
      const y = (-vEnq.y * vh) / 2;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
    return { cabe: x1 - x0 <= larg && y1 - y0 <= alt, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  };

  let m = medirEm(rMin);
  let rFinal = rMin;
  if (!m.cabe) {
    let lo = rMin;
    let hi = Math.max(rMin * 2, 60);
    for (let k = 0; k < 22; k++) {
      const meio = (lo + hi) / 2;
      if (medirEm(meio).cabe) hi = meio;
      else lo = meio;
    }
    rFinal = hi;
    m = medirEm(rFinal);
  }

  const ox = -((area.x0 + area.x1) / 2 - vw / 2 - m.cx);
  const oy = -((area.y0 + area.y1) / 2 - vh / 2 - m.cy);
  return { r: rFinal, ox, oy };
}

/* ------------------------------ Colchão: volume e transição 01 -> 02 (T090) ------------------------------ */
const COLCHAO_W = 1.58;
const COLCHAO_L = 1.98;
const ALTURA_COLCHAO = 0.357;
/** Vão entre as camadas explodidas (celular e computador). */
const vaoCamadas = (movel: boolean): number => (movel ? 0.3 : 0.27);
/** Afastamento (y) da camada `i` do colchão quando explode. */
const afastamentoCamada = (i: number, explodir: number, movel: boolean): number => explodir * i * vaoCamadas(movel) * (1 + i * 0.08);
const TOTAL_CAMADAS = 5;

/**
 * 8 cantos (coordenadas locais do colchão: origem no centro da base, y = 0 no fundo) de uma caixa que contém o
 * colchão em qualquer giro em Y (meio-lado = raio circunscrito) e as camadas afastadas pela explosão. Usado para
 * centralizar o colchão na área livre do celular (T090).
 */
export function pontosColchao(explodir: number, movel = true): THREE.Vector3[] {
  const raio = Math.hypot(COLCHAO_W / 2, COLCHAO_L / 2);
  const topo = ALTURA_COLCHAO + afastamentoCamada(TOTAL_CAMADAS - 1, Math.max(0, explodir), movel);
  const pts: THREE.Vector3[] = [];
  for (const x of [-raio, raio]) for (const y of [0, topo]) for (const z of [-raio, raio]) pts.push(new THREE.Vector3(x, y, z));
  return pts;
}

type Ponto3 = { x: number; y: number; z: number };
export type Caixa = { min: Ponto3; max: Ponto3 };

const CAMA_X = -0.4;
const CAMA_Z = -0.95;
/** Base (estrutura) da cama: laje 1.66 x 0.30 x 2.04, centro local em y 0.25 (topo em 0.40). */
const BASE_CAMA = { w: 1.66, h: 0.3, l: 2.04, y: 0.25 };
/** Onde o colchão pousa: em cima da base da cama. */
const CASA_COLCHAO = { x: CAMA_X, y: BASE_CAMA.y + BASE_CAMA.h / 2, z: CAMA_Z + 0.01 };
/** Onde a etapa 01 ("Descanso") deixa o colchão (início da transição). */
const COLCHAO_ETAPA1 = { x: 0.15, y: 1.05, z: -0.55, ry: 0.75 };
/** Altura (fundo do colchão) em que ele paira alinhado sobre a cama antes de descer: acima da cabeceira. */
const COLCHAO_PAIRANDO_Y = 1.55;
/** Duração (s da linha do tempo) da transição 01 -> 02 a partir de B[1]. */
const DURACAO_TRANSICAO = 1.35;
/** Cama e piso sobem juntos (de baixo) neste trecho da transição (s). */
const CAMA_ATRASO = 0.25;
const CAMA_DURACAO = 0.55;
const CAMA_DESVIO = { dy: -1.2, ry: 0.25 };
/** Fases do colchão (fração da transição): vai até o alto da cama e pousa. */
const COLCHAO_ALINHA_ATE = 0.5;
const COLCHAO_DESCE_DE = 0.55;

const limitar01 = (v: number): number => Math.min(1, Math.max(0, v));
const trecho = (p: number, de: number, ate: number): number => limitar01((p - de) / (ate - de));
const power2Out = (t: number): number => 1 - (1 - t) ** 2;
const power3Out = (t: number): number => 1 - (1 - t) ** 3;
const power2InOut = (t: number): number => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const power3InOut = (t: number): number => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const mistura = (a: number, b: number, k: number): number => a + (b - a) * k;

/** AABB de uma caixa w x l (planta) girada `ry` em Y, centrada em (cx, cz), de y0 a y1. */
function caixaGirada(cx: number, cz: number, y0: number, y1: number, w: number, l: number, ry: number): Caixa {
  const c = Math.abs(Math.cos(ry));
  const s = Math.abs(Math.sin(ry));
  const hx = (c * w + s * l) / 2;
  const hz = (s * w + c * l) / 2;
  return { min: { x: cx - hx, y: y0, z: cz - hz }, max: { x: cx + hx, y: y1, z: cz + hz } };
}

/**
 * Colchão FECHADO durante a transição 01 -> 02 (`p` 0..1 do tempo): primeiro sobe e se alinha acima da cama
 * (já girado reto), depois desce e pousa na base. Devolve a AABB mundial e o giro `ry` (a timeline usa os dois).
 */
export function caixaColchaoNaTransicao(p: number): Caixa & { ry: number } {
  const a = power2InOut(trecho(p, 0, COLCHAO_ALINHA_ATE));
  const sobe = power2Out(trecho(p, 0, COLCHAO_ALINHA_ATE));
  const desce = power3InOut(trecho(p, COLCHAO_DESCE_DE, 1));
  const x = mistura(COLCHAO_ETAPA1.x, CASA_COLCHAO.x, a);
  const z = mistura(COLCHAO_ETAPA1.z, CASA_COLCHAO.z, a);
  const ry = mistura(COLCHAO_ETAPA1.ry, 0, a);
  const y = mistura(mistura(COLCHAO_ETAPA1.y, COLCHAO_PAIRANDO_Y, sobe), CASA_COLCHAO.y, desce);
  return { ...caixaGirada(x, z, y, y + ALTURA_COLCHAO, COLCHAO_W, COLCHAO_L, ry), ry };
}

/**
 * Base da cama durante a transição 01 -> 02: sobe de baixo junto com o piso (nunca cai através do colchão, que
 * fica no alto até ela chegar). Devolve a AABB mundial da base, o giro `ry` e se a cama está visível.
 */
export function caixaBaseCamaNaTransicao(p: number): Caixa & { ry: number; visivel: boolean } {
  const e = power3Out(trecho(p, CAMA_ATRASO / DURACAO_TRANSICAO, (CAMA_ATRASO + CAMA_DURACAO) / DURACAO_TRANSICAO));
  const q = 1 - e;
  const cy = BASE_CAMA.y + CAMA_DESVIO.dy * q;
  const ry = CAMA_DESVIO.ry * q;
  const caixa = caixaGirada(CAMA_X, CAMA_Z, cy - BASE_CAMA.h / 2, cy + BASE_CAMA.h / 2, BASE_CAMA.w, BASE_CAMA.l, ry);
  return { ...caixa, ry, visivel: e > 0.0005 };
}

export type Cena = {
  definirTempo(t: number): void;
  ativar(ativa: boolean): void;
  destruir(): void;
};

type Desenho = (g: CanvasRenderingContext2D, w: number, h: number) => void;
type Progresso = { p: number; apply: () => void };

/** T084: tempo máximo (ms) de trabalho seguido na montagem antes de devolver a vez ao navegador. */
const FATIA_MS = 6;

/** Devolve a vez ao navegador (próxima tarefa): `scheduler.yield` onde existe, senão `setTimeout`. */
function ceder(): Promise<void> {
  const s = (globalThis as { scheduler?: { yield?: () => Promise<void> } }).scheduler;
  return typeof s?.yield === 'function' ? s.yield() : new Promise((r) => setTimeout(r, 0));
}

/**
 * Compila os shaders de todos os materiais da cena (inclusive de objetos ainda escondidos) sem travar a página:
 * `compileAsync` usa KHR_parallel_shader_compile e só resolve quando os programas estão prontos. Sem isso o
 * primeiro `render` espera a compilação parado no main thread. Vale para o estado de luzes atual da cena.
 */
async function compilarSemTravar(
  renderer: THREE.WebGLRenderer,
  cena: THREE.Scene,
  camera: THREE.Camera,
  pausa: () => Promise<void>,
): Promise<THREE.Material[]> {
  // Por partes (com as luzes da cena inteira), cada parte numa tarefa; a GPU compila todas em paralelo.
  const partes = cena.children.flatMap((c) => (c.children.length > 0 ? c.children : [c]));
  const prontos: Promise<unknown>[] = [];
  for (const parte of partes) {
    prontos.push(renderer.compileAsync(parte, camera, cena));
    await pausa();
  }
  // Sombras: o mapa de sombra desenha com um material de profundidade interno (comum e instanciado), compilado só
  // no primeiro quadro. Um equivalente (mesmos parâmetros) compilado antes deixa o programa pronto no cache; o material
  // é devolvido para ser liberado só com a cena (liberar o material apagaria o programa do cache).
  // A sombra desenha com o lado invertido (BackSide) os materiais de um lado só e com DoubleSide os de dois lados.
  const profundidade = [THREE.BackSide, THREE.DoubleSide].map((side) => new THREE.MeshDepthMaterial({ side }));
  const caixa = new THREE.BoxGeometry();
  const amostras = new THREE.Group();
  for (const m of profundidade) amostras.add(new THREE.Mesh(caixa, m), new THREE.InstancedMesh(caixa, m, 1));
  await compilarComAlvo(renderer, amostras, camera, cena);
  caixa.dispose();
  // Ler uniforms de um programa ainda compilando espera a compilação parado (0,06 a 0,13 s medidos): antes, todos prontos.
  await Promise.all(prontos);
  // O primeiro uso de cada programa ainda consulta a GPU (uniforms e atributos, uma ida e volta cada): feito aqui,
  // um programa por vez, em vez de todos juntos no primeiro quadro (e só com a GPU livre, para não esperar a fila dela).
  await esperarGpu(renderer);
  for (const programa of renderer.info.programs ?? []) {
    programa.getUniforms();
    programa.getAttributes();
    await pausa();
  }
  return profundidade;
}

/**
 * Espera (sem travar) a GPU terminar o que já foi pedido, com um fence do WebGL 2 consultado a cada 10 ms. Qualquer
 * chamada que precise de resposta da GPU (ex.: ler uniforms de um programa) faria o main thread esperar parado por
 * todo o trabalho pendente (como a filtragem do PMREM ou o envio de texturas grandes).
 */
async function esperarGpu(renderer: THREE.WebGLRenderer): Promise<void> {
  const gl = renderer.getContext();
  if (!('fenceSync' in gl)) return;
  const cerca = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
  if (!cerca) return;
  gl.flush();
  try {
    for (let i = 0; i < 300; i++) {
      const estado = gl.clientWaitSync(cerca, 0, 0);
      if (estado !== gl.TIMEOUT_EXPIRED) return;
      await new Promise((r) => setTimeout(r, 10));
    }
  } finally {
    gl.deleteSync(cerca);
  }
}

/** `compileAsync` como se desenhasse num render target (sem tone mapping, saída linear), como o PMREM e as sombras. */
async function compilarComAlvo(renderer: THREE.WebGLRenderer, obj: THREE.Object3D, camera: THREE.Camera, cena?: THREE.Scene): Promise<void> {
  const alvo = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType });
  const anterior = renderer.getRenderTarget();
  renderer.setRenderTarget(alvo);
  let pronto: Promise<unknown>;
  try {
    pronto = renderer.compileAsync(obj, camera, cena);
  } finally {
    renderer.setRenderTarget(anterior);
  }
  await pronto;
  alvo.dispose();
}

type PmremInterno = {
  _setSize?: (tamanho: number) => void;
  _getSourceTarget?: (comProfundidade?: boolean) => unknown;
  _applyPMREM?: (alvo: { texture: { mipmaps: unknown[] } }) => void;
  _ggxMaterial?: THREE.Material | null;
  _integrationMaterial?: THREE.Material | null;
};

/**
 * three 0.187: o PMREMGenerator só cria os materiais de filtro (GGX e integração) dentro do `fromScene`, que desenha
 * na hora e fica esperando a compilação deles parado no main thread (~0,25 s num PC; mais no celular). Aqui eles são
 * criados antes sem desenhar (alvo sem níveis: o laço de filtragem não roda) e compilados em paralelo; o `fromScene`
 * depois só desenha. Usa campos internos do three (versão fixa no package.json): se não existirem, não faz nada e o
 * `fromScene` segue o caminho normal (mesma imagem, só mais lento).
 */
async function preaquecerPmrem(renderer: THREE.WebGLRenderer, pmrem: THREE.PMREMGenerator, camera: THREE.Camera): Promise<void> {
  const p = pmrem as unknown as PmremInterno;
  if (typeof p._setSize !== 'function' || typeof p._getSourceTarget !== 'function' || typeof p._applyPMREM !== 'function') return;
  try {
    p._setSize(256); // tamanho padrão do fromScene: o alvo de origem criado aqui é reaproveitado por ele
    p._getSourceTarget(true);
    p._applyPMREM({ texture: { mipmaps: [] } });
  } catch {
    return;
  }
  const materiais = [p._ggxMaterial, p._integrationMaterial].filter((m): m is THREE.Material => m instanceof THREE.Material);
  if (materiais.length === 0) return;
  const caixa = new THREE.BoxGeometry(5, 5, 5);
  const grupo = new THREE.Group().add(...materiais.map((m) => new THREE.Mesh(caixa, m)));
  await compilarComAlvo(renderer, grupo, camera);
  caixa.dispose();
}

/**
 * T084 (DA-9): a montagem é dividida em fatias curtas (texturas, ambiente, materiais, geometria, shaders), cada
 * uma em sua tarefa, para não bloquear a página por segundos no celular. O resultado é o mesmo da montagem direta.
 */
export async function montarCena(o: OpcoesCena): Promise<Cena> {
  const { canvas, gsap, movel, cor } = o;
  const B = o.marcos;
  const doc = canvas.ownerDocument;
  const janela = doc.defaultView ?? window;
  const texturas: THREE.Texture[] = [];
  let inicioFatia = performance.now();
  const pausa = async (): Promise<void> => {
    if (performance.now() - inicioFatia < FATIA_MS) return;
    await ceder();
    inicioFatia = performance.now();
  };

  /* ------------------------------ Texturas geradas ------------------------------ */
  const cinza = (v: number, a = 1): string => `rgb(${v} ${v} ${v} / ${a})`;
  const comAlfa = (nome: string, a: number): string => {
    const c = new THREE.Color(cor(nome));
    const r = c.getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace);
    return `rgb(${Math.round(r.r * 255)} ${Math.round(r.g * 255)} ${Math.round(r.b * 255)} / ${a})`;
  };
  const rnd = (a: number, b: number): number => a + Math.random() * (b - a);
  let semente = 7;
  const srand = (): number => (semente = (semente * 16807) % 2147483647) / 2147483647;

  type OpcoesTextura = { srgb?: boolean; rep?: [number, number] };
  // T084: canvas 2D desenhado na CPU (willReadFrequently) e rasterizado na hora (getImageData de 1 px), dentro da
  // fatia de quem o desenha. Sem isso a rasterização de todas as texturas caía numa tarefa só (ou travava a criação
  // do contexto WebGL esperando a GPU).
  function desenharJa(g: CanvasRenderingContext2D | null, desenhar: Desenho, w: number, h: number): void {
    if (!g) return;
    desenhar(g, w, h);
    g.getImageData(0, 0, 1, 1);
  }
  function novaTela(w: number, h: number): { c: HTMLCanvasElement; g: CanvasRenderingContext2D | null } {
    const c = doc.createElement('canvas');
    c.width = w;
    c.height = h;
    return { c, g: c.getContext('2d', { willReadFrequently: true }) };
  }
  function textura(w: number, h: number, desenhar: Desenho, opcoes: OpcoesTextura = {}): THREE.CanvasTexture {
    const { c, g } = novaTela(w, h);
    desenharJa(g, desenhar, w, h);
    return texturaDoCanvas(c, opcoes);
  }
  /** Textura grande desenhada em partes (na ordem), uma fatia por parte: mesmo resultado de desenhar tudo de uma vez. */
  async function texturaEmPartes(w: number, h: number, partes: Desenho[], opcoes: OpcoesTextura = {}): Promise<THREE.CanvasTexture> {
    const { c, g } = novaTela(w, h);
    for (const parte of partes) {
      await pausa();
      desenharJa(g, parte, w, h);
    }
    return texturaDoCanvas(c, opcoes);
  }
  function texturaDoCanvas(c: HTMLCanvasElement, { srgb = true, rep = [1, 1] }: OpcoesTextura = {}): THREE.CanvasTexture {
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rep[0], rep[1]);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    texturas.push(t);
    return t;
  }

  function trama(g: CanvasRenderingContext2D, w: number, h: number, amp: number, cel = 2): void {
    const img = g.createImageData(w, h);
    const d = img.data;
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const sobre = (Math.floor(x / cel) + Math.floor(y / cel)) & 1;
        const fx = (x % cel) / cel;
        const fy = (y % cel) / cel;
        const perfil = sobre ? Math.sin(fy * Math.PI) : Math.sin(fx * Math.PI);
        const v = 128 + (perfil * 0.6 + (Math.random() - 0.5) * 0.5 + (sobre ? 0.15 : -0.15)) * amp;
        const i = (y * w + x) * 4;
        d[i] = d[i + 1] = d[i + 2] = v;
        d[i + 3] = 255;
      }
    g.putImageData(img, 0, 0);
  }
  await pausa();
  const relevoTrama = textura(128, 128, (g, w, h) => trama(g, w, h, 90), { srgb: false, rep: [10, 10] });
  await pausa();
  const relevoFino = textura(128, 128, (g, w, h) => trama(g, w, h, 70, 1), { srgb: false, rep: [6, 6] });

  await pausa();
  const relevoMatelasse = textura(
    512,
    512,
    (g, w, h) => {
      g.fillStyle = cinza(255);
      g.fillRect(0, 0, w, h);
      const n = 9;
      const s = w / n;
      // T084: as linhas e os botões vão num caminho só cada (um desfoque por grupo, não um por traço): o desfoque
      // por traço custava ~0,5 s de CPU no celular. Os botões não se tocam (mesma imagem); nas linhas só muda o
      // halo exatamente onde duas se cruzam.
      g.filter = 'blur(5px)';
      g.strokeStyle = cinza(0);
      g.lineWidth = 7;
      g.beginPath();
      for (let i = -n; i <= 2 * n; i++) {
        g.moveTo(i * s, 0);
        g.lineTo(i * s + h, h);
        g.moveTo(i * s, 0);
        g.lineTo(i * s - h, h);
      }
      g.stroke();
      g.filter = 'blur(2px)';
      g.fillStyle = cinza(0);
      g.beginPath();
      for (let i = 0; i <= n; i++)
        for (let j = 0; j <= n; j++) {
          g.moveTo(i * s + 4, j * s);
          g.arc(i * s, j * s, 4, 0, 7);
        }
      g.fill();
      g.filter = 'none';
    },
    { srgb: false },
  );

  await pausa();
  const relevoEspuma = textura(
    256,
    256,
    (g, w, h) => {
      g.fillStyle = cinza(187);
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 1400; i++) {
        g.fillStyle = cinza(0, rnd(0.15, 0.5));
        g.beginPath();
        g.arc(rnd(0, w), rnd(0, h), rnd(0.4, 1.4), 0, 7);
        g.fill();
      }
    },
    { srgb: false, rep: [4, 4] },
  );

  function madeira(base: string, escuro: string, claro: string): Desenho {
    return (g, w, h) => {
      g.fillStyle = cor(base);
      g.fillRect(0, 0, w, h);
      const corEscura = cor(escuro);
      const corClara = cor(claro);
      for (let i = 0; i < 160; i++) {
        const y = srand() * h;
        const amp = 2 + srand() * 7;
        const f = 0.004 + srand() * 0.012;
        const fase = srand() * 9;
        g.strokeStyle = srand() < 0.5 ? corEscura : corClara;
        g.globalAlpha = 0.05 + srand() * 0.22;
        g.lineWidth = 0.4 + srand() * 1.4;
        g.beginPath();
        for (let x = 0; x <= w; x += 6) g.lineTo(x, y + Math.sin(x * f + fase) * amp + Math.sin(x * f * 3.1) * amp * 0.3);
        g.stroke();
      }
      g.globalAlpha = 1;
    };
  }
  await pausa();
  const texNogueira = textura(512, 256, madeira('nogueira', 'nogueira-escura', 'nogueira-clara'));
  await pausa();
  const texCarvalho = textura(512, 256, madeira('carvalho', 'carvalho-escuro', 'carvalho-claro'));

  await pausa();
  // Piso (a maior textura): desenhado em faixas de tábuas, na mesma ordem (o sorteio `srand` segue a mesma sequência).
  const LINHAS_PISO = 26;
  const faixaPiso = (r0: number, r1: number): Desenho => (g, w, h) => {
    const rh = h / LINHAS_PISO;
    const base = cor('piso');
    const veioEscuro = cor('piso-veio-escuro');
    const veioClaro = cor('piso-veio-claro');
    const junta = cor('piso-junta');
    for (let r = r0; r < r1; r++) {
      let x = -srand() * 300;
      while (x < w) {
        const len = 190 + srand() * 310;
        g.save();
        g.beginPath();
        g.rect(x, r * rh, len, rh);
        g.clip();
        g.fillStyle = base;
        g.fillRect(x, r * rh, len, rh);
        // Tom de cada tábua: claro ou escuro por cima, por transparência.
        const tom = srand() - 0.5;
        g.globalAlpha = Math.abs(tom) * 0.35;
        g.fillStyle = tom < 0 ? junta : veioClaro;
        g.fillRect(x, r * rh, len, rh);
        for (let i = 0; i < 24; i++) {
          const y = r * rh + srand() * rh;
          const amp = 0.5 + srand() * 2.5;
          const f = 0.006 + srand() * 0.02;
          const fase = srand() * 9;
          g.strokeStyle = srand() < 0.6 ? veioEscuro : veioClaro;
          g.globalAlpha = 0.06 + srand() * 0.2;
          g.lineWidth = 0.5 + srand() * 1.2;
          g.beginPath();
          for (let xx = x; xx <= x + len; xx += 8) g.lineTo(xx, y + Math.sin(xx * f + fase) * amp);
          g.stroke();
        }
        g.restore();
        g.globalAlpha = 0.55;
        g.fillStyle = junta;
        g.fillRect(x, r * rh, 2, rh);
        g.globalAlpha = 1;
        x += len;
      }
      g.globalAlpha = 0.5;
      g.fillStyle = junta;
      g.fillRect(0, r * rh, w, 2);
      g.globalAlpha = 1;
    }
  };
  const texPiso = await texturaEmPartes(
    1024,
    1024,
    [0, 4, 8, 12, 16, 20, 24].map((r0) => faixaPiso(r0, Math.min(LINHAS_PISO, r0 + 4))),
  );
  await pausa();
  const asperezaPiso = textura(
    256,
    256,
    (g, w, h) => {
      g.fillStyle = cinza(154);
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 800; i++) {
        g.fillStyle = cinza(255, rnd(0, 0.08));
        g.fillRect(rnd(0, w), rnd(0, h), rnd(5, 40), 1);
      }
    },
    { srgb: false, rep: [3, 3] },
  );

  await pausa();
  const texReboco = textura(
    256,
    256,
    (g, w, h) => {
      g.fillStyle = cor('reboco');
      g.fillRect(0, 0, w, h);
      const mancha = comAlfa('reboco-mancha', 0.016);
      const luz = cinza(255, 0.025);
      for (let i = 0; i < 2500; i++) {
        g.fillStyle = Math.random() < 0.5 ? mancha : luz;
        g.beginPath();
        g.arc(rnd(0, w), rnd(0, h), rnd(1, 4.5), 0, 7);
        g.fill();
      }
    },
    { rep: [3, 2] },
  );

  await pausa();
  const texTapete = textura(512, 512, (g, w, h) => {
    g.fillStyle = cor('tapete');
    g.fillRect(0, 0, w, h);
    const fio = comAlfa('tapete-fio', 0.06);
    const luz = cinza(255, 0.08);
    for (let i = 0; i < 16000; i++) {
      g.fillStyle = Math.random() < 0.5 ? fio : luz;
      g.fillRect(rnd(0, w), rnd(0, h), rnd(0.5, 1.5), rnd(1.5, 4));
    }
    const k = w / 1024;
    g.strokeStyle = cor('tapete-borda');
    g.lineWidth = 34 * k;
    g.strokeRect(60 * k, 60 * k, w - 120 * k, h - 120 * k);
    g.strokeStyle = cor('tapete-friso');
    g.lineWidth = 6 * k;
    g.strokeRect(104 * k, 104 * k, w - 208 * k, h - 208 * k);
    g.strokeStyle = comAlfa('tapete-borda', 0.35);
    g.lineWidth = 3 * k;
    for (let i = 0; i < 9; i++) {
      g.beginPath();
      g.moveTo(160 * k, (180 + i * 85) * k);
      for (let x = 160 * k; x <= w - 160 * k; x += 40 * k) g.lineTo(x, (180 + i * 85) * k + (Math.round(x / (40 * k)) % 2 ? 14 : -14) * k);
      g.stroke();
    }
  });

  await pausa();
  const texQuadro = textura(256, 320, (g, w, h) => {
    g.fillStyle = cor('quadro-fundo');
    g.fillRect(0, 0, w, h);
    g.fillStyle = cor('quadro-sol');
    g.beginPath();
    g.arc(w * 0.58, h * 0.52, w * 0.3, Math.PI, 0);
    g.fill();
    g.fillStyle = cor('quadro-morro');
    g.fillRect(w * 0.12, h * 0.52, w * 0.76, h * 0.3);
    g.fillStyle = cor('quadro-detalhe');
    g.beginPath();
    g.arc(w * 0.3, h * 0.82, w * 0.16, Math.PI, 0);
    g.fill();
    g.fillStyle = cor('quadro-linha');
    g.fillRect(w * 0.12, h * 0.22, w * 0.2, h * 0.04);
  });

  await pausa();
  const texSombra = textura(128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, cinza(0, 1));
    gr.addColorStop(0.55, cinza(0, 0.55));
    gr.addColorStop(1, cinza(0, 0));
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });

  await pausa();
  const texHalo = textura(128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, comAlfa('halo', 1));
    gr.addColorStop(0.25, comAlfa('luz-luminaria', 0.45));
    gr.addColorStop(1, comAlfa('luz-contra', 0));
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });

  /* ------------------------------ Renderer, cena, luzes ------------------------------ */
  const renderer = new THREE.WebGLRenderer({ canvas, context: o.contexto, ...ATRIBUTOS_GL });
  renderer.setPixelRatio(Math.min(janela.devicePixelRatio || 1, movel ? 1.5 : 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.shadowMap.enabled = true;
  // three 0.187 troca PCFSoft por PCF no primeiro render (PCFSoft foi removido); já começa em PCF (mesma imagem) para os
  // shaders pré-compilados valerem no primeiro quadro (T084).
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(0x000000, 0);
  await pausa();

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const ambiente = new RoomEnvironment();
  await pausa();
  // Shaders do ambiente e dos filtros do PMREM compilados antes, em paralelo (sem travar), no mesmo estado em que o
  // PMREM os usa (render target ligado). Assim o `fromScene` só desenha.
  await compilarComAlvo(renderer, ambiente, camera);
  await preaquecerPmrem(renderer, pmrem, camera);
  await ceder();
  inicioFatia = performance.now();
  const envAlvo = pmrem.fromScene(ambiente, 0.04);
  scene.environment = envAlvo.texture;
  await esperarGpu(renderer);
  inicioFatia = performance.now();

  const C = (nome: string): THREE.Color => new THREE.Color(cor(nome));
  const hemi = new THREE.HemisphereLight(C('luz-ceu'), C('luz-chao'), 0.55);
  scene.add(hemi);
  const sol = new THREE.DirectionalLight(C('luz-sol'), 3.4);
  sol.position.set(-7.5, 6.2, 1.4);
  sol.target.position.set(0, 0.3, -0.9);
  sol.castShadow = true;
  sol.shadow.mapSize.set(movel ? 512 : 1024, movel ? 512 : 1024);
  Object.assign(sol.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 1, far: 22 });
  sol.shadow.bias = -0.0004;
  sol.shadow.normalBias = 0.025;
  scene.add(sol, sol.target);
  const frente = new THREE.DirectionalLight(C('luz-frente'), 1.1);
  frente.position.set(5, 6, 6);
  scene.add(frente);
  const contra = new THREE.DirectionalLight(C('luz-contra'), 2.2);
  contra.position.set(2, 3, -7);
  scene.add(contra);

  /* ------------------------------ Materiais ------------------------------ */
  const mats: (THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial)[] = [];
  const padrao = (p: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => {
    const m = new THREE.MeshStandardMaterial(p);
    mats.push(m);
    return m;
  };
  const fisico = (p: THREE.MeshPhysicalMaterialParameters): THREE.MeshPhysicalMaterial => {
    const m = new THREE.MeshPhysicalMaterial(p);
    mats.push(m);
    return m;
  };
  const tecido = (nome: string, extra: THREE.MeshPhysicalMaterialParameters = {}): THREE.MeshPhysicalMaterial =>
    fisico({
      color: C(nome),
      roughness: 0.92,
      sheen: 1,
      sheenRoughness: 0.55,
      sheenColor: C(nome).lerp(C('brilho-tecido'), 0.35),
      bumpMap: relevoTrama,
      bumpScale: 1.2,
      ...extra,
    });
  const veludo = (nome: string): THREE.MeshPhysicalMaterial =>
    fisico({
      color: C(nome),
      roughness: 0.75,
      sheen: 1,
      sheenRoughness: 0.32,
      sheenColor: C(nome).lerp(C('brilho-veludo'), 0.5),
      bumpMap: relevoFino,
      bumpScale: 0.6,
    });

  const mat = {
    tecido: tecido('tecido', { bumpMap: relevoMatelasse, bumpScale: 4 }),
    pillowTop: tecido('pillow-top', { bumpMap: relevoMatelasse, bumpScale: 2 }),
    conforto: padrao({ color: C('conforto'), roughness: 0.95, bumpMap: relevoEspuma, bumpScale: 2 }),
    espuma: padrao({ color: C('espuma'), roughness: 0.95, bumpMap: relevoEspuma, bumpScale: 2 }),
    espumaBase: padrao({ color: C('espuma-base'), roughness: 0.9, bumpMap: relevoEspuma, bumpScale: 1 }),
    aco: padrao({ color: C('aco'), metalness: 1, roughness: 0.32 }),
    faixa: tecido('faixa', { transparent: true }),
    vivo: tecido('vivo', { transparent: true }),
    estofado: tecido('estofado'),
    cabeceira: veludo('cabeceira'),
    nogueira: padrao({ color: 0xffffff, map: texNogueira, roughness: 0.55 }),
    carvalho: padrao({ color: 0xffffff, map: texCarvalho, roughness: 0.6 }),
    laca: fisico({ color: C('laca'), roughness: 0.42, clearcoat: 0.4, clearcoatRoughness: 0.4 }),
    latao: padrao({ color: C('latao'), metalness: 1, roughness: 0.28 }),
    piso: padrao({ color: 0xffffff, map: texPiso, roughness: 0.62, roughnessMap: asperezaPiso }),
    basePiso: padrao({ color: C('base-piso'), roughness: 0.85 }),
    parede: padrao({ color: 0xffffff, map: texReboco, roughness: 0.95 }),
    paredeCorte: padrao({ color: C('parede-corte'), roughness: 0.9 }),
    moldura: padrao({ color: C('moldura'), roughness: 0.6 }),
    vidro: padrao({ color: 0x000000, roughness: 0.1, metalness: 0, emissive: C('janela-dia'), emissiveIntensity: 1 }),
    edredom: tecido('edredom'),
    travesseiro: tecido('travesseiro'),
    manta: tecido('manta', { bumpMap: relevoFino, bumpScale: 3 }),
    veludo: veludo('veludo'),
    almofada: veludo('almofada'),
    tapete: fisico({
      color: 0xffffff,
      map: texTapete,
      roughness: 1,
      sheen: 0.6,
      sheenColor: C('brilho-tapete'),
      sheenRoughness: 0.8,
      bumpMap: relevoFino,
      bumpScale: 3,
    }),
    ceramica: fisico({ color: C('ceramica'), roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.15 }),
    cupula: fisico({
      color: C('cupula'),
      roughness: 0.9,
      side: THREE.DoubleSide,
      emissive: C('cupula-acesa'),
      emissiveIntensity: 0,
      sheen: 0.5,
      sheenColor: C('brilho-tecido'),
    }),
    lampada: padrao({ color: C('lampada'), emissive: C('lampada-acesa'), emissiveIntensity: 0 }),
    livro1: padrao({ color: C('livro-1'), roughness: 0.7 }),
    livro2: padrao({ color: C('livro-2'), roughness: 0.7 }),
    livro3: padrao({ color: C('livro-3'), roughness: 0.8 }),
    vaso: fisico({ color: C('vaso'), roughness: 0.45, clearcoat: 0.6 }),
    quadro: padrao({ map: texQuadro, roughness: 0.9 }),
  };
  const matSombra = new THREE.MeshBasicMaterial({ map: texSombra, transparent: true, depthWrite: false, color: C('sombra'), opacity: 0.55 });
  const extras: THREE.Material[] = [matSombra];

  await pausa();
  /* ------------------------------ Geometria ------------------------------ */
  const RB = (w: number, h: number, d: number, r = 0.02, s = 3): RoundedBoxGeometry =>
    new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));
  function malha(geo: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], { cast = true, recv = true } = {}): THREE.Mesh {
    const obj = new THREE.Mesh(geo, m);
    obj.castShadow = cast;
    obj.receiveShadow = recv;
    return obj;
  }
  function estufar<G extends THREE.BufferGeometry>(geo: G, amt: number, eixo: 'y' | 'z' = 'y'): G {
    geo.computeBoundingBox();
    const bb = geo.boundingBox ?? new THREE.Box3();
    const p = geo.attributes.position as THREE.BufferAttribute;
    const hx = (bb.max.x - bb.min.x) / 2;
    const hz = (bb.max.z - bb.min.z) / 2;
    const hy = (bb.max.y - bb.min.y) / 2;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      if (eixo === 'y') p.setY(i, y * (1 - amt * Math.max(Math.abs(x) / hx, Math.abs(z) / hz) ** 2.4));
      else p.setZ(i, z * (1 - amt * Math.max(Math.abs(x) / hx, Math.abs(y) / hy) ** 2.4));
    }
    geo.computeVertexNormals();
    return geo;
  }
  function sombra(w: number, d: number, op = 0.55): THREE.Mesh {
    const m = matSombra.clone();
    m.opacity = op;
    extras.push(m);
    const obj = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m);
    obj.rotation.x = -Math.PI / 2;
    obj.position.y = 0.004;
    obj.renderOrder = 1;
    return obj;
  }

  await pausa();
  /* ------------------------------ Colchão em camadas ------------------------------ */
  const W = COLCHAO_W;
  const L = COLCHAO_L;
  const colchao = new THREE.Group();
  scene.add(colchao);
  const camadas: THREE.Group[] = [];
  function camada(obj: THREE.Object3D, y0: number, h: number): void {
    const g = new THREE.Group();
    g.add(obj);
    g.userData.base = y0 + h / 2;
    g.position.y = y0 + h / 2;
    colchao.add(g);
    camadas.push(g);
  }
  {
    const molas = new THREE.Group();
    const placa = malha(RB(W, 0.03, L, 0.012), mat.espumaBase);
    placa.position.y = -0.075;
    molas.add(placa);
    const pts: THREE.Vector3[] = [];
    const voltas = 6;
    const H = 0.14;
    const R = 0.03;
    for (let i = 0; i <= 160; i++) {
      const t = i / 160;
      const r = R * (t < 0.08 || t > 0.92 ? 0.85 : 1);
      pts.push(new THREE.Vector3(Math.cos(t * voltas * Math.PI * 2) * r, t * H, Math.sin(t * voltas * Math.PI * 2) * r));
    }
    const geoMola = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), movel ? 72 : 110, 0.0032, 4, false);
    const sp = movel ? 0.11 : 0.088;
    const nx = Math.floor((W - 0.04) / sp);
    const nz = Math.floor((L - 0.04) / sp);
    const inst = new THREE.InstancedMesh(geoMola, mat.aco, nx * nz);
    inst.castShadow = true;
    inst.receiveShadow = true;
    const m4 = new THREE.Matrix4();
    let k = 0;
    for (let i = 0; i < nx; i++)
      for (let j = 0; j < nz; j++) {
        m4.makeTranslation(-((nx - 1) * sp) / 2 + i * sp, -0.06, -((nz - 1) * sp) / 2 + j * sp);
        inst.setMatrixAt(k++, m4);
      }
    molas.add(inst);
    camada(molas, 0, 0.18);
  }
  camada(malha(RB(W, 0.05, L, 0.02), mat.espuma), 0.18, 0.05);
  camada(malha(RB(W, 0.04, L, 0.018), mat.conforto), 0.23, 0.04);
  camada(malha(estufar(RB(W, 0.065, L, 0.03, 5), 0.35), mat.pillowTop), 0.27, 0.065);
  camada(malha(estufar(RB(W + 0.006, 0.022, L + 0.006, 0.01, 5), 0.3), mat.tecido), 0.335, 0.022);
  const faixa = new THREE.Group();
  faixa.add(malha(RB(W + 0.012, 0.272, L + 0.012, 0.03), mat.faixa));
  const vivo1 = malha(RB(W + 0.022, 0.014, L + 0.022, 0.007), mat.vivo);
  vivo1.position.y = 0.136;
  faixa.add(vivo1);
  const vivo2 = vivo1.clone();
  vivo2.position.y = -0.133;
  faixa.add(vivo2);
  faixa.position.y = 0.136;
  colchao.add(faixa);

  await pausa();
  /* ------------------------------ Quarto ------------------------------ */
  const quarto = new THREE.Group();
  scene.add(quarto);
  const FX = QUARTO_FX;
  const FZ = QUARTO_FZ;
  const WH = QUARTO_WH;
  const WT = 0.15;
  const camaX = CAMA_X;
  const camaZ = CAMA_Z;

  const piso = new THREE.Group();
  quarto.add(piso);
  {
    const laje = malha(RB(FX * 2, 0.28, FZ * 2, 0.02), mat.basePiso);
    laje.position.y = -0.14;
    piso.add(laje);
    const topo = malha(new THREE.PlaneGeometry(FX * 2 - 0.02, FZ * 2 - 0.02), mat.piso, { cast: false });
    topo.rotation.x = -Math.PI / 2;
    topo.position.y = 0.001;
    piso.add(topo);
  }
  const paredeFundo = new THREE.Group();
  paredeFundo.position.set(0, 0, -FZ);
  quarto.add(paredeFundo);
  {
    const c = mat.paredeCorte;
    const w = malha(new THREE.BoxGeometry(FX * 2, WH, WT), [c, c, c, c, mat.parede, c]);
    w.position.set(0, WH / 2, WT / 2);
    paredeFundo.add(w);
    const rodape = malha(RB(FX * 2 - WT, 0.09, 0.02, 0.004), mat.moldura);
    rodape.position.set(WT / 2, 0.045, WT + 0.01);
    paredeFundo.add(rodape);
  }
  const paredeEsq = new THREE.Group();
  paredeEsq.position.set(-FX, 0, 0);
  quarto.add(paredeEsq);
  const JAN = { z0: -1.05, z1: 0.25, y0: 0.85, y1: 2.25 };
  {
    const c = mat.paredeCorte;
    const wm = [mat.parede, c, c, c, c, c];
    const pedaco = (z0: number, z1: number, y0: number, y1: number): void => {
      const m = malha(new THREE.BoxGeometry(WT, y1 - y0, z1 - z0), wm);
      m.position.set(WT / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      paredeEsq.add(m);
    };
    pedaco(-FZ, JAN.z0, 0, WH);
    pedaco(JAN.z1, FZ, 0, WH);
    pedaco(JAN.z0, JAN.z1, 0, JAN.y0);
    pedaco(JAN.z0, JAN.z1, JAN.y1, WH);
    const rodape = malha(RB(0.02, 0.09, FZ * 2 - WT, 0.004), mat.moldura);
    rodape.position.set(WT + 0.01, 0.045, WT / 2);
    paredeEsq.add(rodape);
  }
  const janelaObj = new THREE.Group();
  janelaObj.position.set(-FX + WT / 2, 0, 0);
  quarto.add(janelaObj);
  {
    const zc = (JAN.z0 + JAN.z1) / 2;
    const yc = (JAN.y0 + JAN.y1) / 2;
    const ww = JAN.z1 - JAN.z0;
    const wh = JAN.y1 - JAN.y0;
    const t = 0.05;
    const barra = (w: number, h: number, d: number, y: number, z: number): void => {
      const m = malha(new THREE.BoxGeometry(d, h, w), mat.moldura);
      m.position.set(0, y, z);
      janelaObj.add(m);
    };
    barra(ww, t, WT + 0.02, JAN.y0 + t / 2, zc);
    barra(ww, t, WT + 0.02, JAN.y1 - t / 2, zc);
    barra(t, wh, WT + 0.02, yc, JAN.z0 + t / 2);
    barra(t, wh, WT + 0.02, yc, JAN.z1 - t / 2);
    barra(0.03, wh, 0.05, yc, zc);
    barra(ww, 0.03, 0.05, yc + 0.18, zc);
    const peitoril = malha(RB(0.22, 0.035, ww + 0.12, 0.008), mat.moldura);
    peitoril.position.set(WT / 2 + 0.05, JAN.y0 - 0.01, zc);
    janelaObj.add(peitoril);
    const vidro = malha(new THREE.PlaneGeometry(ww, wh), mat.vidro, { cast: false, recv: false });
    vidro.rotation.y = Math.PI / 2;
    vidro.position.set(0, yc, zc);
    janelaObj.add(vidro);
  }

  await pausa();
  // Feixe de luz da janela (volume aditivo).
  const feixe = (() => {
    const d = new THREE.Vector3().subVectors(sol.position, sol.target.position).normalize();
    const x = -FX + WT + 0.01;
    const P = [
      [JAN.z0, JAN.y0],
      [JAN.z1, JAN.y0],
      [JAN.z1, JAN.y1],
      [JAN.z0, JAN.y1],
    ].map(([z, y]) => new THREE.Vector3(x, y, z));
    const Q = P.map((p) => p.clone().addScaledVector(d, -(p.y / d.y)));
    const c = C('feixe');
    const pos: number[] = [];
    const col: number[] = [];
    const pôr = (v: THREE.Vector3, a: number): void => {
      pos.push(v.x, v.y, v.z);
      col.push(c.r, c.g, c.b, a);
    };
    for (let i = 0; i < 4; i++) {
      const a = P[i];
      const b = P[(i + 1) % 4];
      const a2 = Q[i];
      const b2 = Q[(i + 1) % 4];
      pôr(a, 0.075);
      pôr(b, 0.075);
      pôr(b2, 0);
      pôr(a, 0.075);
      pôr(b2, 0);
      pôr(a2, 0);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4));
    const m = new THREE.MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      opacity: 0,
    });
    extras.push(m);
    const obj = new THREE.Mesh(g, m);
    obj.renderOrder = 5;
    obj.visible = false;
    quarto.add(obj);
    return obj;
  })();

  await pausa();
  // Cama (base + cabeceira).
  const cama = new THREE.Group();
  cama.position.set(camaX, 0, camaZ);
  quarto.add(cama);
  {
    const base = malha(RB(BASE_CAMA.w, BASE_CAMA.h, BASE_CAMA.l, 0.035), mat.estofado);
    base.position.y = BASE_CAMA.y;
    cama.add(base);
    const geoPe = new THREE.CylinderGeometry(0.025, 0.018, 0.1, 12);
    for (const [x, z] of [
      [-0.74, -0.93],
      [0.74, -0.93],
      [-0.74, 0.93],
      [0.74, 0.93],
    ]) {
      const pe = malha(geoPe, mat.nogueira);
      pe.position.set(x, 0.05, z);
      cama.add(pe);
    }
    const cab = new THREE.Group();
    cab.position.set(0, 0, -1.04);
    cama.add(cab);
    const fundo = malha(RB(1.96, 1.28, 0.07, 0.03), mat.estofado);
    fundo.position.set(0, 0.74, -0.03);
    cab.add(fundo);
    const n = 7;
    const cw = 1.9 / n;
    const geoGomo = estufar(RB(cw - 0.012, 0.96, 0.11, 0.05, 5), 0.28, 'z');
    for (let i = 0; i < n; i++) {
      const gomo = malha(geoGomo, mat.cabeceira);
      gomo.position.set(-0.95 + cw / 2 + i * cw, 0.86, 0.035);
      cab.add(gomo);
    }
    const s = sombra(2.5, 2.9, 0.6);
    s.position.z = -0.05;
    cama.add(s);
  }

  await pausa();
  // Roupa de cama.
  const roupa = new THREE.Group();
  roupa.position.set(camaX, CASA_COLCHAO.y + ALTURA_COLCHAO, camaZ);
  quarto.add(roupa);
  const edredom = new THREE.Group();
  roupa.add(edredom);
  {
    const topo = malha(estufar(RB(1.74, 0.07, 1.42, 0.035, 5), 0.25), mat.edredom);
    topo.position.set(0, 0.03, 0.29);
    edredom.add(topo);
    for (const s of [-1, 1]) {
      const lado = malha(RB(0.035, 0.36, 1.42, 0.015), mat.edredom);
      lado.position.set(s * 0.86, -0.15, 0.29);
      lado.rotation.z = s * 0.06;
      edredom.add(lado);
    }
    const pe = malha(RB(1.74, 0.36, 0.035, 0.015), mat.edredom);
    pe.position.set(0, -0.15, 1.0);
    pe.rotation.x = -0.06;
    edredom.add(pe);
    const dobra = malha(RB(1.76, 0.09, 0.22, 0.045, 5), mat.edredom);
    dobra.position.set(0, 0.06, -0.39);
    edredom.add(dobra);
  }
  const manta = new THREE.Group();
  roupa.add(manta);
  {
    const t = malha(RB(1.8, 0.035, 0.5, 0.015), mat.manta);
    t.position.set(0, 0.085, 0.66);
    manta.add(t);
    for (const s of [-1, 1]) {
      const lado = malha(RB(0.03, 0.42, 0.5, 0.012), mat.manta);
      lado.position.set(s * 0.9, -0.12, 0.66);
      lado.rotation.z = s * 0.05;
      manta.add(lado);
    }
  }
  const travesseiros: THREE.Mesh[] = [];
  {
    const geo = estufar(RB(0.74, 0.26, 0.5, 0.11, 6), 0.6);
    for (const x of [-0.39, 0.39]) {
      const p = malha(geo, mat.travesseiro);
      p.position.set(x, 0.13, -0.74);
      p.rotation.x = -0.55;
      roupa.add(p);
      travesseiros.push(p);
    }
    const lombar = malha(estufar(RB(0.56, 0.15, 0.3, 0.07, 5), 0.5), mat.almofada);
    lombar.position.set(0.05, 0.12, -0.5);
    lombar.rotation.x = -0.35;
    lombar.rotation.y = 0.06;
    roupa.add(lombar);
    travesseiros.push(lombar);
  }

  await pausa();
  // Tapete (desenrola).
  const tapeteW = 3.0;
  const tapeteD = 2.3;
  const tapetePivo = new THREE.Group();
  tapetePivo.position.set(camaX - tapeteW / 2, 0.005, camaZ + 0.55);
  quarto.add(tapetePivo);
  const tapete = malha(RB(tapeteW, 0.016, tapeteD, 0.006), mat.tapete, { cast: false });
  tapete.geometry.translate(tapeteW / 2, 0.008, 0);
  tapetePivo.add(tapete);
  const rolo = malha(new THREE.CylinderGeometry(1, 1, tapeteD, 24), mat.tapete);
  rolo.rotation.x = Math.PI / 2;
  quarto.add(rolo);

  await pausa();
  // Quadro.
  const quadro = new THREE.Group();
  quadro.position.set(camaX, 1.98, -FZ + WT + 0.025);
  quarto.add(quadro);
  {
    quadro.add(malha(RB(0.84, 1.04, 0.04, 0.008), mat.nogueira));
    const tela = malha(new THREE.PlaneGeometry(0.72, 0.92), mat.quadro, { cast: false });
    tela.position.z = 0.021;
    quadro.add(tela);
  }

  await pausa();
  // Banco nos pés da cama.
  const banco = new THREE.Group();
  banco.position.set(camaX, 0, camaZ + 1.42);
  quarto.add(banco);
  {
    const assento = malha(estufar(RB(1.3, 0.14, 0.42, 0.06, 5), 0.3), mat.veludo);
    assento.position.y = 0.4;
    banco.add(assento);
    const geoPe = new THREE.CylinderGeometry(0.02, 0.014, 0.34, 10);
    for (const [x, z] of [
      [-0.58, -0.16],
      [0.58, -0.16],
      [-0.58, 0.16],
      [0.58, 0.16],
    ]) {
      const pe = malha(geoPe, mat.nogueira);
      pe.position.set(x, 0.17, z);
      banco.add(pe);
    }
    banco.add(sombra(1.6, 0.7, 0.5));
  }

  await pausa();
  // Criados-mudos.
  function criadoMudo(x: number): THREE.Group {
    const g = new THREE.Group();
    g.position.set(x, 0, -1.78);
    quarto.add(g);
    const corpo = malha(RB(0.52, 0.42, 0.42, 0.014), mat.nogueira);
    corpo.position.y = 0.33;
    g.add(corpo);
    for (const y of [0.235, 0.425]) {
      const gaveta = malha(RB(0.48, 0.17, 0.02, 0.006), mat.carvalho);
      gaveta.position.set(0, y, 0.215);
      g.add(gaveta);
      const puxador = malha(new THREE.SphereGeometry(0.014, 12, 8), mat.latao);
      puxador.position.set(0, y, 0.232);
      g.add(puxador);
    }
    const geoPe = new THREE.CylinderGeometry(0.016, 0.01, 0.12, 10);
    for (const [lx, lz] of [
      [-0.22, -0.17],
      [0.22, -0.17],
      [-0.22, 0.17],
      [0.22, 0.17],
    ]) {
      const pe = malha(geoPe, mat.nogueira);
      pe.position.set(lx, 0.06, lz);
      g.add(pe);
    }
    g.add(sombra(0.8, 0.7, 0.55));
    return g;
  }
  const criadoEsq = criadoMudo(camaX - 1.19);
  const criadoDir = criadoMudo(camaX + 1.19);
  const TOPO_CRIADO = 0.54;

  await pausa();
  // Livros e vaso no criado-mudo esquerdo.
  const enfeites = new THREE.Group();
  enfeites.position.set(camaX - 1.19, TOPO_CRIADO, -1.78);
  quarto.add(enfeites);
  {
    const livros: [number, number, number, THREE.Material, number, number][] = [
      [0.3, 0.04, 0.22, mat.livro1, 0.02, 0.08],
      [0.27, 0.035, 0.2, mat.livro2, 0.0575, -0.06],
      [0.24, 0.03, 0.18, mat.livro3, 0.09, 0.15],
    ];
    for (const [w, h, d, m, y, r] of livros) {
      const livro = malha(RB(w, h, d, 0.004), m);
      livro.position.set(-0.08, y, 0.02);
      livro.rotation.y = r;
      enfeites.add(livro);
    }
    const perfil = [
      [0, 0],
      [0.05, 0],
      [0.07, 0.04],
      [0.065, 0.12],
      [0.03, 0.2],
      [0.025, 0.24],
      [0.032, 0.26],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    const vaso = malha(new THREE.LatheGeometry(perfil, 24), mat.vaso);
    vaso.position.set(0.15, 0, -0.04);
    enfeites.add(vaso);
  }

  await pausa();
  // Luminária.
  const luminaria = new THREE.Group();
  luminaria.position.set(camaX + 1.19, TOPO_CRIADO, -1.82);
  quarto.add(luminaria);
  const luzLuminaria = new THREE.PointLight(C('luz-luminaria'), 0, 6, 2);
  {
    const perfil = [
      [0, 0],
      [0.07, 0],
      [0.085, 0.02],
      [0.11, 0.1],
      [0.1, 0.19],
      [0.05, 0.27],
      [0.02, 0.29],
      [0.012, 0.32],
    ].map(([x, y]) => new THREE.Vector2(x, y));
    luminaria.add(malha(new THREE.LatheGeometry(perfil, 32), mat.ceramica));
    const haste = malha(new THREE.CylinderGeometry(0.006, 0.006, 0.1, 8), mat.latao);
    haste.position.y = 0.36;
    luminaria.add(haste);
    const cupula = malha(new THREE.CylinderGeometry(0.12, 0.17, 0.22, 32, 1, true), mat.cupula, { cast: false });
    cupula.position.y = 0.45;
    luminaria.add(cupula);
    const lampada = malha(new THREE.SphereGeometry(0.035, 12, 8), mat.lampada, { cast: false });
    lampada.position.y = 0.42;
    luminaria.add(lampada);
    luzLuminaria.position.set(0, 0.42, 0.05);
    luminaria.add(luzLuminaria);
  }
  const matHalo = new THREE.SpriteMaterial({ map: texHalo, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 });
  extras.push(matHalo);
  const halo = new THREE.Sprite(matHalo);
  halo.scale.setScalar(1.5);
  halo.position.set(0, 0.45, 0.05);
  luminaria.add(halo);

  await pausa();
  // Recorte de janela invisível que projeta a luz da janela na abertura.
  const recorte = new THREE.Group();
  scene.add(recorte);
  {
    const gm = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
    extras.push(gm);
    const parte = (w: number, h: number, x: number, y: number): void => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.02), gm);
      m.position.set(x, y, 0);
      m.castShadow = true;
      recorte.add(m);
    };
    const ow = 1.7;
    const oh = 1.25;
    const big = 8;
    parte(big, big, 0, oh / 2 + big / 2);
    parte(big, big, 0, -oh / 2 - big / 2);
    parte(big, oh, -ow / 2 - big / 2, 0);
    parte(big, oh, ow / 2 + big / 2, 0);
    parte(0.07, oh, 0, 0);
    parte(ow, 0.06, 0, 0.18);
    const dir = new THREE.Vector3().subVectors(sol.position, sol.target.position).normalize();
    const c = new THREE.Vector3(0.15, 1.25, -0.55);
    recorte.position.copy(c).addScaledVector(dir, 2.6);
    recorte.lookAt(c);
    recorte.rotateZ(0.12);
  }

  await pausa();
  // Guarda-roupa.
  const guardaRoupa = new THREE.Group();
  guardaRoupa.position.set(1.98, 0, -1.74);
  quarto.add(guardaRoupa);
  {
    const corpo = malha(RB(1.2, 2.16, 0.6, 0.012), mat.nogueira);
    corpo.position.y = 1.14;
    guardaRoupa.add(corpo);
    const rodape = malha(RB(1.14, 0.06, 0.54, 0.006), mat.estofado);
    rodape.position.y = 0.03;
    guardaRoupa.add(rodape);
    for (const s of [-1, 1]) {
      const porta = malha(RB(0.584, 2.06, 0.025, 0.008), mat.laca);
      porta.position.set(s * 0.296, 1.14, 0.31);
      guardaRoupa.add(porta);
      const puxador = malha(new THREE.CylinderGeometry(0.009, 0.009, 0.6, 10), mat.latao);
      puxador.position.set(s * 0.04, 1.15, 0.345);
      guardaRoupa.add(puxador);
      for (const yy of [0.85, 1.45]) {
        const apoio = malha(new THREE.CylinderGeometry(0.006, 0.006, 0.02, 8), mat.latao);
        apoio.rotation.x = Math.PI / 2;
        apoio.position.set(s * 0.04, yy, 0.33);
        guardaRoupa.add(apoio);
      }
    }
    guardaRoupa.add(sombra(1.6, 1.0, 0.6));
  }

  await pausa();
  /* ------------------------------ Animação por proxies p (0..1) ------------------------------ */
  type Desvio = { dx?: number; dy?: number; dz?: number; rx?: number; ry?: number; rz?: number; s?: number };
  function chegar(obj: THREE.Object3D, d: Desvio = {}): Progresso {
    const casa = obj.position.clone();
    const rot = obj.rotation.clone();
    const px: Progresso = {
      p: 0,
      apply: () => {
        const q = 1 - px.p;
        obj.position.set(casa.x + (d.dx ?? 0) * q, casa.y + (d.dy ?? 0) * q, casa.z + (d.dz ?? 0) * q);
        obj.rotation.set(rot.x + (d.rx ?? 0) * q, rot.y + (d.ry ?? 0) * q, rot.z + (d.rz ?? 0) * q);
        obj.scale.setScalar(d.s !== undefined ? d.s + (1 - d.s) * px.p : 1);
        obj.visible = px.p > 0.0005;
      },
    };
    px.apply();
    return px;
  }
  function crescer(obj: THREE.Object3D): Progresso {
    const px: Progresso = {
      p: 0,
      apply: () => {
        obj.scale.set(1, Math.max(px.p, 1e-4), 1);
        obj.visible = px.p > 0.0005;
      },
    };
    px.apply();
    return px;
  }
  const tapetePx: Progresso = {
    p: 0,
    apply: () => {
      const p = tapetePx.p;
      tapetePivo.scale.set(Math.max(p, 1e-4), 1, 1);
      tapetePivo.visible = p > 0.0005;
      const r = 0.11 * Math.sqrt(1 - p) + 0.012;
      rolo.scale.set(r, 1, r);
      rolo.position.set(camaX - tapeteW / 2 + tapeteW * p, r + 0.004, camaZ + 0.55);
      rolo.visible = p > 0.0005 && p < 0.995;
    },
  };
  tapetePx.apply();

  const S = { feixe: 0, mrz: -0.09, recorte: 1, explodir: 0, giro: 1, mx: COLCHAO_ETAPA1.x, my: 1.2, mz: COLCHAO_ETAPA1.z, mry: 0.55, mrx: 0, luz: 0 };
  const cam = { tx: 0.15, ty: 1.22, tz: -0.55, r: 4.7, th: 0.62, ph: 0.36, shift: 0.15 };
  if (movel) {
    cam.shift = 0;
    cam.ty = 1.0;
    cam.r = 5.9;
  }
  const LT = { hemi: 0.1, sol: 7.5, frente: 0.18, contra: 3.0, env: 0.16, exp: 0.82 };
  const rgb = (nome: string): { r: number; g: number; b: number } => {
    const c = C(nome);
    return { r: c.r, g: c.g, b: c.b };
  };

  const tl = gsap.timeline({ paused: true, defaults: { ease: 'power2.inOut' } });
  const add = (px: Progresso, duracao: number, ease: string, em: number): void => {
    tl.to(px, { p: 1, duration: duracao, ease, onUpdate: px.apply }, em);
  };
  tl.set({}, {}, B[6]);
  // abertura → 01 (colchão abre em camadas)
  tl.to(S, { giro: 0, duration: 0.6 }, 0.1);
  tl.to(LT, { hemi: 0.3, frente: 0.5, sol: 5.2, duration: 0.6 }, B[0]);
  tl.to(S, { mry: COLCHAO_ETAPA1.ry, mrx: 0, mrz: 0, my: COLCHAO_ETAPA1.y, duration: 0.9 }, B[0]);
  tl.to(S, { explodir: 1, duration: 0.9, ease: 'power3.inOut' }, B[0] + 0.05);
  tl.to(cam, { r: 7.6, th: 0.9, ph: 0.3, ty: 1.45, tx: 0.35, shift: movel ? 0 : 0.1, duration: 1.0 }, B[0]);
  // 02 estrutura (cama)
  tl.to(S, { explodir: 0, duration: 0.5, ease: 'power3.inOut' }, B[1]);
  tl.to(S, { recorte: 0, duration: 0.01 }, B[1] + 0.3);
  tl.to(LT, { hemi: 0.5, frente: 1.0, sol: 3.6, contra: 1.6, env: 0.45, exp: 1.0, duration: 0.6 }, B[1] + 0.2);
  // T090: piso e cama sobem juntos (de baixo); o colchão sobe, alinha-se acima da cama e só então pousa nela.
  // Cama e colchão seguem as funções puras da transição (testadas: a base nunca atravessa o colchão).
  add(chegar(piso, { dy: CAMA_DESVIO.dy, s: 0.82 }), CAMA_DURACAO, 'power3.out', B[1] + CAMA_ATRASO);
  const transicao = { p: 0 };
  const aplicarCama = (): void => {
    const b = caixaBaseCamaNaTransicao(transicao.p);
    cama.position.set((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2 - BASE_CAMA.y, (b.min.z + b.max.z) / 2);
    cama.rotation.y = b.ry;
    cama.visible = b.visivel;
  };
  const aplicarTransicao = (): void => {
    const c = caixaColchaoNaTransicao(transicao.p);
    S.mx = (c.min.x + c.max.x) / 2;
    S.my = c.min.y;
    S.mz = (c.min.z + c.max.z) / 2;
    S.mry = c.ry;
    S.mrx = 0;
    aplicarCama();
  };
  aplicarCama();
  tl.to(transicao, { p: 1, duration: DURACAO_TRANSICAO, ease: 'none', onUpdate: aplicarTransicao }, B[1]);
  tl.to(cam, { r: 10.2, th: 0.78, ph: 0.4, tx: -0.2, ty: 0.75, tz: -0.75, shift: movel ? 0 : 0.14, duration: 1.1 }, B[1] + 0.15);
  // 03 abrigo (paredes e janela)
  add(crescer(paredeFundo), 0.55, 'power3.out', B[2] + 0.05);
  add(crescer(paredeEsq), 0.55, 'power3.out', B[2] + 0.25);
  add(chegar(janelaObj, { dx: -0.6, s: 0.9 }), 0.4, 'power3.out', B[2] + 0.6);
  tl.to(cam, { r: 11.6, th: 0.72, ph: 0.42, tx: -0.05, ty: 0.95, tz: -0.6, duration: 1.0 }, B[2]);
  tl.to(LT, { sol: 5.0, hemi: 0.38, frente: 0.7, duration: 0.6 }, B[2] + 0.6);
  tl.to(S, { feixe: 1, duration: 0.6 }, B[2] + 0.7);
  // 04 aconchego (tapete, roupa de cama, quadro, banco)
  add(tapetePx, 0.6, 'power2.inOut', B[3] + 0.05);
  add(chegar(edredom, { dy: 1.6, rx: -0.12, s: 1.04 }), 0.5, 'power3.out', B[3] + 0.3);
  travesseiros.forEach((p, i) => add(chegar(p, { dy: 1.4 + i * 0.2, rz: (i - 1) * 0.5, rx: 0.4 }), 0.45, 'back.out(1.3)', B[3] + 0.5 + i * 0.1));
  add(chegar(manta, { dy: 1.2, dx: -0.5, rz: 0.15 }), 0.45, 'power3.out', B[3] + 0.75);
  add(chegar(quadro, { dy: 0.9 }), 0.45, 'back.out(1.4)', B[3] + 0.85);
  add(chegar(banco, { dz: 1.6 }), 0.5, 'power3.out', B[3] + 0.95);
  tl.to(cam, { r: 10.6, th: 0.62, ph: 0.36, tx: -0.25, ty: 0.85, tz: -0.4, duration: 1.4 }, B[3]);
  // 05 luz (criados-mudos, luminária acende, cai a noite)
  add(chegar(criadoEsq, { dx: -1.4 }), 0.45, 'power3.out', B[4] + 0.05);
  add(chegar(criadoDir, { dx: 1.4 }), 0.45, 'power3.out', B[4] + 0.12);
  add(chegar(enfeites, { dy: 0.8 }), 0.4, 'back.out(1.5)', B[4] + 0.45);
  add(chegar(luminaria, { dy: 1.0 }), 0.4, 'back.out(1.5)', B[4] + 0.5);
  tl.to(LT, { sol: 0.35, hemi: 0.12, frente: 0.12, contra: 0.4, env: 0.12, exp: 1.15, duration: 0.6 }, B[4] + 0.55);
  tl.to(sol.color, { ...rgb('luz-sol-noite'), duration: 0.6 }, B[4] + 0.55);
  tl.to(mat.vidro.emissive, { ...rgb('janela-noite'), duration: 0.6 }, B[4] + 0.55);
  tl.to(S, { feixe: 0, duration: 0.5 }, B[4] + 0.55);
  tl.to(S, { luz: 1, duration: 0.25, ease: 'power1.in' }, B[4] + 0.9);
  tl.to(cam, { r: 9.4, th: 0.5, ph: 0.3, tx: 0.15, ty: 0.85, tz: -1.0, shift: movel ? 0.08 : 0.14, duration: 1.4 }, B[4]);
  // 06 casa (guarda-roupa, quarto completo)
  add(chegar(guardaRoupa, { dx: 1.6 }), 0.55, 'power3.out', B[5] + 0.15);
  tl.to(LT, { sol: 3.2, hemi: 0.45, frente: 0.8, contra: 1.4, env: 0.42, exp: 1.05, duration: 0.7 }, B[5] + 0.1);
  tl.to(sol.color, { ...rgb('luz-sol-tarde'), duration: 0.7 }, B[5] + 0.1);
  tl.to(mat.vidro.emissive, { ...rgb('janela-tarde'), duration: 0.7 }, B[5] + 0.1);
  tl.to(S, { feixe: 0.8, duration: 0.7 }, B[5] + 0.2);
  tl.to(S, { luz: 0.75, duration: 0.5 }, B[5] + 0.1);
  tl.to(cam, { r: 12.2, th: 0.18, ph: 0.34, tx: 0.2, ty: 0.95, tz: -0.4, shift: movel ? 0 : 0.14, duration: 1.6, ease: 'sine.inOut' }, B[5]);

  /* ------------------------------ Render ------------------------------ */
  let vw = 1;
  let vh = 1;
  const redimensionar = (): void => {
    const r = canvas.getBoundingClientRect();
    vw = Math.max(1, r.width);
    vh = Math.max(1, r.height);
    renderer.setSize(vw, vh, false);
    camera.aspect = vw / vh;
    camera.updateProjectionMatrix();
  };
  const observaTamanho = new ResizeObserver(redimensionar);
  observaTamanho.observe(canvas);
  redimensionar();

  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  const aoMover = (e: PointerEvent): void => {
    mouse.x = (e.clientX / janela.innerWidth) * 2 - 1;
    mouse.y = (e.clientY / janela.innerHeight) * 2 - 1;
  };
  janela.addEventListener('pointermove', aoMover, { passive: true });

  const camadasDeCima = [...camadas].reverse();
  const v3 = new THREE.Vector3();
  const alvoCam = new THREE.Vector3();
  const colchaoBase = new THREE.Vector3();
  const relogio = new THREE.Clock();
  let giro = 0;
  const intro = { y: 0, ry: 0 };

  function quadro_(): void {
    const dt = Math.min(relogio.getDelta(), 0.05);
    const t = relogio.elapsedTime;
    mouse.sx += (mouse.x - mouse.sx) * 0.05;
    mouse.sy += (mouse.y - mouse.sy) * 0.05;

    // colchão
    if (S.giro > 0.999) giro += dt * 0.22;
    const volta = Math.atan2(Math.sin(giro), Math.cos(giro));
    colchao.position.set(S.mx, S.my + (intro.y + Math.sin(t * 1.1) * 0.035) * S.giro, S.mz);
    colchao.rotation.set(
      S.mrx + Math.sin(t * 0.7) * 0.03 * S.giro,
      S.mry + (volta + intro.ry) * S.giro,
      S.mrz + Math.sin(t * 0.9) * 0.02 * S.giro,
    );
    const ex = S.explodir;
    camadas.forEach((l, i) => {
      l.position.y = (l.userData.base as number) + afastamentoCamada(i, ex, movel);
      l.rotation.y = ex * (i - 2) * 0.035;
    });
    const op = Math.max(0, 1 - ex * 4);
    faixa.visible = op > 0.01;
    mat.faixa.opacity = op;
    mat.vivo.opacity = op;
    mat.faixa.depthWrite = mat.vivo.depthWrite = op > 0.99;

    // luzes
    hemi.intensity = LT.hemi;
    sol.intensity = LT.sol;
    frente.intensity = LT.frente;
    contra.intensity = LT.contra;
    renderer.toneMappingExposure = LT.exp;
    // Intensidade da luz ambiente (RoomEnvironment) por etapa, como na referência. No three >= 0.163 o
    // `material.envMapIntensity` é ignorado com `scene.environment`; vale `scene.environmentIntensity`.
    scene.environmentIntensity = LT.env;
    const tremor = 1 + Math.sin(t * 13) * 0.01;
    recorte.visible = S.recorte > 0.5;
    feixe.visible = S.feixe > 0.01;
    (feixe.material as THREE.MeshBasicMaterial).opacity = S.feixe;
    matHalo.opacity = S.luz * 0.6 * tremor;
    luzLuminaria.intensity = S.luz * 2.6 * tremor;
    mat.cupula.emissiveIntensity = S.luz * 1.4;
    mat.lampada.emissiveIntensity = S.luz * 6;

    // câmera
    const aspecto = vw / vh;
    const estreito = aspecto < 1 ? Math.min(2.1, (1.15 / aspecto) ** 0.8) : 1;
    const quartoK = aspecto < 1 ? 1 + 0.24 * Math.min(1, Math.max(0, (tl.time() - B[1]) / 1.2)) : 1;
    const th = cam.th + mouse.sx * 0.05;
    const ph = cam.ph - mouse.sy * 0.025;
    const rBase = cam.r * estreito * quartoK;
    alvoCam.set(cam.tx, cam.ty, cam.tz);

    // T087: no desktop, enquadra o quarto dentro da área livre à direita da coluna de texto das etapas,
    // para a parede/piso nunca cobrirem ou cortarem o texto (1024..1920 px).
    if (o.area && !movel && vw >= 768) {
      const a = o.area();
      const kQuarto = Math.min(1, Math.max(0, (tl.time() - B[1]) / 0.7));
      // Antes do quarto aparecer (abertura e colchão explodido), mantém o colchão centralizado na área livre
      // (com folga extra à direita durante a explosão, para os rótulos das camadas caberem na tela).
      const folgaRotulos = ex > 0.02 ? Math.min(190, vw * 0.14) : 0;
      const centroLivreX = (a.x0 + Math.max(a.x0 + 160, a.x1 - folgaRotulos)) / 2;
      const centroLivreY = (a.y0 + a.y1) / 2;
      const oxBase = -(centroLivreX - vw / 2);
      const oyBase = -(centroLivreY - vh / 2);

      if (kQuarto > 0) {
        const enq = enquadrarPontosNaArea({
          camera,
          pontos: CANTOS_QUARTO,
          alvo: alvoCam,
          rMin: rBase,
          th,
          ph,
          vw,
          vh,
          area: a,
        });
        const r = rBase + (enq.r - rBase) * kQuarto;
        const ox = oxBase + (enq.ox - oxBase) * kQuarto;
        const oy = oyBase + (enq.oy - oyBase) * kQuarto;
        camera.position.set(cam.tx + r * Math.cos(ph) * Math.sin(th), cam.ty + r * Math.sin(ph), cam.tz + r * Math.cos(ph) * Math.cos(th));
        camera.lookAt(alvoCam);
        camera.setViewOffset(vw, vh, ox, oy, vw, vh);
      } else {
        camera.position.set(
          cam.tx + rBase * Math.cos(ph) * Math.sin(th),
          cam.ty + rBase * Math.sin(ph),
          cam.tz + rBase * Math.cos(ph) * Math.cos(th),
        );
        camera.lookAt(alvoCam);
        camera.setViewOffset(vw, vh, oxBase, oyBase, vw, vh);
      }
    } else if (o.area && movel) {
      // T090: no celular, o colchão (abertura e etapa 01) fica centralizado no espaço livre entre a palavra do
      // topo e o texto inferior. Depois que o quarto começa a aparecer, volta aos poucos ao enquadramento do
      // quarto (cena um pouco acima do centro, como na T087).
      const a = o.area();
      colchaoBase.set(S.mx, S.my, S.mz);
      const pontos = pontosColchao(ex, movel).map((p) => p.add(colchaoBase));
      const enq = enquadrarPontosNaArea({ camera, pontos, alvo: alvoCam, rMin: rBase, th, ph, vw, vh, area: a });
      const kQuarto = Math.min(1, Math.max(0, (tl.time() - B[1]) / 0.7));
      const r = enq.r + (rBase - enq.r) * kQuarto;
      const ox = enq.ox + (-cam.shift * vw - enq.ox) * kQuarto;
      const oy = enq.oy + (vh * 0.15 - enq.oy) * kQuarto;
      camera.position.set(cam.tx + r * Math.cos(ph) * Math.sin(th), cam.ty + r * Math.sin(ph), cam.tz + r * Math.cos(ph) * Math.cos(th));
      camera.lookAt(alvoCam);
      camera.setViewOffset(vw, vh, ox, oy, vw, vh);
    } else {
      camera.position.set(
        cam.tx + rBase * Math.cos(ph) * Math.sin(th),
        cam.ty + rBase * Math.sin(ph),
        cam.tz + rBase * Math.cos(ph) * Math.cos(th),
      );
      camera.lookAt(alvoCam);
      if (cam.shift) camera.setViewOffset(vw, vh, -cam.shift * vw, 0, vw, vh);
      else camera.clearViewOffset();
    }

    renderer.render(scene, camera);

    // rótulos das camadas (só transform e opacity)
    const caixa = o.rotulosCaixa;
    if (!caixa) return;
    if (ex > 0.02) {
      caixa.style.visibility = 'visible';
      camadasDeCima.forEach((l, i) => {
        const el = o.rotulos[i];
        if (!el) return;
        v3.set(W / 2 + 0.02, 0, L / 2).applyMatrix4(l.matrixWorld).project(camera);
        const xProj = (v3.x * 0.5 + 0.5) * vw + 8;
        const y = (-v3.y * 0.5 + 0.5) * vh;
        const { x, larguraMaxima } = limitarRotuloNaTela({
          x: xProj,
          larguraTela: vw,
          margemDireita: movel ? 12 : 24,
          larguraMinima: movel ? 100 : 180,
        });
        el.style.transform = `translate(${x}px, ${y - 8}px)`;
        const maxW = `${Math.floor(larguraMaxima)}px`;
        if (el.style.maxWidth !== maxW) el.style.maxWidth = maxW;
        el.style.opacity = String(Math.min(1, Math.max(0, (ex - 0.55 - i * 0.05) * 3)));
      });
    } else caixa.style.visibility = 'hidden';
  }

  // T084: texturas enviadas à GPU e shaders compilados antes do primeiro quadro, em fatias (o primeiro quadro só
  // desenha). A entrada do colchão começa depois disso, para ser vista inteira.
  for (const t of texturas) {
    await pausa();
    renderer.initTexture(t);
  }
  await esperarGpu(renderer);
  inicioFatia = performance.now();
  extras.push(...(await compilarSemTravar(renderer, scene, camera, pausa)));
  if (o.entrada) gsap.from(intro, { y: 1.2, ry: -1.2, duration: 2.2, ease: 'expo.out' });

  let ativa = false;
  const ativar = (sim: boolean): void => {
    if (sim === ativa) return;
    ativa = sim;
    if (sim) {
      relogio.getDelta();
      gsap.ticker.add(quadro_);
    } else gsap.ticker.remove(quadro_);
  };

  return {
    definirTempo(t: number): void {
      tl.time(Math.min(Math.max(t, 0), B[6]));
    },
    ativar,
    destruir(): void {
      ativar(false);
      tl.kill();
      gsap.killTweensOf(intro);
      janela.removeEventListener('pointermove', aoMover);
      observaTamanho.disconnect();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh || obj instanceof THREE.InstancedMesh) obj.geometry.dispose();
      });
      for (const m of [...mats, ...extras]) m.dispose();
      for (const t of texturas) t.dispose();
      envAlvo.dispose();
      ambiente.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
      if (o.rotulosCaixa) o.rotulosCaixa.style.visibility = '';
      for (const el of o.rotulos) {
        el.style.transform = '';
        el.style.opacity = '';
        el.style.maxWidth = '';
      }
    },
  };
}
