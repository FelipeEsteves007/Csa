import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';

// T050 — X01 "montagem em camadas", componente isolado (tasks.md T050; SPEC X01/CA20; design.md linha 03b, M07).
// Container API (a flag não pode ser ligada no build de teste).
//
// CONTRATO (src/components/experiments/LayersBuild.astro):
//   - <section id="camadas" data-experimento="camadas" data-anim="camadas" aria-labelledby="<id do h2>">
//   - um <h2> com id igual ao aria-labelledby, e texto não vazio
//   - [data-camada-contador] com "01 / 05" no HTML inicial
//   - 5 elementos [data-camada] (baixo -> cima: base/molas, espuma, conforto, pillow top, tecido), cada um com
//     nome e frase curta (texto não vazio)
//   - sem <form>, sem preço (R$), sem link wa.me, sem cor literal (cores só por tokens), nada oculto sem JS

async function renderizar(): Promise<string> {
  let mod: { default?: unknown };
  try {
    mod = (await import('../../../src/components/experiments/LayersBuild.astro')) as { default?: unknown };
  } catch (e) {
    throw new Error(`LayersBuild.astro ainda não existe ou não compila: ${(e as Error).message}`);
  }
  expect(mod.default, 'LayersBuild.astro sem export default').toBeTruthy();
  const container = await AstroContainer.create();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return container.renderToString(mod.default as any);
}

const semScripts = (h: string) =>
  h.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');
const txt = (h: string) => h.replace(/<(script|style)[\s\S]*?<\/\1>/gi, '').replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

/** Trechos de cada [data-camada], na ordem do documento (até o início do próximo ou o fim da section). */
function camadas(h: string): string[] {
  const partes = semScripts(h).split(/(?=<[a-z0-9]+\b[^>]*\bdata-camada(?:=|\s|>))/i).slice(1);
  return partes;
}

describe('LayersBuild.astro — estrutura', () => {
  it('uma <section id="camadas" data-experimento="camadas" data-anim="camadas">', async () => {
    const html = semScripts(await renderizar());
    expect(html.match(/<section\b/gi) ?? []).toHaveLength(1);
    const abertura = html.match(/<section\b[^>]*>/i)![0];
    expect(abertura).toMatch(/\bid="camadas"/);
    expect(abertura).toMatch(/\bdata-experimento="camadas"/);
    expect(abertura).toMatch(/\bdata-anim="camadas"/);
    expect(abertura).toMatch(/\baria-labelledby="[^"]+"/);
  });

  it('h2 único, ligado por aria-labelledby, com texto', async () => {
    const html = semScripts(await renderizar());
    const id = html.match(/<section\b[^>]*\baria-labelledby="([^"]+)"/i)![1];
    const h2 = [...html.matchAll(/<h2\b([^>]*)>([\s\S]*?)<\/h2>/gi)];
    expect(h2).toHaveLength(1);
    expect(h2[0][1]).toContain(`id="${id}"`);
    expect(txt(h2[0][2]).length).toBeGreaterThan(0);
  });

  it('contador inicial visível "01 / 05"', async () => {
    const html = semScripts(await renderizar());
    const m = html.match(/<([a-z0-9]+)\b[^>]*\bdata-camada-contador\b[^>]*>([\s\S]*?)<\/\1>/i);
    expect(m, 'elemento [data-camada-contador] ausente').not.toBeNull();
    expect(txt(m![2])).toBe('01 / 05');
  });

  it('5 camadas [data-camada], cada uma com nome e frase (texto)', async () => {
    const lista = camadas(await renderizar());
    expect(lista).toHaveLength(5);
    const textos = lista.map((c) => txt(c));
    for (const t of textos) expect(t.length, 'camada sem texto').toBeGreaterThan(10);
    expect(new Set(textos).size, 'camadas com textos repetidos').toBe(5);
  });

  it('as camadas aparecem na ordem de baixo para cima: base/molas primeiro, tecido por último', async () => {
    const lista = camadas(await renderizar()).map((c) => txt(c).toLowerCase());
    expect(lista[0]).toMatch(/base|mola/);
    expect(lista[1]).toMatch(/espuma/);
    expect(lista[2]).toMatch(/conforto/);
    expect(lista[3]).toMatch(/pillow/);
    expect(lista[4]).toMatch(/tecido/);
  });
});

describe('LayersBuild.astro — regras do projeto', () => {
  it('sem <form>, preço, PENDENTE nem link de WhatsApp', async () => {
    const html = semScripts(await renderizar());
    expect(html).not.toMatch(/<form\b|R\$|PENDENTE|wa\.me|api\.whatsapp/i);
  });

  it('sem cor literal (hex/rgb/hsl) no HTML: cores só por tokens', async () => {
    const html = semScripts(await renderizar());
    expect(html).not.toMatch(/(?:style|fill|stroke|stop-color|flood-color)="[^"]*#[0-9a-f]{3,8}\b/i);
    expect(html).not.toMatch(/\b(?:rgb|rgba|hsl|hsla)\(/i);
  });

  it('sem JS tudo visível: nada hidden / display:none / opacity:0 no HTML estático', async () => {
    const html = semScripts(await renderizar());
    expect(html).not.toMatch(/\bhidden\b|display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0\b/i);
  });
});
