import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';

// T053 — X01 "quarto se montando" (tasks.md T053; SPEC CA20). Container API (flag não liga no build de teste).
//
// CONTRATO src/components/experiments/QuartoBuild.astro (seção própria: celular / reduced-motion / sem JS):
//   - uma <section id="quarto" data-experimento="quarto" data-anim="quarto" aria-labelledby="<id do h2>">
//   - um único <h2> com esse id e texto = quartoSecao.titulo (src/data/site.ts)
//   - um <svg aria-hidden="true"> decorativo com:
//       base do cômodo sempre visível: [data-base="piso"], [data-base="parede"], [data-base="janela"]
//       cinco [data-movel] nesta ordem: cama, colchao, criado-mudo, guarda-roupa, tapete
//       as 5 [data-camada] (as da T050) ficam DEPOIS de data-movel="colchao" e ANTES de data-movel="criado-mudo"
//       [data-luminaria] depois de data-movel="criado-mudo" e antes de "guarda-roupa"
//       [data-quadro] depois de data-movel="tapete"
//     cores só por var(--cm-...), nenhum hex/rgb/hsl
//   - FORA do svg, uma lista de texto acessível (<ul>/<ol>) com 5 <li>, um por móvel (nome do móvel em cada um)
//   - sem <form>, preço (R$), PENDENTE, link wa.me; sem hidden/display:none/opacity:0 estático (sem JS tudo visível)
//
// CONTRATO src/components/experiments/QuartoFundo.astro (palco fixo, computador):
//   - raiz com data-anim="quarto-fundo" e aria-hidden="true"; contém os 5 [data-movel] na mesma ordem, a base
//     ([data-base=piso|parede|janela]), [data-luminaria], [data-quadro] e as 5 [data-camada]
//   - nenhum id="quarto" (não duplica a seção), nenhuma cor literal, nenhum texto de preço, nenhum <h1>-<h6>, <a>, <button>

async function renderizar(arquivo: 'QuartoBuild' | 'QuartoFundo'): Promise<string> {
  let mod: { default?: unknown };
  try {
    mod = (await (arquivo === 'QuartoBuild'
      ? import('../../../src/components/experiments/QuartoBuild.astro')
      : import('../../../src/components/experiments/QuartoFundo.astro'))) as { default?: unknown };
  } catch (e) {
    throw new Error(`${arquivo}.astro ainda não existe ou não compila: ${(e as Error).message}`);
  }
  expect(mod.default, `${arquivo}.astro sem export default`).toBeTruthy();
  const container = await AstroContainer.create();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return container.renderToString(mod.default as any);
}

const semScripts = (h: string) =>
  h.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');
