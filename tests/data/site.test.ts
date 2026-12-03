import { describe, expect, it } from 'vitest';

// T012 — textos de SEO são conteúdo da empresa e vivem em src/data/site.ts (export `seo`).
// Import dinâmico: enquanto o arquivo não existir, o teste falha com mensagem clara.

const CIDADES = ['Cerqueira César', 'Itaí', 'Avaré'];

async function carregarSeo(): Promise<{ titulo?: unknown; descricao?: unknown } | undefined> {
  const mod = (await import('../../src/data/site.ts')) as { seo?: { titulo?: unknown; descricao?: unknown } };
  return mod.seo;
}

describe('src/data/site.ts — seo', () => {
  it('exporta seo.titulo e seo.descricao como textos não vazios, sem PENDENTE', async () => {
    const seo = await carregarSeo();
    expect(seo, 'export `seo` ausente').toBeDefined();
    for (const campo of ['titulo', 'descricao'] as const) {
      const valor = seo?.[campo];
      expect(typeof valor, campo).toBe('string');
      expect((valor as string).trim(), campo).not.toBe('');
      expect(valor as string, campo).not.toMatch(/PENDENTE/i);
    }
  });

  it('seo.titulo cita o nome da empresa e as três cidades', async () => {
    const titulo = String((await carregarSeo())?.titulo ?? '').normalize('NFC');
    expect(titulo).toContain('Casa Móveis e Colchões');
    for (const c of CIDADES) expect(titulo, c).toContain(c);
  });

  it('seo.descricao cita as três cidades', async () => {
    const descricao = String((await carregarSeo())?.descricao ?? '').normalize('NFC');
    for (const c of CIDADES) expect(descricao, c).toContain(c);
  });
});
