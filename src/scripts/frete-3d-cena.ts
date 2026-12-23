// T083 — Maquete 3D do frete (efeito da referência aprovada, specs/referencia/main.js `frete`; DA-22). Carregado só
// por import() a partir de frete-3d.ts, no modo 3D (nunca no JS inicial). Terreno de maquete com a loja, a casa, a
// rota e a van; a caixa abre na porta e o criado-mudo se monta em peças, com a luminária por último (acende).
// A rolagem dita o estado por `definirFases` (fases de `fasesDoFrete`): nada aqui depende do tempo, só das fases.
// Enquadramento: a câmera calcula a distância para a maquete inteira caber na área livre da tela (fora do texto e
// do header), em qualquer largura (360 px a 1440 px+). Cores: tokens --cm-3d-* (lidos por `cor`).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import type { Gsap } from './motion';
import type { FasesFrete } from './frete-3d';

/** Retângulo em px do canvas (origem no canto superior esquerdo). */
export type Retangulo = { x0: number; x1: number; y0: number; y1: number };

export type OpcoesFrete = {
  canvas: HTMLCanvasElement;
  /** Contexto WebGL 2 do canvas já iniciado pela GPU (quarto-3d.ts `prepararContextoGl`, T084). Sem ele, o three cria. */
  contexto?: WebGL2RenderingContext;
  gsap: Gsap;
  /** Layout de celular (abaixo de 48rem): sombra menor. */
  movel: boolean;
  /** Valor do token `--cm-3d-<nome>` (hex). */
  cor: (nome: string) => string;
  /** Texto do letreiro da loja e da lateral da van (site.ts). */
  letreiro: string;
  /** Família de fonte do texto do site (para o letreiro). */
  fonte: string;
  /** Onde a maquete pode aparecer, em px do canvas (fora do texto). Sem isto, o canvas inteiro. */
  area?: () => Retangulo;
};

export type CenaFrete = {
  /** Estado da maquete pelas fases (a câmera também segue as fases). */
  definirFases(f: FasesFrete): void;
  ativar(ativa: boolean): void;
  destruir(): void;
};

type Desenho = (g: CanvasRenderingContext2D, w: number, h: number) => void;
type Desvio = { dx?: number; dy?: number; dz?: number; rx?: number; ry?: number; rz?: number; s?: number };

/* ------------------------------ Suavizações (puras) ------------------------------ */
const limitar = (v: number, a = 0, b = 1): number => Math.min(b, Math.max(a, v));
const trecho = (v: number, a: number, b: number): number => limitar((v - a) / (b - a));
const emOndaInOut = (t: number): number => 0.5 - Math.cos(Math.PI * t) / 2;
const potencia1InOut = (t: number): number => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
const potencia2Out = (t: number): number => 1 - (1 - t) ** 2;
const potencia2In = (t: number): number => t * t;
const potencia3Out = (t: number): number => 1 - (1 - t) ** 3;
const voltaOut =
  (s: number) =>
  (t: number): number =>
    t <= 0 ? 0 : t >= 1 ? 1 : 1 + (s + 1) * (t - 1) ** 3 + s * (t - 1) ** 2;
const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;

/**
 * Monta a cena. Se algo falhar no meio (ex.: contexto WebGL perdido), libera o que já foi criado (renderer,
 * ouvintes) antes de relançar: quem chama cai na versão estática sem deixar contexto WebGL vazando.
 */
export function montarCenaFrete(o: OpcoesFrete): CenaFrete {
  const desfazer: (() => void)[] = [];
  const liberar = (): void => {
    for (const f of desfazer.splice(0).reverse()) f();
  };
  try {
    return construir(o, desfazer, liberar);
  } catch (erro) {
    liberar();
    throw erro;
  }
}

