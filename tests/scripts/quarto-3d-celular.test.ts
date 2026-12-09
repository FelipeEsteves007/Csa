import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import { areaLivreQuarto } from '../../src/scripts/quarto-3d';
import { enquadrarPontosNaArea, pontosColchao } from '../../src/scripts/quarto-3d-cena';

// T090 (item 1) — No celular, o colchão 3D da abertura (etapa 00, Hero) e da etapa 01 "Descanso" (camadas
// explodidas) tem de ficar CENTRALIZADO (horizontal e vertical) no espaço livre entre o topo (header + palavra/
// contador da etapa) e o bloco de texto inferior, sem sair dessa área. Prints do usuário: 2026-12-09-celular-*.
//
// CONTRATO para o Dev (novo, em src/scripts):
//   1) `areaLivreQuarto` (quarto-3d.ts) ganha o campo opcional `textoTopo?: number` = y (px, relativo ao palco) do
//      TOPO do bloco de texto inferior. No celular (largura < 768): y1 <= textoTopo - folga (>= 8 px). Sem `textoTopo`
//      o comportamento atual é mantido. Desktop (>= 768) ignora o campo (testes T087 seguem valendo).
//   2) `pontosColchao(explodir: number, movel?: boolean): THREE.Vector3[]` (quarto-3d-cena.ts), pontos em coordenadas
//      LOCAIS do grupo do colchão (origem no centro da base, y = 0 no fundo), INVARIANTES à rotação em Y (o colchão
//      gira no Hero): 8 cantos de uma caixa cujo meio-lado em X e Z é >= hypot(W/2, L/2) (circunscrito, W=1.58, L=1.98)
//      e cujo y vai de ~0 até a altura do colchão (0.357) + o afastamento das camadas explodidas
//      (`explodir` * 4 * vao * (1 + 4 * 0.08), vao = 0.3 no celular e 0.27 no desktop).
//   3) `montarCena` (modo `movel`) usa `o.area()` + `pontosColchao` + `enquadrarPontosNaArea` para centralizar o colchão
//      (substitui o deslocamento fixo `oyMovel = vh * 0.24...` e o `cam.shift` do celular).

const RAIZ = fileURLToPath(new URL('../..', import.meta.url));

type Celular = { largura: number; altura: number; topoHeader: number; topoPalavra: number; textoTopo: number };
const CELULARES: Celular[] = [
  { largura: 390, altura: 844, topoHeader: 64, topoPalavra: 120, textoTopo: 560 },
  { largura: 360, altura: 780, topoHeader: 60, topoPalavra: 112, textoTopo: 520 },
  { largura: 375, altura: 667, topoHeader: 60, topoPalavra: 110, textoTopo: 450 },
  { largura: 412, altura: 915, topoHeader: 64, topoPalavra: 124, textoTopo: 600 },
];

// Estados da timeline (quarto-3d-cena.ts) no celular: S (posição do colchão), cam (câmera) e explodir.
const ETAPAS = [
  { nome: '00 Abertura (Hero)', explodir: 0, mx: 0.15, my: 1.2, mz: -0.55, cam: { tx: 0.15, ty: 1.0, tz: -0.55, r: 5.9, th: 0.62, ph: 0.36 } },
  { nome: '01 Descanso (camadas explodidas)', explodir: 1, mx: 0.15, my: 1.05, mz: -0.55, cam: { tx: 0.35, ty: 1.45, tz: -0.55, r: 7.6, th: 0.9, ph: 0.3 } },
  { nome: 'meio da explosão', explodir: 0.5, mx: 0.15, my: 1.1, mz: -0.55, cam: { tx: 0.25, ty: 1.25, tz: -0.55, r: 6.7, th: 0.76, ph: 0.33 } },
] as const;

/** Mesma conta de `estreito` do quadro_ (câmera mais longe em tela estreita). */
const estreito = (aspecto: number): number => (aspecto < 1 ? Math.min(2.1, (1.15 / aspecto) ** 0.8) : 1);

