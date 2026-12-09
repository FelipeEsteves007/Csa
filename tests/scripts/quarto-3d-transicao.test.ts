import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { caixaBaseCamaNaTransicao, caixaColchaoNaTransicao } from '../../src/scripts/quarto-3d-cena';

// T090 (item 2) — Na transição da etapa 01 "Descanso" para a 02 "Estrutura" a base da cama atravessava o colchão
// (print 2026-12-09-cama-passando-dentro-colchao.png). Esta prova é geométrica e pura (sem WebGL).
//
// CONTRATO para o Dev (exports de src/scripts/quarto-3d-cena.ts):
//   type Caixa = { min: { x: number; y: number; z: number }; max: { x: number; y: number; z: number } };
//   caixaColchaoNaTransicao(progresso: number): Caixa
//       AABB MUNDIAL do colchão FECHADO (explodir = 0, camadas juntas) durante a transição 01 -> 02, com
//       progresso 0 (colchão no ponto onde a etapa 01 o deixa, em `S`) a 1 (pousado na cama: mx -0.4, my 0.4, mz -0.94).
//       Deve incluir a rotação em Y (mry) no AABB (use a circunscrita se preferir: conservador).
//   caixaBaseCamaNaTransicao(progresso: number): Caixa & { visivel: boolean }
//       AABB MUNDIAL só da BASE/estrutura da cama (laje 1.66 x 0.30 x 2.04, centro local y 0.25), com `visivel` igual a
//       `obj.visible` do `chegar(cama)` naquele progresso. Em progresso 1 a cama está em casa (x -0.4, z -0.95).
//   `progresso` é a fração do TEMPO da transição (0 = B[1], 1 = fim das animações de colchão/cama, ~B[1] + 1.35 s).
//   A timeline do quarto deve ser montada A PARTIR destas mesmas funções/constantes (nada de números duplicados que
//   possam divergir): o teste estrutural no fim confere que o código as usa.

const RAIZ = fileURLToPath(new URL('../..', import.meta.url));
const EPS = 0.005;

type Caixa = { min: { x: number; y: number; z: number }; max: { x: number; y: number; z: number } };

const sobrepoe = (a: Caixa, b: Caixa, eixo: 'x' | 'y' | 'z'): number => Math.min(a.max[eixo], b.max[eixo]) - Math.max(a.min[eixo], b.min[eixo]);

function amostras(n: number): number[] {
  return Array.from({ length: n + 1 }, (_, i) => i / n);
}

describe('T090 — transição 01 -> 02: a base da cama nunca atravessa o colchão', () => {
  for (const n of [20, 400]) {
    it(`${n} amostras de progresso: nenhuma interpenetração 3D entre o colchão e a base (visível)`, () => {
      for (const p of amostras(n)) {
        const c = caixaColchaoNaTransicao(p);
        const b = caixaBaseCamaNaTransicao(p);
        if (!b.visivel) continue;
        const ox = sobrepoe(c, b, 'x');
        const oy = sobrepoe(c, b, 'y');
        const oz = sobrepoe(c, b, 'z');
        const dentro = ox > EPS && oy > EPS && oz > EPS;
        expect(
          dentro,
          `p=${p.toFixed(3)}: colchão [y ${c.min.y.toFixed(3)}..${c.max.y.toFixed(3)}] atravessa a base [y ${b.min.y.toFixed(3)}..${b.max.y.toFixed(3)}] (sobreposição x ${ox.toFixed(2)}, y ${oy.toFixed(3)}, z ${oz.toFixed(2)})`,
        ).toBe(false);
      }
    });

    it(`${n} amostras: enquanto se sobrepõem em X/Z, o fundo do colchão fica >= topo da base (colchão por cima)`, () => {
      for (const p of amostras(n)) {
        const c = caixaColchaoNaTransicao(p);
        const b = caixaBaseCamaNaTransicao(p);
        if (!b.visivel) continue;
        if (sobrepoe(c, b, 'x') > EPS && sobrepoe(c, b, 'z') > EPS) {
          expect(c.min.y, `p=${p.toFixed(3)}: fundo do colchão (${c.min.y.toFixed(3)}) abaixo do topo da base (${b.max.y.toFixed(3)})`).toBeGreaterThanOrEqual(b.max.y - EPS);
        }
      }
    });
  }

  it('no fim (progresso 1) o colchão está pousado sobre a base: fundo = topo (0.40), centrado na cama, cama visível', () => {
    const c = caixaColchaoNaTransicao(1);
    const b = caixaBaseCamaNaTransicao(1);
    expect(b.visivel).toBe(true);
    expect(b.max.y).toBeCloseTo(0.4, 2);
    expect(c.min.y).toBeCloseTo(0.4, 2);
    expect((c.min.x + c.max.x) / 2).toBeCloseTo(-0.4, 1);
    expect((c.min.z + c.max.z) / 2).toBeCloseTo(-0.94, 1);
    expect(c.max.y - c.min.y).toBeCloseTo(0.357, 2); // colchão fechado: altura 0.357
    // base da cama em casa: 1.66 x 2.04
    expect(b.max.x - b.min.x).toBeCloseTo(1.66, 1);
    expect(b.max.z - b.min.z).toBeCloseTo(2.04, 1);
  });

  it('no início (progresso 0) a cama ainda não aparece ou não está sob o colchão', () => {
    const c = caixaColchaoNaTransicao(0);
    const b = caixaBaseCamaNaTransicao(0);
    if (b.visivel) expect(sobrepoe(c, b, 'x') > EPS && sobrepoe(c, b, 'z') > EPS && sobrepoe(c, b, 'y') > EPS).toBe(false);
  });

  it('a cama aparece em algum momento da transição (a animação não foi removida para "resolver" a colisão)', () => {
    expect(amostras(100).some((p) => caixaBaseCamaNaTransicao(p).visivel)).toBe(true);
  });

  it('o colchão só se move para baixo/para o centro da cama: o y final é menor que o inicial (ele desce e pousa)', () => {
    expect(caixaColchaoNaTransicao(1).min.y).toBeLessThan(caixaColchaoNaTransicao(0).min.y);
  });

  it('a AABB do colchão tem dimensões coerentes (colchão fechado 1.58 x 0.357 x 1.98, no mínimo)', () => {
    for (const p of [0, 0.5, 1]) {
      const c = caixaColchaoNaTransicao(p);
      expect(c.max.y - c.min.y).toBeGreaterThanOrEqual(0.357 - 0.01);
      expect(Math.min(c.max.x - c.min.x, c.max.z - c.min.z)).toBeGreaterThanOrEqual(1.58 - 0.01);
    }
  });
});

describe('T090 — a timeline de montarCena usa as funções puras da transição', () => {
  it('quarto-3d-cena.ts referencia caixaColchaoNaTransicao e caixaBaseCamaNaTransicao fora das próprias definições', () => {
    const src = readFileSync(join(RAIZ, 'src', 'scripts', 'quarto-3d-cena.ts'), 'utf8');
    for (const nome of ['caixaColchaoNaTransicao', 'caixaBaseCamaNaTransicao']) {
      const usos = src.split(nome).length - 1;
      expect(usos, `${nome} deve ser definido E usado pela timeline (>= 2 ocorrências)`).toBeGreaterThanOrEqual(2);
    }
  });
});