function construir(o: OpcoesFrete, desfazer: (() => void)[], liberar: () => void): CenaFrete {
  const { canvas, gsap, movel, cor } = o;
  const doc = canvas.ownerDocument;
  const janela = doc.defaultView ?? window;
  const texturas: THREE.Texture[] = [];
  let precisaDesenhar = true;
  const C = (nome: string): THREE.Color => new THREE.Color(cor(nome));

  /* ------------------------------ Texturas geradas ------------------------------ */
  let semente = 11;
  const srand = (): number => (semente = (semente * 16807) % 2147483647) / 2147483647;
  const comAlfa = (nome: string, a: number): string => {
    const r = C(nome).getRGB({ r: 0, g: 0, b: 0 }, THREE.SRGBColorSpace);
    return `rgb(${Math.round(r.r * 255)} ${Math.round(r.g * 255)} ${Math.round(r.b * 255)} / ${a})`;
  };

  function textura(w: number, h: number, desenhar: Desenho, { srgb = true, rep = [1, 1] as [number, number] } = {}): THREE.CanvasTexture {
    const c = doc.createElement('canvas');
    c.width = w;
    c.height = h;
    const g = c.getContext('2d');
    if (g) desenhar(g, w, h);
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(rep[0], rep[1]);
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    texturas.push(t);
    return t;
  }
  const redesenhar = (t: THREE.CanvasTexture, desenhar: Desenho): void => {
    const c = t.image as HTMLCanvasElement;
    const g = c.getContext('2d');
    if (!g) return;
    desenhar(g, c.width, c.height);
    t.needsUpdate = true;
  };

  const texChao = textura(
    256,
    256,
    (g, w, h) => {
      g.fillStyle = cor('frete-chao');
      g.fillRect(0, 0, w, h);
      const mancha = comAlfa('frete-chao-mancha', 0.02);
      const luz = comAlfa('frete-chao-luz', 0.05);
      for (let i = 0; i < 2200; i++) {
        g.fillStyle = srand() < 0.5 ? mancha : luz;
        g.beginPath();
        g.arc(srand() * w, srand() * h, 1 + srand() * 3.5, 0, 7);
        g.fill();
      }
    },
    { rep: [4, 2] },
  );
  const relevoFino = textura(
    128,
    128,
    (g, w, h) => {
      const img = g.createImageData(w, h);
      for (let i = 0; i < w * h; i++) {
        const v = 128 + (srand() - 0.5) * 90;
        img.data[i * 4] = img.data[i * 4 + 1] = img.data[i * 4 + 2] = v;
        img.data[i * 4 + 3] = 255;
      }
      g.putImageData(img, 0, 0);
    },
    { srgb: false, rep: [3, 3] },
  );
  function madeira(base: string, escuro: string, claro: string): Desenho {
    return (g, w, h) => {
      g.fillStyle = cor(base);
      g.fillRect(0, 0, w, h);
      for (let i = 0; i < 120; i++) {
        const y = srand() * h;
        const amp = 2 + srand() * 6;
        const f = 0.004 + srand() * 0.012;
        const fase = srand() * 9;
        g.strokeStyle = cor(srand() < 0.5 ? escuro : claro);
        g.globalAlpha = 0.05 + srand() * 0.22;
        g.lineWidth = 0.4 + srand() * 1.4;
        g.beginPath();
        for (let x = 0; x <= w; x += 6) g.lineTo(x, y + Math.sin(x * f + fase) * amp);
        g.stroke();
      }
      g.globalAlpha = 1;
    };
  }
  const texNogueira = textura(256, 128, madeira('nogueira', 'nogueira-escura', 'nogueira-clara'));
  const texCarvalho = textura(256, 128, madeira('carvalho', 'carvalho-escuro', 'carvalho-claro'));

  const fonte = (peso: number, px: number): string => `${peso} ${px}px ${o.fonte || 'sans-serif'}`;
  const desenhaLetreiro: Desenho = (g, w, h) => {
    g.fillStyle = cor('frete-faixa');
    g.fillRect(0, 0, w, h);
    g.fillStyle = cor('frete-letreiro');
    g.font = fonte(700, 74);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(o.letreiro, w / 2, h / 2 + 4, w * 0.92);
  };
  const desenhaVan: Desenho = (g, w, h) => {
    g.fillStyle = cor('frete-van');
    g.fillRect(0, 0, w, h);
    g.fillStyle = cor('frete-rota');
    g.fillRect(0, h * 0.62, w, h * 0.14);
    g.fillStyle = cor('frete-van-texto');
    g.font = fonte(700, 46);
    g.textAlign = 'left';
    g.textBaseline = 'middle';
    g.fillText(o.letreiro, 34, h * 0.36, w - 60);
  };
  const texLetreiro = textura(1024, 128, desenhaLetreiro);
  texLetreiro.wrapS = texLetreiro.wrapT = THREE.ClampToEdgeWrapping;
  const texVan = textura(512, 256, desenhaVan);
  texVan.wrapS = texVan.wrapT = THREE.ClampToEdgeWrapping;
  let fontesProntas = false;
  void doc.fonts?.ready.then(() => {
    if (fontesProntas) return;
    fontesProntas = true;
    redesenhar(texLetreiro, desenhaLetreiro);
    redesenhar(texVan, desenhaVan);
    precisaDesenhar = true;
  });

  const texSombra = textura(128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, comAlfa('sombra', 1));
    gr.addColorStop(0.55, comAlfa('sombra', 0.55));
    gr.addColorStop(1, comAlfa('sombra', 0));
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });
  const texHalo = textura(128, 128, (g, w, h) => {
    const gr = g.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    gr.addColorStop(0, comAlfa('halo', 1));
    gr.addColorStop(0.25, comAlfa('luz-luminaria', 0.45));
    gr.addColorStop(1, comAlfa('luz-contra', 0));
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
  });

  /* ------------------------------ Renderer, cena, luzes ------------------------------ */
  const renderer = new THREE.WebGLRenderer({ canvas, context: o.contexto, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(janela.devicePixelRatio || 1, movel ? 1.5 : 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.setClearColor(0x000000, 0);

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const ambiente = new RoomEnvironment();
  const envAlvo = pmrem.fromScene(ambiente, 0.04);
  desfazer.push(() => {
    renderer.dispose();
    renderer.forceContextLoss();
  });
  desfazer.push(() => {
    scene.traverse((obj) => {
      if (obj instanceof THREE.Mesh) obj.geometry.dispose();
    });
    for (const m of [...mats, ...extras]) m.dispose();
    for (const t of texturas) t.dispose();
    envAlvo.dispose();
    ambiente.dispose();
    pmrem.dispose();
  });
  scene.environment = envAlvo.texture;
  // Luz ambiente da referência (0,45). No three >= 0.163 vale `scene.environmentIntensity`, não o
  // `envMapIntensity` dos materiais.
  scene.environmentIntensity = 0.45;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 200);

  scene.add(new THREE.HemisphereLight(C('frete-luz-ceu'), C('frete-luz-chao'), 0.7));
  const sol = new THREE.DirectionalLight(C('frete-luz-sol'), 3.2);
  sol.position.set(-5, 8, 5);
  sol.target.position.set(0.5, 0, 0);
  sol.castShadow = true;
  const tamSombra = movel ? 1024 : 2048;
  sol.shadow.mapSize.set(tamSombra, tamSombra);
  Object.assign(sol.shadow.camera, { left: -7, right: 7, top: 6, bottom: -6, near: 1, far: 30 });
  sol.shadow.bias = -0.0004;
  sol.shadow.normalBias = 0.02;
  scene.add(sol, sol.target);
  const preenche = new THREE.DirectionalLight(C('frete-luz-preenche'), 0.6);
  preenche.position.set(6, 4, 6);
  scene.add(preenche);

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
  const mat = {
    chao: padrao({ color: 0xffffff, map: texChao, roughness: 0.95 }),
    base: padrao({ color: C('frete-base'), roughness: 0.85 }),
    rota: padrao({ color: C('frete-rota'), roughness: 0.5, emissive: C('frete-rota'), emissiveIntensity: 0.25 }),
    guia: padrao({ color: C('frete-guia'), roughness: 0.9 }),
    fachada: padrao({ color: C('frete-fachada'), roughness: 0.75 }),
    faixa: padrao({ color: C('frete-faixa'), roughness: 0.7 }),
    vidro: padrao({ color: C('frete-vidro'), roughness: 0.2, metalness: 0.1 }),
    casa: padrao({ color: C('frete-casa'), roughness: 0.9 }),
    telhado: padrao({ color: C('frete-telhado'), roughness: 0.8 }),
    janela: padrao({ color: 0x000000, emissive: C('frete-janela'), emissiveIntensity: 0.9 }),
    folha: padrao({ color: C('frete-folha'), roughness: 0.9, flatShading: true }),
    van: fisico({ color: C('frete-van'), roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.3 }),
    vanLado: fisico({ color: 0xffffff, map: texVan, roughness: 0.4, clearcoat: 0.6, clearcoatRoughness: 0.3 }),
    pneu: padrao({ color: C('frete-pneu'), roughness: 0.8 }),
    papelao: padrao({ color: C('frete-papelao'), roughness: 0.85, bumpMap: relevoFino, bumpScale: 1 }),
    fita: padrao({ color: C('frete-fita'), roughness: 0.5 }),
    letreiro: padrao({ color: 0xffffff, map: texLetreiro, roughness: 0.7 }),
    nogueira: padrao({ color: 0xffffff, map: texNogueira, roughness: 0.55 }),
    carvalho: padrao({ color: 0xffffff, map: texCarvalho, roughness: 0.6 }),
    latao: padrao({ color: C('latao'), metalness: 1, roughness: 0.28 }),
    ceramica: fisico({ color: C('ceramica'), roughness: 0.32, clearcoat: 1, clearcoatRoughness: 0.15 }),
    cupula: fisico({ color: C('cupula'), roughness: 0.9, side: THREE.DoubleSide, emissive: C('cupula-acesa'), emissiveIntensity: 0 }),
    lampada: padrao({ color: C('lampada'), emissive: C('lampada-acesa'), emissiveIntensity: 0 }),
  };
  const matSombra = new THREE.MeshBasicMaterial({ map: texSombra, transparent: true, depthWrite: false, color: C('sombra') });
  const extras: THREE.Material[] = [matSombra];

  /* ------------------------------ Geometria ------------------------------ */
  const RB = (w: number, h: number, d: number, r = 0.02, s = 3): RoundedBoxGeometry =>
    new RoundedBoxGeometry(w, h, d, s, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));
  function malha(geo: THREE.BufferGeometry, m: THREE.Material | THREE.Material[], { cast = true, recv = true } = {}): THREE.Mesh {
    const obj = new THREE.Mesh(geo, m);
    obj.castShadow = cast;
    obj.receiveShadow = recv;
    return obj;
  }
  function sombra(w: number, d: number, op = 0.35): THREE.Mesh {
    const m = matSombra.clone();
    m.opacity = op;
    extras.push(m);
    const obj = new THREE.Mesh(new THREE.PlaneGeometry(w, d), m);
    obj.rotation.x = -Math.PI / 2;
    obj.position.y = 0.004;
    obj.renderOrder = 1;
    return obj;
  }

  // Terreno (maquete).
  const GW = 10;
  const GD = 5.6;
  const laje = malha(RB(GW, 0.34, GD, 0.03), mat.base);
  laje.position.y = -0.19;
  scene.add(laje);
  const topo = malha(RB(GW - 0.06, 0.04, GD - 0.06, 0.015), mat.chao);
  topo.position.y = -0.02;
  scene.add(topo);

  // Loja (fachada laranja com faixa marrom, como a loja real).
  const loja = new THREE.Group();
  loja.position.set(-3.7, 0, -0.9);
  scene.add(loja);
  {
    const corpo = malha(RB(1.9, 1.3, 1.2, 0.015), mat.fachada);
    corpo.position.y = 0.65;
    loja.add(corpo);
    const placa = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.25), mat.letreiro);
    placa.position.set(0, 0.68, 0.622);
    loja.add(placa);
    const faixaLado = malha(RB(1.93, 0.26, 1.22, 0.006), mat.faixa);
    faixaLado.position.set(0, 0.68, 0);
    faixaLado.scale.set(1, 1, 0.98);
    loja.add(faixaLado);
    for (let i = 0; i < 4; i++) {
      const j = malha(RB(0.34, 0.16, 0.03, 0.004), mat.vidro);
      j.position.set(-0.66 + i * 0.44, 1.04, 0.6);
      loja.add(j);
    }
    const toldo = malha(RB(1.8, 0.04, 0.34, 0.008), mat.faixa);
    toldo.position.set(0, 0.48, 0.74);
    toldo.rotation.x = 0.28;
    loja.add(toldo);
    const vitrine = malha(RB(1.6, 0.34, 0.03, 0.004), mat.janela);
    vitrine.position.set(0, 0.2, 0.6);
    loja.add(vitrine);
    loja.add(sombra(2.6, 1.9));
  }

  // Casa do cliente.
  const casa = new THREE.Group();
  casa.position.set(3.4, 0, -0.9);
  scene.add(casa);
  {
    const corpo = malha(RB(1.4, 0.95, 1.1, 0.015), mat.casa);
    corpo.position.y = 0.475;
    casa.add(corpo);
    const incl = 0.62;
    const vao = 0.8;
    const subida = 0.7 * Math.tan(incl);
    const comp = vao / Math.cos(incl);
    for (const s of [-1, 1]) {
      const agua = malha(RB(comp, 0.05, 1.26, 0.012), mat.telhado);
      agua.rotation.z = -s * incl;
      agua.position.set(s * (vao / 2 - 0.02), 0.95 + (vao / 2) * Math.tan(incl) + 0.01, 0);
      casa.add(agua);
    }
    const tri = new THREE.Shape();
    tri.moveTo(-0.7, 0);
    tri.lineTo(0.7, 0);
    tri.lineTo(0, subida);
    tri.closePath();
    const oitao = malha(new THREE.ExtrudeGeometry(tri, { depth: 1.1, bevelEnabled: false }), mat.casa);
    oitao.position.set(0, 0.95, -0.55);
    casa.add(oitao);
    const chamine = malha(RB(0.16, 0.36, 0.16, 0.01), mat.telhado);
    chamine.position.set(0.36, 1.32, -0.25);
    casa.add(chamine);
    const porta = malha(RB(0.26, 0.48, 0.03, 0.006), mat.carvalho);
    porta.position.set(0.28, 0.24, 0.56);
    casa.add(porta);
    const janelaCasa = malha(RB(0.36, 0.3, 0.03, 0.005), mat.janela);
    janelaCasa.position.set(-0.34, 0.55, 0.56);
    casa.add(janelaCasa);
    casa.add(sombra(2.2, 1.8));
  }

  // Árvores.
  const geoTronco = new THREE.CylinderGeometry(0.03, 0.045, 0.4, 8);
  const geoCopa = new THREE.IcosahedronGeometry(0.32, 1);
  const arvore = (x: number, z: number, s = 1): void => {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.scale.setScalar(s);
    const tronco = malha(geoTronco, mat.nogueira);
    tronco.position.y = 0.2;
    g.add(tronco);
    const copa = malha(geoCopa, mat.folha);
    copa.position.y = 0.6;
    copa.scale.y = 1.15;
    g.add(copa);
    g.add(sombra(0.9, 0.9, 0.3));
    scene.add(g);
  };
  arvore(-2.2, -1.9, 1.1);
  arvore(-0.9, 2.1, 0.85);
  arvore(1.3, -1.8, 1.2);
  arvore(4.55, -1.9, 0.9);
  arvore(-4.4, 1.8, 0.8);
  arvore(4.4, 1.9, 0.75);

  // Rota da loja até a casa.
  // A rota começa na calçada em frente à loja, com a van inteira do lado de fora: a fachada fica em z = -0,30 e o
  // toldo vai até z ≈ 0; a traseira da van fica 0,45 atrás do centro (escala 0,85), então o início em z = 0,75 deixa
  // ~0,3 de folga. No fim (casa: frente em z = -0,35) a frente da van, 0,52 à frente do centro, para em z ≈ 0.
  const curva = new THREE.CatmullRomCurve3(
    [
      [-3.7, 0.02, 0.75],
      [-3.2, 0.02, 1.25],
      [-1.7, 0.02, 1.35],
      [-0.6, 0.02, 0.1],
      [0.7, 0.02, -0.7],
      [1.8, 0.02, 0.5],
      [2.5, 0.02, 1.5],
      [3.35, 0.02, 1.4],
      [3.65, 0.02, 0.95],
      [3.65, 0.02, 0.5],
    ].map(([x, y, z]) => new THREE.Vector3(x, y, z)),
    false,
    'catmullrom',
    0.3,
  );
  const guia = malha(new THREE.TubeGeometry(curva, 300, 0.012, 6, false), mat.guia, { cast: false });
  guia.position.y = -0.008;
  scene.add(guia);
  const geoRota = new THREE.TubeGeometry(curva, 300, 0.022, 8, false);
  const rota = malha(geoRota, mat.rota, { cast: false });
  scene.add(rota);
  const totalRota = geoRota.index?.count ?? 0;
  const geoPino = new THREE.CylinderGeometry(0.07, 0.07, 0.02, 32);
  for (const u of [0, 1]) {
    const pino = malha(geoPino, mat.rota);
    pino.position.copy(curva.getPointAt(u));
    scene.add(pino);
  }

  // Van (eixo local: frente = +x).
  const van = new THREE.Group();
  scene.add(van);
  {
    const vk = new THREE.Group();
    vk.scale.setScalar(0.85);
    van.add(vk);
    const bau = malha(RB(0.82, 0.5, 0.46, 0.03), [mat.van, mat.van, mat.van, mat.van, mat.vanLado, mat.vanLado]);
    bau.position.set(-0.12, 0.36, 0);
    vk.add(bau);
    const cabine = malha(RB(0.3, 0.36, 0.44, 0.05), mat.fachada);
    cabine.position.set(0.45, 0.29, 0);
    vk.add(cabine);
    const parabrisa = malha(RB(0.02, 0.15, 0.38, 0.005), mat.vidro);
    parabrisa.position.set(0.6, 0.36, 0);
    vk.add(parabrisa);
    const chassi = malha(RB(1.05, 0.06, 0.4, 0.01), mat.pneu);
    chassi.position.set(0.04, 0.12, 0);
    vk.add(chassi);
    const geoRoda = new THREE.CylinderGeometry(0.075, 0.075, 0.06, 20);
    for (const [x, z] of [
      [-0.32, 0.2],
      [-0.32, -0.2],
      [0.44, 0.2],
      [0.44, -0.2],
    ]) {
      const roda = malha(geoRoda, mat.pneu);
      roda.rotation.x = Math.PI / 2;
      roda.position.set(x, 0.075, z);
      vk.add(roda);
    }
    vk.add(sombra(1.4, 0.8, 0.45));
  }

  // Caixa de papelão (sai de trás da van, abre e some).
  const LUGAR = new THREE.Vector3(2.6, 0, 0.22);
  const caixa = new THREE.Group();
  caixa.position.copy(LUGAR);
  scene.add(caixa);
  const abas: THREE.Group[] = [];
  const BW = 0.62;
  const BH = 0.46;
  const BD = 0.5;
  {
    const corpo = malha(RB(BW, BH, BD, 0.012), mat.papelao);
    corpo.position.y = BH / 2;
    caixa.add(corpo);
    const fita = malha(RB(0.1, 0.005, BD + 0.004, 0.002), mat.fita);
    fita.position.y = BH + 0.002;
    caixa.add(fita);
    for (const [s, eixo] of [
      [1, 'x'],
      [-1, 'x'],
      [1, 'z'],
      [-1, 'z'],
    ] as const) {
      const dobra = new THREE.Group();
      const aba = malha(RB(eixo === 'x' ? BW / 2 : BW, 0.008, eixo === 'x' ? BD : BD / 2, 0.003), mat.papelao);
      if (eixo === 'x') {
        dobra.position.set((s * BW) / 2, BH, 0);
        aba.position.x = (-s * BW) / 4;
      } else {
        dobra.position.set(0, BH, (s * BD) / 2);
        aba.position.z = (-s * BD) / 4;
      }
      dobra.add(aba);
      dobra.userData = { s, eixo };
      caixa.add(dobra);
      abas.push(dobra);
    }
    caixa.add(sombra(1.0, 0.9, 0.45));
  }

  // Criado-mudo montado em peças (escala de maquete) e, por último, a luminária.
  const movelG = new THREE.Group();
  movelG.position.copy(LUGAR);
  movelG.position.x += 0.05;
  movelG.rotation.y = -0.35;
  scene.add(movelG);
  const S2 = 1.25;
  const pecas: { obj: THREE.Object3D; casa: THREE.Vector3; rot: THREE.Euler; d: Desvio }[] = [];
  const peca = (geo: THREE.BufferGeometry, m: THREE.Material, x: number, y: number, z: number, d: Desvio): void => {
    const obj = malha(geo, m);
    obj.position.set(x * S2, y * S2, z * S2);
    movelG.add(obj);
    pecas.push({ obj, casa: obj.position.clone(), rot: obj.rotation.clone(), d });
  };
  {
    const geoPe = new THREE.CylinderGeometry(0.016 * S2, 0.01 * S2, 0.12 * S2, 12);
    (
      [
        [-0.22, -0.17],
        [0.22, -0.17],
        [-0.22, 0.17],
        [0.22, 0.17],
      ] as const
    ).forEach(([x, z], i) => peca(geoPe, mat.nogueira, x, 0.06, z, { dy: 0.9 + i * 0.05, dx: x * 3, dz: z * 3, rz: 1.2, rx: 0.8 }));
    peca(RB(0.52 * S2, 0.025 * S2, 0.42 * S2, 0.006), mat.nogueira, 0, 0.1325, 0, { dy: 1.2, rx: 0.9 });
    peca(RB(0.025 * S2, 0.4 * S2, 0.42 * S2, 0.006), mat.nogueira, -0.2475, 0.33, 0, { dx: -0.9, dy: 0.8, rz: -0.9 });
    peca(RB(0.025 * S2, 0.4 * S2, 0.42 * S2, 0.006), mat.nogueira, 0.2475, 0.33, 0, { dx: 0.9, dy: 0.8, rz: 0.9 });
    peca(RB(0.47 * S2, 0.4 * S2, 0.015 * S2, 0.004), mat.nogueira, 0, 0.33, -0.2025, { dz: -0.9, dy: 0.9, rx: -0.8 });
    peca(RB(0.52 * S2, 0.025 * S2, 0.42 * S2, 0.006), mat.nogueira, 0, 0.5375, 0, { dy: 1.5, ry: 0.8, rz: 0.3 });
    const geoPuxador = new THREE.SphereGeometry(0.014 * S2, 16, 12);
    for (const y of [0.235, 0.425]) {
      peca(RB(0.47 * S2, 0.17 * S2, 0.02 * S2, 0.005), mat.carvalho, 0, y, 0.205, { dz: 0.9, dy: 0.25 });
      peca(geoPuxador, mat.latao, 0, y, 0.222, { dz: 1.0, dy: 0.6, s: 0.01 });
    }
  }
  const luminaria = new THREE.Group();
  luminaria.position.set(0.1 * S2, 0.55 * S2, -0.02 * S2);
  movelG.add(luminaria);
  const luzLuminaria = new THREE.PointLight(C('luz-luminaria'), 0, 2.5, 2);
  const matHalo = new THREE.SpriteMaterial({ map: texHalo, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 });
  extras.push(matHalo);
  {
    const perfil = [
      [0, 0],
      [0.05, 0],
      [0.065, 0.02],
      [0.08, 0.08],
      [0.07, 0.14],
      [0.035, 0.2],
      [0.01, 0.22],
    ].map(([x, y]) => new THREE.Vector2(x * S2, y * S2));
    luminaria.add(malha(new THREE.LatheGeometry(perfil, 32), mat.ceramica));
    const cupula = malha(new THREE.CylinderGeometry(0.085 * S2, 0.12 * S2, 0.15 * S2, 32, 1, true), mat.cupula, { cast: false });
    cupula.position.y = 0.3 * S2;
    luminaria.add(cupula);
    const lampada = malha(new THREE.SphereGeometry(0.025 * S2, 12, 8), mat.lampada, { cast: false });
    lampada.position.y = 0.27 * S2;
    luminaria.add(lampada);
    luzLuminaria.position.set(0, 0.27 * S2, 0.04);
    luminaria.add(luzLuminaria);
    const halo = new THREE.Sprite(matHalo);
    halo.scale.setScalar(0.9);
    halo.position.set(0, 0.3 * S2, 0.02);
    luminaria.add(halo);
  }
  const casaLuminaria = luminaria.position.clone();
  // A sombra do móvel só aparece com as peças chegando (antes o lugar está vazio).
  const sombraMovel = sombra(0.95, 0.8, 0.5);
  movelG.add(sombraMovel);
  const matSombraMovel = sombraMovel.material as THREE.MeshBasicMaterial;

  /* ------------------------------ Estado pelas fases ------------------------------ */
  const ORIGEM_CAIXA = new THREE.Vector3(3.65, 0.34, 1.0);
  const easeVolta = voltaOut(1.25);
  const easeAbas = voltaOut(1.6);
  const estado = { aprox: 0, th: 0.08, ph: 0.86 };

  function aplicar(f: FasesFrete): void {
    // Van pela rota (power1.inOut) e o traço laranja desenhado até onde ela está.
    const u = potencia1InOut(limitar(f.van));
    const uu = Math.min(0.9999, u);
    const p = curva.getPointAt(uu);
    const t = curva.getTangentAt(uu);
    van.position.set(p.x, 0, p.z);
    van.rotation.y = Math.atan2(-t.z, t.x);
    geoRota.setDrawRange(0, Math.floor((totalRota * Math.min(1, u + 0.004)) / 3) * 3);
    rota.visible = u > 0.003;

    // Montagem: caixa cai, abre e some; as peças chegam em ordem.
    const m = limitar(f.montagem);
    const qCaixa = potencia2Out(trecho(m, 0.03, 0.2));
    const qAbas = easeAbas(trecho(m, 0.2, 0.32));
    const qSome = potencia2In(trecho(m, 0.32, 0.42));
    caixa.position.set(
      lerp(ORIGEM_CAIXA.x, LUGAR.x, qCaixa),
      ORIGEM_CAIXA.y * (1 - qCaixa) + Math.sin(qCaixa * Math.PI) * 0.35,
      lerp(ORIGEM_CAIXA.z, LUGAR.z, qCaixa),
    );
    caixa.rotation.y = -0.35 * qCaixa;
    caixa.visible = qCaixa > 0.001 && qSome < 0.999;
    caixa.scale.set(1 - qSome * 0.15, Math.max(0.001, 1 - qSome), 1 - qSome * 0.15);
    for (const h of abas) {
      const a = qAbas * 2.1 * (h.userData.s as number);
      if (h.userData.eixo === 'x') h.rotation.z = a;
      else h.rotation.x = -a;
    }
    matSombraMovel.opacity = 0.5 * trecho(m, 0.38, 0.6);
    sombraMovel.visible = matSombraMovel.opacity > 0.001;
    const n = pecas.length;
    pecas.forEach(({ obj, casa: c, rot, d }, i) => {
      const inicio = 0.38 + (i * (0.88 - 0.38)) / Math.max(1, n - 1);
      const q = easeVolta(trecho(m, inicio, Math.min(1, inicio + 0.12)));
      const r = 1 - q;
      obj.position.set(c.x + (d.dx ?? 0) * r, c.y + (d.dy ?? 0) * r, c.z + (d.dz ?? 0) * r);
      obj.rotation.set(rot.x + (d.rx ?? 0) * r, rot.y + (d.ry ?? 0) * r, rot.z + (d.rz ?? 0) * r);
      obj.scale.setScalar(d.s !== undefined ? d.s + (1 - d.s) * q : 1);
      obj.visible = q > 0.0005;
    });

    // Luminária por último: entra sobre o tampo e acende.
    const l = limitar(f.luminaria);
    const qLum = potencia3Out(trecho(l, 0, 0.6));
    luminaria.position.set(casaLuminaria.x, casaLuminaria.y + 0.6 * (1 - qLum), casaLuminaria.z);
    luminaria.scale.setScalar(0.5 + 0.5 * qLum);
    luminaria.visible = qLum > 0.0005;
    const luz = potencia1InOut(trecho(l, 0.55, 1));
    mat.cupula.emissiveIntensity = luz * 1.3;
    mat.lampada.emissiveIntensity = luz * 5;
    matHalo.opacity = luz * 0.55;
    luzLuminaria.intensity = luz * 1.6;

    // Câmera: vista geral durante a viagem, aproxima da casa quando a van chega.
    estado.aprox = potencia1InOut(trecho(m, 0, 0.3));
    estado.th = lerp(lerp(0.08, 0.2, emOndaInOut(limitar(f.van))), lerp(0.4, 0.62, emOndaInOut(trecho(m, 0.3, 1))), estado.aprox);
    estado.ph = lerp(0.86, 0.44, estado.aprox);
    precisaDesenhar = true;
  }

  /* ------------------------------ Enquadramento ------------------------------ */
  // Pontos que precisam caber na área livre: a maquete inteira (vista geral) e a casa com o móvel e a van (vista
  // perto). A distância é a menor em que a projeção deles cabe; depois o recorte da câmera centraliza a projeção
  // na área livre (o deslocamento do recorte não muda o tamanho, só a posição na tela).
  const caixaPontos = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number): THREE.Vector3[] =>
    [x0, x1].flatMap((x) => [y0, y1].flatMap((y) => [z0, z1].map((z) => new THREE.Vector3(x, y, z))));
  const PONTOS_GERAL = [
    ...caixaPontos(-GW / 2, GW / 2, -0.36, 0, -GD / 2, GD / 2),
    ...caixaPontos(-4.65, -2.75, 0, 1.32, -1.5, -0.15),
    ...caixaPontos(2.7, 4.1, 0, 1.55, -1.55, -0.3),
    ...[
      [-2.2, -1.9, 1.1],
      [-0.9, 2.1, 0.85],
      [1.3, -1.8, 1.2],
      [4.55, -1.9, 0.9],
      [-4.4, 1.8, 0.8],
      [4.4, 1.9, 0.75],
    ].map(([x, z, k]) => new THREE.Vector3(x, 0.98 * k, z)),
  ];
  const PONTOS_PERTO = [
    ...caixaPontos(2.6, 4.2, 0, 1.55, -1.5, -0.3),
    ...caixaPontos(2.2, 3.1, 0, 1.05, -0.25, 0.6),
    ...caixaPontos(3.2, 4.1, 0, 0.6, -0.1, 1.15),
  ];
  const ALVO_GERAL = new THREE.Vector3(0, 0, 0);
  const ALVO_PERTO = new THREE.Vector3(3.1, 0.45, 0.1);
  const v = new THREE.Vector3();
  const alvo = new THREE.Vector3();

  let vw = 1;
  let vh = 1;
  const posicionar = (centro: THREE.Vector3, r: number, th: number, ph: number): void => {
    camera.position.set(centro.x + r * Math.cos(ph) * Math.sin(th), centro.y + r * Math.sin(ph), centro.z + r * Math.cos(ph) * Math.cos(th));
    camera.lookAt(centro);
    camera.updateMatrixWorld();
  };
  type Medida = { cabe: boolean; cx: number; cy: number };
  /** Projeta os pontos (sem recorte) e diz se cabem em larg × alt px; devolve o centro da projeção (px, a partir do meio). */
  function medir(pts: THREE.Vector3[], larg: number, alt: number): Medida {
    let x0 = Infinity;
    let x1 = -Infinity;
    let y0 = Infinity;
    let y1 = -Infinity;
    for (const p of pts) {
      v.copy(p).applyMatrix4(camera.matrixWorldInverse);
      if (v.z > -camera.near) return { cabe: false, cx: 0, cy: 0 };
      v.applyMatrix4(camera.projectionMatrix);
      const x = (v.x * vw) / 2;
      const y = (-v.y * vh) / 2;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
    return { cabe: x1 - x0 <= larg && y1 - y0 <= alt, cx: (x0 + x1) / 2, cy: (y0 + y1) / 2 };
  }
  /** Menor distância em que a projeção cabe em larg × alt, e o centro da projeção nessa distância. */
  function ajustar(pts: THREE.Vector3[], centro: THREE.Vector3, th: number, ph: number, larg: number, alt: number): { r: number; cx: number; cy: number } {
    let lo = 1.5;
    let hi = 160;
    for (let k = 0; k < 22; k++) {
      const meio = (lo + hi) / 2;
      posicionar(centro, meio, th, ph);
      if (medir(pts, larg, alt).cabe) hi = meio;
      else lo = meio;
    }
    posicionar(centro, hi, th, ph);
    const m = medir(pts, larg, alt);
    return { r: hi, cx: m.cx, cy: m.cy };
  }

  const mouse = { x: 0, y: 0, sx: 0, sy: 0 };
  const aoMover = (e: PointerEvent): void => {
    mouse.x = (e.clientX / janela.innerWidth) * 2 - 1;
    mouse.y = (e.clientY / janela.innerHeight) * 2 - 1;
  };
  janela.addEventListener('pointermove', aoMover, { passive: true });
  desfazer.push(() => janela.removeEventListener('pointermove', aoMover));

  function enquadrar(): void {
    const a = o.area?.() ?? { x0: 0, x1: vw, y0: 0, y1: vh };
    const x0 = limitar(a.x0, 0, vw - 40);
    const x1 = limitar(a.x1, x0 + 40, vw);
    const y0 = limitar(a.y0, 0, vh - 40);
    const y1 = limitar(a.y1, y0 + 40, vh);
    // Folga para o leve movimento do ponteiro não encostar a maquete na borda.
    const larg = (x1 - x0) * 0.95;
    const alt = (y1 - y0) * 0.95;
    const th = estado.th + mouse.sx * 0.03;
    const ph = estado.ph - mouse.sy * 0.015;
    camera.clearViewOffset();
    const geral = ajustar(PONTOS_GERAL, ALVO_GERAL, th, ph, larg, alt);
    const perto = ajustar(PONTOS_PERTO, ALVO_PERTO, th, ph, larg, alt);
    const k = estado.aprox;
    alvo.lerpVectors(ALVO_GERAL, ALVO_PERTO, k);
    posicionar(alvo, lerp(geral.r, perto.r, k), th, ph);
    // O centro da projeção vai para o centro da área livre (desloca o recorte da câmera).
    const cx = lerp(geral.cx, perto.cx, k);
    const cy = lerp(geral.cy, perto.cy, k);
    camera.setViewOffset(vw, vh, -((x0 + x1) / 2 - vw / 2 - cx), -((y0 + y1) / 2 - vh / 2 - cy), vw, vh);
    if (o.area) desenharVeu(a);
  }

  /* ------------------------------ Véu sob o texto ------------------------------ */
  // Na vista de perto a maquete ocupa a tela toda: um véu laranja (desenhado aqui, por cima da cena) esmaece o que
  // fica atrás do texto, para a leitura. Só existe com `area` (no site); a foto estática não tem texto em cima.
  const canvasVeu = doc.createElement('canvas');
  canvasVeu.width = canvasVeu.height = 256;
  const texVeu = new THREE.CanvasTexture(canvasVeu);
  texVeu.colorSpace = THREE.SRGBColorSpace;
  texturas.push(texVeu);
  const matVeu = new THREE.MeshBasicMaterial({ map: texVeu, transparent: true, depthTest: false, depthWrite: false, toneMapped: false });
  extras.push(matVeu);
  const cenaVeu = new THREE.Scene();
  const geoVeu = new THREE.PlaneGeometry(2, 2);
  desfazer.push(() => geoVeu.dispose());
  cenaVeu.add(new THREE.Mesh(geoVeu, matVeu));
  const cameraVeu = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  cameraVeu.position.z = 0.5;
  let chaveVeu = '';
  function desenharVeu(a: Retangulo): void {
    const lateral = vw >= 768;
    // Fração da tela onde o texto termina (à esquerda no computador; embaixo no celular, a partir do topo).
    const f = lateral ? limitar(a.x0 / vw) : limitar(a.y1 / vh);
    const chave = `${lateral}:${f.toFixed(3)}`;
    if (chave === chaveVeu) return;
    chaveVeu = chave;
    const g = canvasVeu.getContext('2d');
    if (!g) return;
    const w = canvasVeu.width;
    const h = canvasVeu.height;
    g.clearRect(0, 0, w, h);
    const gr = lateral ? g.createLinearGradient(0, 0, w, 0) : g.createLinearGradient(0, h, 0, 0);
    const fim = lateral ? f : 1 - f;
    gr.addColorStop(0, comAlfa('frete-veu', 0.97));
    gr.addColorStop(limitar(fim * 0.85), comAlfa('frete-veu', 0.93));
    gr.addColorStop(limitar(fim * 1.15), comAlfa('frete-veu', 0));
    gr.addColorStop(1, comAlfa('frete-veu', 0));
    g.fillStyle = gr;
    g.fillRect(0, 0, w, h);
    texVeu.needsUpdate = true;
  }

  /* ------------------------------ Render ------------------------------ */
  renderer.autoClear = false;
  const redimensionar = (): void => {
    const r = canvas.getBoundingClientRect();
    vw = Math.max(1, r.width);
    vh = Math.max(1, r.height);
    renderer.setSize(vw, vh, false);
    camera.aspect = vw / vh;
    camera.updateProjectionMatrix();
    precisaDesenhar = true;
  };
  const observaTamanho = new ResizeObserver(redimensionar);
  observaTamanho.observe(canvas);
  desfazer.push(() => observaTamanho.disconnect());
  redimensionar();

  function desenhar(): void {
    enquadrar();
    renderer.clear();
    renderer.render(scene, camera);
    if (o.area) renderer.render(cenaVeu, cameraVeu);
    precisaDesenhar = false;
  }
  function quadro(): void {
    const dx = mouse.x - mouse.sx;
    const dy = mouse.y - mouse.sy;
    mouse.sx += dx * 0.05;
    mouse.sy += dy * 0.05;
    if (precisaDesenhar || Math.abs(dx) > 1e-3 || Math.abs(dy) > 1e-3) desenhar();
  }

  let ativa = false;
  const ativar = (sim: boolean): void => {
    if (sim === ativa) return;
    ativa = sim;
    if (sim) {
      precisaDesenhar = true;
      gsap.ticker.add(quadro);
    } else gsap.ticker.remove(quadro);
  };

  aplicar({ van: 0, montagem: 0, luminaria: 0 });

  return {
    definirFases: aplicar,
    ativar,
    destruir(): void {
      ativar(false);
      liberar();
    },
  };
}
