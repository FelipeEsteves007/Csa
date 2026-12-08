import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  FORCA_TILT,
  calcularInclinacao,
  formatarTransformCard,
  formatarTransformImagem,
  inclinacaoPermitida,
} from '../../src/scripts/tilt-card';

// T087 — Inclinação 3D no mouse para cards [data-tilt] (Destaques e Depoimentos; DA-1, DA-22;
// efeito de specs/referencia/main.js ~l.962–971). Só com hover: hover e sem prefers-reduced-motion;
// mexe apenas em `transform` e não importa GSAP/Lenis.

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const ARQUIVO = resolve(ROOT, 'src/scripts/tilt-card.ts');

function janelaFalsa(opcoes: { hover: boolean; reduzir: boolean }) {
  return {
    matchMedia: (q: string) => ({
      matches: q.includes('prefers-reduced-motion') ? opcoes.reduzir : opcoes.hover,
    }),
  } as unknown as Pick<Window, 'matchMedia'>;
}

describe('calcularInclinacao (T087, referência main.js ~966-968)', () => {
  it('no centro do card não inclina nem desloca a imagem', () => {
    const r = calcularInclinacao(150, 200, 300, 400);
    expect(r.rx).toBeCloseTo(0);
    expect(r.ry).toBeCloseTo(0);
    expect(r.imgX).toBeCloseTo(0);
    expect(r.imgY).toBeCloseTo(0);
  });

  it('usa a mesma proporção da referência (ry = nx * 12, rx = -ny * 10, imagem = -nx * 14 / -ny * 14)', () => {
    // Canto superior direito: nx = +0.5, ny = -0.5
    const r = calcularInclinacao(300, 0, 300, 400);
    expect(r.ry).toBeCloseTo(0.5 * FORCA_TILT.rotY);
    expect(r.rx).toBeCloseTo(0.5 * FORCA_TILT.rotX);
    expect(r.imgX).toBeCloseTo(-0.5 * FORCA_TILT.imagem);
    expect(r.imgY).toBeCloseTo(0.5 * FORCA_TILT.imagem);
  });

  it('canto inferior esquerdo inclina para o lado oposto', () => {
    const r = calcularInclinacao(0, 400, 300, 400);
    expect(r.ry).toBeLessThan(0);
    expect(r.rx).toBeLessThan(0);
    expect(r.imgX).toBeGreaterThan(0);
    expect(r.imgY).toBeLessThan(0);
  });

  it('limita coordenadas fora da área do card para não exagerar na rotação', () => {
    const r = calcularInclinacao(999, -500, 300, 400);
    expect(Math.abs(r.ry)).toBeLessThanOrEqual(FORCA_TILT.rotY * 0.5 + 1e-9);
    expect(Math.abs(r.rx)).toBeLessThanOrEqual(FORCA_TILT.rotX * 0.5 + 1e-9);
    expect(Math.abs(r.imgX)).toBeLessThanOrEqual(FORCA_TILT.imagem * 0.5 + 1e-9);
    expect(Math.abs(r.imgY)).toBeLessThanOrEqual(FORCA_TILT.imagem * 0.5 + 1e-9);
  });

  it('dimensões inválidas (<= 0) devolvem zeros sem NaN', () => {
    const r = calcularInclinacao(10, 10, 0, -5);
    expect(r).toEqual({ rx: 0, ry: 0, imgX: 0, imgY: 0 });
  });
});

describe('formatarTransformCard e formatarTransformImagem', () => {
  it('monta transform 3D do card e escala + deslocamento da imagem', () => {
    const inc = calcularInclinacao(300, 0, 300, 400);
    expect(formatarTransformCard(inc)).toBe('rotateY(6.00deg) rotateX(5.00deg) translateZ(10px)');
    expect(formatarTransformImagem(inc)).toBe('scale(1.08) translate(-7.00px, 7.00px)');
  });
});

describe('inclinacaoPermitida', () => {
  it('liga com hover: hover e sem reduzir movimento', () => {
    expect(inclinacaoPermitida(janelaFalsa({ hover: true, reduzir: false }))).toBe(true);
  });

  it('desliga com prefers-reduced-motion: reduce', () => {
    expect(inclinacaoPermitida(janelaFalsa({ hover: true, reduzir: true }))).toBe(false);
  });

  it('desliga sem hover (celular / toque)', () => {
    expect(inclinacaoPermitida(janelaFalsa({ hover: false, reduzir: false }))).toBe(false);
  });
});

describe('tilt-card.ts: regras do projeto', () => {
  it('não importa gsap nem lenis e só mexe em transform', () => {
    expect(existsSync(ARQUIVO), 'src/scripts/tilt-card.ts ausente').toBe(true);
    const fonte = readFileSync(ARQUIVO, 'utf8');
    expect(fonte).not.toMatch(/\bfrom\s+['"](?:gsap|lenis)/);
    expect(fonte).toMatch(/\.style\.transform\b/);
  });
});
