import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// T034 — Parceiros (tasks.md T034; SPEC F06, CA07; specs/design.md §2.2 e §4.3).
// Teste sobre o HTML publicado (dist/index.html).
//
// Contrato (src/components/sections/Parceiros.astro, logo depois de <Destaques /> no <main>):
//   - <section id="parceiros" aria-labelledby="parceiros-titulo">, um único <h2 id="parceiros-titulo">
//     com parceirosSecao.titulo (site.ts);
//   - um elemento [data-parceiro="<id>"] por parceiro de src/content/parceiros, na ordem de `ordem`;
//   - dentro dele, a PRIMEIRA <img> é o logo (alt = "Logo de <nome exibido>", onde nome exibido =
//     parceirosSecao.nomeProvisorio se o nome do JSON começa com PENDENTE, senão o nome do JSON);
//   - depois do logo, um <li> por produto do parceiro (na ordem de `produtos`), cada um com <img> de alt
//     não vazio e o nome do produto como texto;
//   - nunca "PENDENTE" no HTML; sem preço, <form>, <iframe>; nada oculto sem JS; data-anim declarado.

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const html = readFileSync(resolve(ROOT, 'dist/index.html'), 'utf8');
const semScripts = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');
const ARQUIVO = resolve(ROOT, 'src/components/sections/Parceiros.astro');
const DIR_PARCEIROS = resolve(ROOT, 'src/content/parceiros');
const DIR_PRODUTOS = resolve(ROOT, 'src/content/produtos');

type Parceiro = { id: string; nome: string; produtos: string[]; ordem: number };
type Produto = { id: string; nome: string };

const jsons = <T>(dir: string): T[] =>
  (existsSync(dir) ? readdirSync(dir) : [])
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(readFileSync(resolve(dir, f), 'utf8')) as T);

const parceiros = jsons<Parceiro>(DIR_PARCEIROS).sort((a, b) => a.ordem - b.ordem);
const produtos = new Map(jsons<Produto>(DIR_PRODUTOS).map((p) => [p.id, p]));

const { parceirosSecao } = (await import('../../src/data/site')) as {
  parceirosSecao?: { titulo?: string; nomeProvisorio?: string };
};

function titulo(): string {
  expect(parceirosSecao, 'export `parceirosSecao` ausente em src/data/site.ts').toBeDefined();
  expect(parceirosSecao!.titulo?.trim()).toBeTruthy();
  return parceirosSecao!.titulo!;
}

function nomeExibido(p: Parceiro): string {
  if (/^PENDENTE/.test(p.nome)) {
    expect(parceirosSecao?.nomeProvisorio?.trim(), '`parceirosSecao.nomeProvisorio` ausente').toBeTruthy();
    return parceirosSecao!.nomeProvisorio!;
  }
  return p.nome;
}

