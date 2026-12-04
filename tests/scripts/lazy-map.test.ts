import { describe, expect, it } from 'vitest';
import { montarEmbedUrl, temComoChegar, temMapa } from '../../src/scripts/lazy-map';
import { rotulos } from '../../src/data/site';

// T037 — Mapa sob demanda (SPEC F04, CA10, CA11; DA-16). Lógica pura, sem DOM.
// O comportamento de clique (criar o iframe) fica para o e2e da T038.

const ENDERECO = 'Rua Fictícia, 1 - Centro, Cidade Fictícia - SP';
const PEND = 'PENDENTE: dado fictício de teste';

describe('montarEmbedUrl', () => {
  it('monta a URL de embed com a consulta codificada', () => {
    expect(montarEmbedUrl(ENDERECO)).toBe(
      `https://www.google.com/maps?q=${encodeURIComponent(ENDERECO)}&output=embed`,
    );
  });

  it('codifica caracteres especiais (&, #, acentos, espaços)', () => {
    const url = montarEmbedUrl('A & B #1, Avaré');
    expect(url).toContain('q=A%20%26%20B%20%231%2C%20Avar%C3%A9');
    expect(url.endsWith('&output=embed')).toBe(true);
  });

  it('lança erro para consulta vazia', () => {
    expect(() => montarEmbedUrl('')).toThrow();
  });

  it('lança erro para consulta PENDENTE', () => {
    expect(() => montarEmbedUrl(PEND)).toThrow();
  });
});

describe('temMapa', () => {
  it('true com endereço real', () => {
    expect(temMapa({ endereco: ENDERECO })).toBe(true);
  });
  it('false com endereço PENDENTE', () => {
    expect(temMapa({ endereco: PEND })).toBe(false);
  });
});

describe('temComoChegar', () => {
  it('true com link real', () => {
    expect(temComoChegar({ mapa: { linkComoChegar: 'https://maps.app.goo.gl/exemplo' } })).toBe(true);
  });
  it('false com link PENDENTE', () => {
    expect(temComoChegar({ mapa: { linkComoChegar: PEND } })).toBe(false);
  });
});

describe('rótulos (src/data/site.ts)', () => {
  it('verMapa e comoChegar', () => {
    expect(rotulos.verMapa).toBe('Ver mapa');
    expect(rotulos.comoChegar).toBe('Como chegar');
  });
});

describe('rótulos com cidade (src/data/site.ts)', () => {
  it('tituloMapa', () => {
    expect(rotulos.tituloMapa('Avaré')).toBe('Mapa da loja de Avaré');
  });
  it('verMapaDe', () => {
    expect(rotulos.verMapaDe('Avaré')).toBe('Ver mapa da loja de Avaré');
  });
  it('comoChegarA', () => {
    expect(rotulos.comoChegarA('Itaí')).toBe('Como chegar à loja de Itaí');
  });
});
