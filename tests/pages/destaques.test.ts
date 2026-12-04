import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { rotulos } from '../../src/data/site';

// T033 — Destaques (tasks.md T033; SPEC CA01, CA05; specs/design.md §1.2 e §2.2 item 03).
// Teste sobre o HTML publicado (dist/index.html — o build roda antes dos testes).
//
// Contrato (src/components/sections/Destaques.astro, logo depois de <Sobre /> no <main>):
//   - <section id="destaques" aria-labelledby="destaques-titulo"> (alvo do link "Destaques" — T030);
//   - exatamente um <h2 id="destaques-titulo">{destaquesSecao.titulo}</h2> (novo export em site.ts);
//   - <ul data-destaques-faixa> com um <li data-produto-id="<id>"> por produto de src/content/produtos,
//     na ordem de `ordem`; cada card: <img> do <Image> (src /_astro/, webp/avif, alt = nome, lazy,
//     width/height), <h3> com o nome, a categoria como texto, e o botão de WhatsApp sem loja
//     (<button data-abre-seletor data-produto="<nome>"> com aria-label que inclui o nome e o rótulo visível);
//   - data-anim declarado, nada oculto no HTML estático; sem preço, <form>, <iframe>.

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const html = readFileSync(resolve(ROOT, 'dist/index.html'), 'utf8');
const semScripts = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');
const ARQUIVO = resolve(ROOT, 'src/components/sections/Destaques.astro');
const DIR_PRODUTOS = resolve(ROOT, 'src/content/produtos');

type Produto = { id: string; nome: string; categoria: string; ordem: number; imagem: string };

const produtos: Produto[] = (existsSync(DIR_PRODUTOS) ? readdirSync(DIR_PRODUTOS) : [])
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(resolve(DIR_PRODUTOS, f), 'utf8')) as Produto)
  .sort((a, b) => a.ordem - b.ordem);

const { destaquesSecao } = (await import('../../src/data/site')) as { destaquesSecao?: { titulo?: string } };

function titulo(): string {
  expect(destaquesSecao, 'export `destaquesSecao` ausente em src/data/site.ts').toBeDefined();
  expect(typeof destaquesSecao!.titulo).toBe('string');
  expect(destaquesSecao!.titulo!.trim()).not.toBe('');
  return destaquesSecao!.titulo!;
}

function lerAtributos(trecho: string): Record<string, string | true> {
  const attrs: Record<string, string | true> = {};
  const re = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  for (const m of trecho.matchAll(re)) {
    const valor = m[2] ?? m[3] ?? m[4];
    attrs[m[1].toLowerCase()] = valor === undefined ? true : decodificar(valor);
  }
  return attrs;
}