function decodificar(s: string): string {
  return s
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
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

const aberturas = (fonte: string, tag: string) =>
  [...fonte.matchAll(new RegExp(`<${tag}\\b([^>]*)>`, 'gi'))].map((m) => lerAtributos(m[1]));

const texto = (t: string) => decodificar(t.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim().normalize('NFC');
const norm = (s: string) => s.replace(/\s+/g, ' ').trim().normalize('NFC');

function secao(): string {
  const m = semScripts.match(/<section\b([^>]*\bid\s*=\s*["']parceiros["'][^>]*)>[\s\S]*?<\/section>/i);
  expect(m, '<section id="parceiros"> ausente de dist/index.html').not.toBeNull();
  return m![0];
}

/** Itens [data-parceiro]: id e trecho interno (do abrir ao próximo item/fim da seção). */
function itens(): { id: string; interno: string }[] {
  const s = secao();
  const ini = [...s.matchAll(/<(\w+)\b([^>]*\bdata-parceiro\s*=[^>]*)>/gi)];
  return ini.map((m, i) => {
    const fim = i + 1 < ini.length ? ini[i + 1].index! : s.length;
    return { id: String(lerAtributos(m[2])['data-parceiro']), interno: s.slice(m.index!, fim) };
  });
}

describe('T034 — parceiros: estrutura', () => {
  it('há ao menos um parceiro nos dados (dado do teste)', () => {
    expect(parceiros.length).toBeGreaterThan(0);
  });

  it('exatamente um id="parceiros", numa <section> dentro do <main>', () => {
    expect([...semScripts.matchAll(/\bid\s*=\s*["']parceiros["']/gi)]).toHaveLength(1);
    const main = semScripts.match(/<main\b[^>]*>([\s\S]*)<\/main>/i);
    expect(main).not.toBeNull();
    expect(main![1]).toMatch(/<section\b[^>]*\bid\s*=\s*["']parceiros["']/i);
  });

  it('vem logo depois de #destaques', () => {
    const ids = [...semScripts.matchAll(/<section\b([^>]*)>/gi)].map((m) => lerAtributos(m[1]).id);
    const i = ids.indexOf('destaques');
    expect(i, '#destaques ausente').toBeGreaterThanOrEqual(0);
    expect(ids[i + 1], 'a seção depois de Destaques deve ser #parceiros').toBe('parceiros');
  });

  it('rotulada: aria-labelledby="parceiros-titulo" e um único <h2 id="parceiros-titulo"> com o título de site.ts', () => {
    const s = secao();
    expect(aberturas(s, 'section')[0]['aria-labelledby']).toBe('parceiros-titulo');
    const h2s = aberturas(s, 'h2');
    expect(h2s).toHaveLength(1);
    expect(h2s[0].id).toBe('parceiros-titulo');
    expect(texto(s.match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/i)![1])).toBe(norm(titulo()));
    expect(aberturas(s, 'h1')).toHaveLength(0);
  });

  it('o link "Parceiros" do menu aponta para um alvo existente', () => {
    const links = aberturas(semScripts, 'a').filter((a) => a.href === '#parceiros');
    expect(links.length, 'link href="#parceiros" ausente').toBeGreaterThanOrEqual(1);
    expect([...semScripts.matchAll(/\bid\s*=\s*["']parceiros["']/gi)]).toHaveLength(1);
  });
});

describe('T034 — parceiros: um item por parceiro, com logo e produtos (CA07)', () => {
  it('um [data-parceiro] por parceiro, na ordem de `ordem`, nenhum a mais', () => {
    expect(itens().map((i) => i.id)).toEqual(parceiros.map((p) => p.id));
  });

  it.each(parceiros.map((p) => [p.id, p] as const))('%s: logo <img> com alt "Logo de <nome exibido>"', (id, p) => {
    const item = itens().find((i) => i.id === id);
    expect(item, `item de ${id} ausente`).toBeDefined();
    const imgs = aberturas(item!.interno, 'img');
    expect(imgs.length).toBeGreaterThanOrEqual(2); // logo + ao menos 1 produto
    const logo = imgs[0];
    expect(String(logo.src ?? ''), 'logo sem src').not.toBe('');
    expect(String(logo.alt ?? '').trim(), 'alt do logo vazio').not.toBe('');
    expect(String(logo.alt)).toBe(`Logo de ${nomeExibido(p)}`);
  });

  it.each(parceiros.map((p) => [p.id, p] as const))('%s: ≥ 1 produto, cada um com imagem (alt) e nome', (id, p) => {
    const item = itens().find((i) => i.id === id);
    expect(item).toBeDefined();
    expect(p.produtos.length).toBeGreaterThanOrEqual(1);
    const lis = [...item!.interno.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)].map((m) => m[1]);
    expect(lis, 'um <li> por produto do parceiro').toHaveLength(p.produtos.length);
    p.produtos.forEach((pid, i) => {
      const prod = produtos.get(pid);
      expect(prod, `produto ${pid} não existe`).toBeDefined();
      const imgs = aberturas(lis[i], 'img');
      expect(imgs, `esperada 1 <img> no produto ${pid}`).toHaveLength(1);
      expect(String(imgs[0].src ?? '')).not.toBe('');
      expect(String(imgs[0].alt ?? '').trim(), `alt vazio no produto ${pid}`).not.toBe('');
      expect(texto(lis[i])).toContain(norm(prod!.nome));
    });
  });
});

describe('T034 — parceiros: sem PENDENTE, sem preço, visível sem JS', () => {
  it('nenhum "PENDENTE" no HTML da seção', () => {
    expect(secao()).not.toMatch(/PENDENTE/i);
  });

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

describe('T034 — Parceiros.astro: regras de código', () => {
  const fonte = () => {
    expect(existsSync(ARQUIVO), 'src/components/sections/Parceiros.astro ausente').toBe(true);
    return readFileSync(ARQUIVO, 'utf8').normalize('NFC');
  };

  it('lê a coleção parceiros e importa parceirosSecao de site.ts', () => {
    const f = fonte();
    expect(f).toMatch(/getCollection\(\s*['"]parceiros['"]/);
    expect(f).toMatch(/import\s*\{[^}]*\bparceirosSecao\b[^}]*\}\s*from\s+['"][./]*data\/site(\.ts)?['"]/);
  });

  it('título não é hard-coded; sem cor literal no CSS', () => {
    const f = fonte();
    expect(f).not.toContain(norm(titulo()));
    const css = [...f.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join('\n');
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(css).not.toMatch(/\b(rgba?|hsla?)\s*\(/i);
  });
});
