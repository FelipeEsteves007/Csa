import { describe, expect, it } from 'vitest';
import { CLASSE_VIDRO, LIMITE_VIDRO_PX, deveSerVidro } from '../../src/scripts/header-vidro';

describe('deveSerVidro (T080, referência main.js ~728: scrollY > 40)', () => {
  it('limite é 40px e a classe é is-glass', () => {
    expect(LIMITE_VIDRO_PX).toBe(40);
    expect(CLASSE_VIDRO).toBe('is-glass');
  });
  it('no topo o header é sólido', () => {
    expect(deveSerVidro(0)).toBe(false);
  });
  it('exatamente 40px ainda é sólido (estritamente maior)', () => {
    expect(deveSerVidro(40)).toBe(false);
  });
  it('acima de 40px vira vidro', () => {
    expect(deveSerVidro(41)).toBe(true);
    expect(deveSerVidro(2000)).toBe(true);
  });
  it('volta a ser sólido ao rolar de volta', () => {
    expect(deveSerVidro(500)).toBe(true);
    expect(deveSerVidro(10)).toBe(false);
  });
});
