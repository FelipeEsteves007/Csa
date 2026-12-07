import { describe, expect, it } from 'vitest';
import { calcularDeslocamento, magnetismoPermitido } from '../../src/scripts/botao-magnetico';

function janelaFalsa(opcoes: { mouse: boolean; reduzir: boolean }) {
  return {
    matchMedia: (q: string) => ({
      matches: q.includes('prefers-reduced-motion') ? opcoes.reduzir : opcoes.mouse,
    }),
  } as unknown as Pick<Window, 'matchMedia'>;
}

describe('calcularDeslocamento (T080, referência main.js ~984)', () => {
  it('no centro do botão não desloca nada', () => {
    const d = calcularDeslocamento(100, 25, 200, 50);
    expect(d.botao.x).toBeCloseTo(0);
    expect(d.botao.y).toBeCloseTo(0);
    expect(d.rotulo).toBeCloseTo(0);
  });

  it('usa 0.25 em x, 0.35 em y e 0.08 no rótulo (a partir do centro)', () => {
    const d = calcularDeslocamento(200, 0, 200, 50); // dx=100, dy=-25
    expect(d.botao.x).toBeCloseTo(25);
    expect(d.botao.y).toBeCloseTo(-8.75);
    expect(d.rotulo).toBeCloseTo(8);
  });

  it('ponteiro à esquerda/acima desloca para valores negativos', () => {
    const d = calcularDeslocamento(0, 0, 200, 50);
    expect(d.botao.x).toBeLessThan(0);
    expect(d.botao.y).toBeLessThan(0);
    expect(d.rotulo).toBeLessThan(0);
  });

  it('o deslocamento nunca passa de uma fração do tamanho do botão', () => {
    const d = calcularDeslocamento(200, 50, 200, 50);
    expect(Math.abs(d.botao.x)).toBeLessThanOrEqual(100 * 0.25 + 1e-9);
    expect(Math.abs(d.botao.y)).toBeLessThanOrEqual(25 * 0.35 + 1e-9);
  });
});

describe('magnetismoPermitido', () => {
  it('liga com mouse e sem reduzir movimento', () => {
    expect(magnetismoPermitido(janelaFalsa({ mouse: true, reduzir: false }))).toBe(true);
  });
  it('desliga com prefers-reduced-motion', () => {
    expect(magnetismoPermitido(janelaFalsa({ mouse: true, reduzir: true }))).toBe(false);
  });
  it('desliga em ponteiro grosso / sem hover (celular)', () => {
    expect(magnetismoPermitido(janelaFalsa({ mouse: false, reduzir: false }))).toBe(false);
  });
  it('desliga quando as duas condições falham', () => {
    expect(magnetismoPermitido(janelaFalsa({ mouse: false, reduzir: true }))).toBe(false);
  });
});