function decodificar(s: string): string {
  return s
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

function aberturas(fonte: string, tag: string): Record<string, string | true>[] {
  return [...fonte.matchAll(new RegExp(`<${tag}\\b([^>]*)>`, 'gi'))].map((m) => lerAtributos(m[1]));
}

function texto(trecho: string): string {
  return decodificar(trecho.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim().normalize('NFC');
}

const norm = (s: string) => s.replace(/\s+/g, ' ').trim().normalize('NFC');

function secao(): string {
  const m = semScripts.match(/<section\b([^>]*\bid\s*=\s*["']destaques["'][^>]*)>[\s\S]*?<\/section>/i);
  expect(m, '<section id="destaques"> ausente de dist/index.html').not.toBeNull();
  return m![0];
}

/** Itens <li data-produto-id> da seção: id e trecho interno. */
function cards(): { id: string; interno: string }[] {
  return [...secao().matchAll(/<li\b([^>]*\bdata-produto-id\s*=[^>]*)>([\s\S]*?)<\/li>/gi)].map((m) => ({
    id: String(lerAtributos(m[1])['data-produto-id']),
    interno: m[2],
  }));
}

describe('T033 — destaques: estrutura (CA01)', () => {
  it('há ao menos um produto na coleção (dado do teste)', () => {
    expect(produtos.length).toBeGreaterThan(0);
  });

  it('exatamente um id="destaques", numa <section> dentro do <main>', () => {
    expect([...semScripts.matchAll(/\bid\s*=\s*["']destaques["']/gi)]).toHaveLength(1);
    const main = semScripts.match(/<main\b[^>]*>([\s\S]*)<\/main>/i);
    expect(main).not.toBeNull();
    expect(main![1]).toMatch(/<section\b[^>]*\bid\s*=\s*["']destaques["']/i);
  });

  it('vem logo depois de #sobre', () => {
    const ids = [...semScripts.matchAll(/<section\b([^>]*)>/gi)].map((m) => lerAtributos(m[1]).id);
    const i = ids.indexOf('sobre');
    expect(i, '#sobre ausente').toBeGreaterThanOrEqual(0);
    expect(ids[i + 1], 'a seção depois de Sobre deve ser #destaques').toBe('destaques');
  });

  it('rotulada: aria-labelledby="destaques-titulo" e um único <h2 id="destaques-titulo"> com o título de site.ts', () => {
    const s = secao();
    expect(aberturas(s, 'section')[0]['aria-labelledby']).toBe('destaques-titulo');
    const h2s = aberturas(s, 'h2');
    expect(h2s).toHaveLength(1);
    expect(h2s[0].id).toBe('destaques-titulo');
    const h2 = s.match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/i)!;
    expect(texto(h2[1])).toBe(norm(titulo()));
    expect(aberturas(s, 'h1')).toHaveLength(0);
  });
});

describe('T033 — destaques: lista só da coleção, ordenada (CA05)', () => {
  it('há um <ul> com data-destaques-faixa (gancho da T042)', () => {
    expect(aberturas(secao(), 'ul').some((a) => 'data-destaques-faixa' in a)).toBe(true);
  });

  it('um <li data-produto-id> por produto da coleção, nenhum a mais', () => {
    expect(cards().map((c) => c.id).sort()).toEqual(produtos.map((p) => p.id).sort());
  });

  it('na ordem do campo `ordem`', () => {
    expect(cards().map((c) => c.id)).toEqual(produtos.map((p) => p.id));
  });

  it.each(produtos.map((p) => [p.id, p] as const))('%s: nome em <h3> e categoria visíveis', (id, p) => {
    const card = cards().find((c) => c.id === id);
    expect(card, `card de ${id} ausente`).toBeDefined();
    const h3 = card!.interno.match(/<h3\b[^>]*>([\s\S]*?)<\/h3>/i);
    expect(h3, `<h3> ausente no card ${id}`).not.toBeNull();
    expect(texto(h3![1])).toBe(norm(p.nome));
    expect(texto(card!.interno)).toContain(norm(p.categoria));
  });
});

describe('T033 — destaques: imagem otimizada', () => {
  it.each(produtos.map((p) => [p.id, p] as const))('%s: <Image> do Astro, alt = nome, lazy, width/height', (id, p) => {
    const card = cards().find((c) => c.id === id);
    expect(card).toBeDefined();
    const imgs = aberturas(card!.interno, 'img');
    expect(imgs, 'esperada exatamente 1 <img> por card').toHaveLength(1);
    const img = imgs[0];
    expect(String(img.src)).toMatch(/^\/_astro\/.+\.(webp|avif)(\?.*)?$/i);
    const base = basename(p.imagem).replace(/\.[^.]+$/, '');
    expect(String(img.src), `src deve conter o nome-base da imagem do JSON (${base})`).toContain(base);
    expect(img.alt).toBe(p.nome);
    expect(img.loading).toBe('lazy');
    expect(Number(img.width)).toBeGreaterThan(0);
    expect(Number(img.height)).toBeGreaterThan(0);
  });
});

describe('T033 — destaques: botão de WhatsApp por card (CA03/CA05)', () => {
  it.each(produtos.map((p) => [p.id, p] as const))('%s: <button data-abre-seletor data-produto> com nome acessível correto', (id, p) => {
    const card = cards().find((c) => c.id === id);
    expect(card).toBeDefined();
    const botoes = [...card!.interno.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/gi)];
    expect(botoes, 'esperado exatamente 1 botão por card').toHaveLength(1);
    const attrs = lerAtributos(botoes[0][1]);
    expect(attrs).toHaveProperty('data-abre-seletor');
    expect(attrs['data-produto']).toBe(p.nome);
    expect(attrs.type).toBe('button');
    const visivel = texto(botoes[0][2]);
    expect(visivel).toContain(rotulos.whatsapp);
    const nome = String(attrs['aria-label'] ?? '');
    expect(nome, 'aria-label deve incluir o nome do produto').toContain(p.nome);
    expect(nome, 'label-in-name: aria-label deve conter o texto visível').toContain(visivel);
  });
});

describe('T033 — destaques: sem preço, visível sem JS, animação declarada', () => {
  it('sem preço, <form> e <iframe>', () => {
    const s = secao();
    expect(texto(s)).not.toMatch(/R\$|pre[cç]o/i);
    expect(s).not.toMatch(/<form\b/i);
    expect(s).not.toMatch(/<iframe\b/i);
  });

  it('declara data-anim e nada sai oculto no HTML estático', () => {
    const s = secao();
    expect([...s.matchAll(/\bdata-anim\s*=\s*["']([^"']+)["']/gi)].length).toBeGreaterThan(0);
    for (const m of s.matchAll(/<([a-z][a-z0-9-]*)\b([^>]*)>/gi)) {
      const a = lerAtributos(m[2]);
      expect(a, `<${m[1]}> com hidden`).not.toHaveProperty('hidden');
      expect(a, `<${m[1]}> com inert`).not.toHaveProperty('inert');
      const estilo = typeof a.style === 'string' ? a.style : '';
      expect(estilo, `<${m[1]}> escondido por style`).not.toMatch(/display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0(?:\.0*)?\s*(?:;|$)/i);
    }
  });
});

describe('T033 — Destaques.astro: regras de código', () => {
  const fonte = () => {
    expect(existsSync(ARQUIVO), 'src/components/sections/Destaques.astro ausente').toBe(true);
    return readFileSync(ARQUIVO, 'utf8').normalize('NFC');
  };

  it('lê a coleção produtos, usa <Image> e importa destaquesSecao de site.ts', () => {
    const f = fonte();
    expect(f).toMatch(/getCollection\(\s*['"]produtos['"]/);
    expect(f).toMatch(/from\s+['"]astro:assets['"]/);
    expect(f).toMatch(/import\s*\{[^}]*\bdestaquesSecao\b[^}]*\}\s*from\s+['"][./]*data\/site(\.ts)?['"]/);
  });

  it('título não é hard-coded; sem cor literal no CSS', () => {
    const f = fonte();
    expect(f).not.toContain(norm(titulo()));
    const css = [...f.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join('\n');
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(css).not.toMatch(/\b(rgba?|hsla?)\s*\(/i);
  });
});