const txt = (h: string) => h.replace(/<(script|style)[\s\S]*?<\/\1>/gi, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
const MOVEIS = ['cama', 'colchao', 'criado-mudo', 'guarda-roupa', 'tapete'];

function posicoes(html: string, attr: string): number[] {
  return [...html.matchAll(new RegExp(`<[a-z0-9]+\\b[^>]*\\b${attr}(?:=|\\s|>|/)`, 'gi'))].map((m) => m.index!);
}
function posMovel(html: string, id: string): number {
  const m = html.match(new RegExp(`<[a-z0-9]+\\b[^>]*\\bdata-movel="${id}"`, 'i'));
  return m ? m.index! : -1;
}
function idsMoveis(html: string): string[] {
  return [...html.matchAll(/\bdata-movel="([^"]+)"/gi)].map((m) => m[1]);
}
function checarSvgCompleto(html: string) {
  expect(idsMoveis(html)).toEqual(MOVEIS);
  for (const b of ['piso', 'parede', 'janela']) expect(html, `base ${b} ausente`).toMatch(new RegExp(`\\bdata-base="${b}"`));
  expect(posicoes(html, 'data-camada')).toHaveLength(5);
  expect(posicoes(html, 'data-luminaria')).toHaveLength(1);
  expect(posicoes(html, 'data-quadro')).toHaveLength(1);
  const [colchao, criado, guarda, tapete] = ['colchao', 'criado-mudo', 'guarda-roupa', 'tapete'].map((i) => posMovel(html, i));
  for (const c of posicoes(html, 'data-camada')) {
    expect(c).toBeGreaterThan(colchao);
    expect(c).toBeLessThan(criado);
  }
  const lum = posicoes(html, 'data-luminaria')[0];
  expect(lum).toBeGreaterThan(criado);
  expect(lum).toBeLessThan(guarda);
  expect(posicoes(html, 'data-quadro')[0]).toBeGreaterThan(tapete);
}
const semAriaHidden = (h: string) => h.replace(/aria-hidden="true"/gi, '');

describe('QuartoBuild.astro — estrutura', () => {
  it('uma <section id="quarto" data-experimento="quarto" data-anim="quarto">', async () => {
    const html = semScripts(await renderizar('QuartoBuild'));
    expect(html.match(/<section\b/gi) ?? []).toHaveLength(1);
    const abertura = html.match(/<section\b[^>]*>/i)![0];
    expect(abertura).toMatch(/\bid="quarto"/);
    expect(abertura).toMatch(/\bdata-experimento="quarto"/);
    expect(abertura).toMatch(/\bdata-anim="quarto"/);
    expect(abertura).toMatch(/\baria-labelledby="[^"]+"/);
  });

  it('h2 único ligado por aria-labelledby, com o título de quartoSecao', async () => {
    const html = semScripts(await renderizar('QuartoBuild'));
    const id = html.match(/<section\b[^>]*\baria-labelledby="([^"]+)"/i)![1];
    const h2 = [...html.matchAll(/<h2\b([^>]*)>([\s\S]*?)<\/h2>/gi)];
    expect(h2).toHaveLength(1);
    expect(h2[0][1]).toContain(`id="${id}"`);
    const { quartoSecao } = (await import('../../../src/data/site')) as { quartoSecao?: { titulo: string } };
    expect(quartoSecao?.titulo, 'quartoSecao.titulo ausente em site.ts').toBeTruthy();
    expect(txt(h2[0][2])).toBe(quartoSecao!.titulo);
  });

  it('svg decorativo aria-hidden com móveis, base, camadas, luminária e quadro na ordem', async () => {
    const html = semScripts(await renderizar('QuartoBuild'));
    const svg = html.match(/<svg\b[^>]*>/i);
    expect(svg, 'nenhum <svg>').not.toBeNull();
    expect(svg![0]).toMatch(/aria-hidden="true"/);
    const fim = html.search(/<\/svg>/i);
    expect(fim).toBeGreaterThan(-1);
    checarSvgCompleto(html.slice(svg!.index!, fim));
  });

  it('lista de texto acessível (fora do svg) com 5 itens, um por móvel', async () => {
    const html = semScripts(await renderizar('QuartoBuild'));
    const semSvg = html.replace(/<svg\b[\s\S]*?<\/svg>/gi, '');
    const lista = semSvg.match(/<(ul|ol)\b[^>]*>([\s\S]*?)<\/\1>/i);
    expect(lista, 'lista <ul>/<ol> ausente fora do svg').not.toBeNull();
    const itens = [...lista![2].matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)].map((m) => txt(m[1]));
    expect(itens).toHaveLength(5);
    for (const t of itens) expect(t.length).toBeGreaterThan(10);
    expect(new Set(itens).size).toBe(5);
    const baixo = itens.map((t) => t.toLowerCase());
    expect(baixo[0]).toMatch(/cama/);
    expect(baixo[1]).toMatch(/colch/);
    expect(baixo[2]).toMatch(/criado/);
    expect(baixo[3]).toMatch(/guarda/);
    expect(baixo[4]).toMatch(/tapete/);
  });
});

describe('QuartoBuild.astro — regras do projeto', () => {
  it('sem <form>, preço, PENDENTE nem link de WhatsApp', async () => {
    const html = semScripts(await renderizar('QuartoBuild'));
    expect(html).not.toMatch(/<form\b|R\$|PENDENTE|wa\.me|api\.whatsapp/i);
  });

  it('cores só por tokens: usa var(--cm-...) e nenhuma cor literal', async () => {
    const html = semScripts(await renderizar('QuartoBuild'));
    expect(html).toMatch(/var\(--cm-/);
    expect(html).not.toMatch(/(?:style|fill|stroke|stop-color|flood-color)="[^"]*#[0-9a-f]{3,8}\b/i);
    expect(html).not.toMatch(/\b(?:rgb|rgba|hsl|hsla)\(/i);
  });

  it('sem JS tudo visível: nada hidden / display:none / opacity:0 no HTML estático', async () => {
    const html = semAriaHidden(semScripts(await renderizar('QuartoBuild')));
    expect(html).not.toMatch(/\bhidden\b|display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0\b/i);
  });
});

describe('QuartoFundo.astro — versão de fundo (palco fixo)', () => {
  it('raiz data-anim="quarto-fundo" e aria-hidden="true"', async () => {
    const html = semScripts(await renderizar('QuartoFundo'));
    const raiz = html.match(/<[a-z0-9]+\b[^>]*>/i)![0];
    expect(raiz).toMatch(/\bdata-anim="quarto-fundo"/);
    expect(raiz).toMatch(/aria-hidden="true"/);
  });

  it('contém o quarto completo na mesma ordem', async () => {
    const html = semScripts(await renderizar('QuartoFundo'));
    checarSvgCompleto(html);
  });

  it('decorativo: sem id="quarto", títulos, links, botões, preço nem cor literal', async () => {
    const html = semScripts(await renderizar('QuartoFundo'));
    expect(html).not.toMatch(/id="quarto"/);
    expect(html).not.toMatch(/<h[1-6]\b|<a\b|<button\b|<form\b|R\$|PENDENTE|wa\.me/i);
    expect(html).toMatch(/var\(--cm-/);
    expect(html).not.toMatch(/(?:style|fill|stroke|stop-color|flood-color)="[^"]*#[0-9a-f]{3,8}\b/i);
    expect(html).not.toMatch(/\b(?:rgb|rgba|hsl|hsla)\(/i);
  });
});