describe('T090 — areaLivreQuarto no celular com textoTopo (espaço livre entre o topo e o texto inferior)', () => {
  for (const c of CELULARES) {
    it(`${c.largura}x${c.altura}: área simétrica na horizontal, abaixo da palavra do topo e acima do texto inferior`, () => {
      const a = areaLivreQuarto({ ...c, textoDireita: 0 });
      expect(Math.abs((a.x0 + a.x1) / 2 - c.largura / 2), 'centro horizontal da área livre deve ser o centro da tela').toBeLessThanOrEqual(1);
      expect(a.x0).toBeGreaterThanOrEqual(8);
      expect(a.x1).toBeLessThanOrEqual(c.largura - 8);
      expect(a.y0, 'topo da área não pode invadir header/palavra').toBeGreaterThanOrEqual(c.topoPalavra);
      expect(a.y1, 'a área não pode invadir o texto inferior').toBeLessThanOrEqual(c.textoTopo - 8);
      expect(a.y1 - a.y0, 'sobra altura utilizável').toBeGreaterThanOrEqual(120);
    });
  }

  it('sem textoTopo o celular mantém o comportamento atual (y1 chega perto da base da tela)', () => {
    const a = areaLivreQuarto({ largura: 390, altura: 844, textoDireita: 0, topoHeader: 64, topoPalavra: 120 });
    expect(a.y1).toBeGreaterThan(844 - 40);
  });

  it('desktop ignora textoTopo (T087 inalterado)', () => {
    const com = areaLivreQuarto({ largura: 1280, altura: 800, textoDireita: 435, topoHeader: 72, textoTopo: 300 });
    const sem = areaLivreQuarto({ largura: 1280, altura: 800, textoDireita: 435, topoHeader: 72 });
    expect(com).toEqual(sem);
  });
});

describe('T090 — pontosColchao (volume do colchão, invariante à rotação)', () => {
  const box = (pts: THREE.Vector3[]) => {
    const b = new THREE.Box3().setFromPoints(pts);
    return b;
  };

  it('fechado: cobre o colchão inteiro (>= circunscrito de 1.58 x 1.98), de y~0 até ~0.357', () => {
    const b = box(pontosColchao(0, true));
    expect(b.max.x).toBeGreaterThanOrEqual(Math.hypot(0.79, 0.99) - 0.01);
    expect(b.min.x).toBeLessThanOrEqual(-(Math.hypot(0.79, 0.99) - 0.01));
    expect(b.max.z).toBeGreaterThanOrEqual(Math.hypot(0.79, 0.99) - 0.01);
    expect(b.min.z).toBeLessThanOrEqual(-(Math.hypot(0.79, 0.99) - 0.01));
    expect(Math.abs(b.min.y)).toBeLessThanOrEqual(0.05);
    expect(b.max.y).toBeGreaterThanOrEqual(0.357 - 0.02);
    expect(b.max.y).toBeLessThanOrEqual(0.357 + 0.1);
  });

  it('explodido (1): inclui as camadas afastadas (topo >= 1.8 no celular) e cresce com `explodir`', () => {
    const topo = (e: number, movel: boolean) => box(pontosColchao(e, movel)).max.y;
    expect(topo(1, true)).toBeGreaterThanOrEqual(1.8);
    expect(topo(1, true)).toBeLessThanOrEqual(2.2);
    expect(topo(0.5, true)).toBeGreaterThan(topo(0, true));
    expect(topo(1, true)).toBeGreaterThan(topo(0.5, true));
    // o vão no desktop é menor (0.27 contra 0.30)
    expect(topo(1, false)).toBeLessThan(topo(1, true));
  });

  it('devolve 8 pontos (cantos de uma caixa)', () => {
    expect(pontosColchao(0, true)).toHaveLength(8);
  });
});

