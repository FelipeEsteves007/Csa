import { describe, expect, it } from 'vitest';
import * as site from '../../src/data/site';

// T036 — textos da seção Depoimentos em src/data/site.ts (provisórios, DA-13/DA-1).
// Contrato: export `depoimentosSecao = { titulo: string; subtitulo?: string; origens: { google, instagram, loja } }`.

const s = (
  site as unknown as {
    depoimentosSecao?: {
      titulo?: string;
      subtitulo?: string;
      origens?: Record<string, string>;
      notaAria?: (nota: number) => string;
      verNoGoogle?: string;
      verNoGoogleDe?: (cidade: string) => string;
    };
  }
).depoimentosSecao;

describe('site.depoimentosSecao', () => {
  it('existe com título não vazio, sem preço nem PENDENTE', () => {
    expect(s, 'export `depoimentosSecao` ausente em src/data/site.ts').toBeDefined();
    expect(s!.titulo?.trim()).toBeTruthy();
    expect(JSON.stringify(s)).not.toMatch(/R\$|PENDENTE/);
  });

  it('tem rótulo legível, distinto e não vazio para as 3 origens', () => {
    const o = s?.origens;
    expect(o, '`depoimentosSecao.origens` ausente').toBeDefined();
    const valores = ['google', 'instagram', 'loja'].map((k) => o![k]);
    for (const v of valores) expect(v?.trim()).toBeTruthy();
    expect(new Set(valores).size).toBe(3);
    expect(Object.keys(o!).sort()).toEqual(['google', 'instagram', 'loja']);
  });

  it('se houver subtítulo, não é vazio', () => {
    if (s?.subtitulo !== undefined) expect(s.subtitulo.trim()).not.toBe('');
  });

  it('DA-1: rótulos de estrelas e "Ver avaliações no Google"', () => {
    expect(s?.verNoGoogle?.trim()).toBeTruthy();
    expect(typeof s?.verNoGoogleDe).toBe('function');
    expect(s!.verNoGoogleDe!('Avaré')).toContain('Avaré');
    expect(typeof s?.notaAria).toBe('function');
    expect(s!.notaAria!(5)).toContain('5');
  });
});