describe('T090 — enquadramento do colchão no celular: centralizado e dentro da área livre (etapas 00 e 01)', () => {
  for (const c of CELULARES) {
    for (const etapa of ETAPAS) {
      it(`${c.largura}x${c.altura} · ${etapa.nome}: centro do colchão a <= 8% do centro da área livre e nenhum ponto fora dela`, () => {
        const { largura: vw, altura: vh } = c;
        const camera = new THREE.PerspectiveCamera(32, vw / vh, 0.1, 100);
        const area = areaLivreQuarto({ ...c, textoDireita: 0 });
        const alvo = new THREE.Vector3(etapa.cam.tx, etapa.cam.ty, etapa.cam.tz);
        const mundo = pontosColchao(etapa.explodir, true).map((p) => p.clone().add(new THREE.Vector3(etapa.mx, etapa.my, etapa.mz)));
        const rMin = etapa.cam.r * estreito(vw / vh);

        // Inclui os extremos da paralaxe do mouse (±0.05 rad em th, ±0.025 em ph)
        for (const [dth, dph] of [
          [0, 0],
          [-0.05, 0.025],
          [0.05, -0.025],
        ] as const) {
          const th = etapa.cam.th + dth;
          const ph = etapa.cam.ph + dph;
          const res = enquadrarPontosNaArea({ camera, pontos: mundo, alvo, rMin, th, ph, vw, vh, area });
          camera.position.set(
            alvo.x + res.r * Math.cos(ph) * Math.sin(th),
            alvo.y + res.r * Math.sin(ph),
            alvo.z + res.r * Math.cos(ph) * Math.cos(th),
          );
          camera.lookAt(alvo);
          camera.setViewOffset(vw, vh, res.ox, res.oy, vw, vh);
          camera.updateMatrixWorld();

          let minX = Infinity;
          let maxX = -Infinity;
          let minY = Infinity;
          let maxY = -Infinity;
          const v = new THREE.Vector3();
          for (const p of mundo) {
            v.copy(p).project(camera);
            const sx = (v.x * 0.5 + 0.5) * vw;
            const sy = (-v.y * 0.5 + 0.5) * vh;
            minX = Math.min(minX, sx);
            maxX = Math.max(maxX, sx);
            minY = Math.min(minY, sy);
            maxY = Math.max(maxY, sy);
          }
          const cx = (minX + maxX) / 2;
          const cy = (minY + maxY) / 2;
          const ax = (area.x0 + area.x1) / 2;
          const ay = (area.y0 + area.y1) / 2;

          expect(Math.abs(cx - ax), `colchão deslocado na horizontal: centro ${Math.round(cx)} vs área ${Math.round(ax)}`).toBeLessThanOrEqual(vw * 0.08);
          expect(Math.abs(cy - ay), `colchão deslocado na vertical: centro ${Math.round(cy)} vs área ${Math.round(ay)}`).toBeLessThanOrEqual(vh * 0.08);
          expect(minX, 'colchão saiu pela esquerda da área livre').toBeGreaterThanOrEqual(area.x0 - 1);
          expect(maxX, 'colchão saiu pela direita da área livre').toBeLessThanOrEqual(area.x1 + 1);
          expect(minY, 'colchão invadiu o topo (header/palavra)').toBeGreaterThanOrEqual(area.y0 - 1);
          expect(maxY, 'colchão invadiu o texto inferior').toBeLessThanOrEqual(area.y1 + 1);

          // Não pode ficar minúsculo: ocupa >= 35% da largura OU da altura da área livre
          const ocupaL = (maxX - minX) / (area.x1 - area.x0);
          const ocupaA = (maxY - minY) / (area.y1 - area.y0);
          expect(Math.max(ocupaL, ocupaA), 'colchão pequeno demais na área livre').toBeGreaterThanOrEqual(0.35);
        }
      });
    }
  }
});

describe('T090 — montarCena (celular) usa o enquadramento em vez do deslocamento fixo', () => {
  const src = readFileSync(join(RAIZ, 'src', 'scripts', 'quarto-3d-cena.ts'), 'utf8');

  it('chama pontosColchao e enquadrarPontosNaArea no ramo `movel`, e não mantém o deslocamento fixo oyMovel', () => {
    expect(src, 'pontosColchao não é usado em montarCena').toMatch(/pontosColchao\s*\(/);
    expect(src, 'o deslocamento fixo `oyMovel = vh * 0.24...` deve sair (enquadramento calculado)').not.toMatch(/oyMovel\s*=\s*movel\s*\?\s*vh\s*\*/);
  });

  it('quarto-3d.ts mede o topo do texto inferior e o passa em textoTopo para areaLivreQuarto', () => {
    const q = readFileSync(join(RAIZ, 'src', 'scripts', 'quarto-3d.ts'), 'utf8');
    expect(q).toMatch(/textoTopo/);
  });
});
