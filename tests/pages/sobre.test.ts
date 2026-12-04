import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { sobre } from '../../src/data/site';

// T032 — Sobre (tasks.md T032; SPEC CA01; specs/design.md §1.2 e §2.2 item 02).
// "Pronto quando": renderiza `site.sobre` (ou PENDENTE) + foto.
// Teste sobre o HTML publicado (dist/index.html — o build roda antes dos testes).
//
// Contrato (src/components/sections/Sobre.astro, logo depois do <Hero /> dentro do <main>):
//   - <section id="sobre" aria-labelledby="sobre-titulo"> (alvo do link "Sobre" do menu — T030);
//   - exatamente um <h2 id="sobre-titulo">{sobreSecao.titulo}</h2> (novo export `sobreSecao` em site.ts);
//   - o texto institucional `sobre` (site.ts) num <p> da seção, escapado pelo Astro;
//   - uma foto via <Image> do Astro (src em /_astro/, webp/avif) do showroom
//     (src/assets/fotos/sobre-showroom.jpg), alt = sobreSecao.fotoAlt (site.ts), loading="lazy", width/height;
//   - algum `data-anim` declarado (ex.: reveal-lines no título), mas visível sem JS (nada oculto inline);
//   - sem preço, sem <form>, sem <iframe>; textos não ficam hard-coded no componente.
// Navegador (rolagem pelo menu, fundo creme, sem rolagem horizontal no celular): tests/e2e/sobre.spec.ts.

const html = readFileSync(fileURLToPath(new URL('../../dist/index.html', import.meta.url)), 'utf8');
const semScripts = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');

const ARQUIVO_SOBRE = fileURLToPath(new URL('../../src/components/sections/Sobre.astro', import.meta.url));

type TextosSobreSecao = { titulo?: string; fotoAlt?: string };
// Import dinâmico tipado: enquanto `sobreSecao` não existir em site.ts, os testes falham com mensagem clara.
const { sobreSecao } = (await import('../../src/data/site')) as { sobreSecao?: TextosSobreSecao };

function tituloSecao(): string {
  expect(sobreSecao, 'export `sobreSecao` ausente em src/data/site.ts').toBeDefined();
  expect(typeof sobreSecao!.titulo, 'sobreSecao.titulo deve ser texto').toBe('string');
  expect(sobreSecao!.titulo!.trim(), 'sobreSecao.titulo vazio').not.toBe('');
  return sobreSecao!.titulo!;
}

function lerAtributos(trecho: string): Record<string, string | true> {
  const attrs: Record<string, string | true> = {};
  const re = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  for (const m of trecho.matchAll(re)) {
    const valor = m[2] ?? m[3] ?? m[4];
    attrs[m[1].toLowerCase()] = valor === undefined ? true : valor.replace(/&amp;/g, '&');
  }
  return attrs;
}

function aberturas(fonte: string, tag: string): Record<string, string | true>[] {
  return [...fonte.matchAll(new RegExp(`<${tag}\\b([^>]*)>`, 'gi'))].map((m) => lerAtributos(m[1]));
}

/** Texto visível de um trecho HTML: sem tags, entidades básicas decodificadas, espaços normalizados, NFC. */
function texto(trecho: string): string {
  return trecho
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
    .normalize('NFC');
}

function norm(s: string): string {
  return s.replace(/\s+/g, ' ').trim().normalize('NFC');
}

/** Trecho bruto da <section id="sobre"> (sem <section> aninhada). */
function secaoSobre(): string {
  const m = semScripts.match(/<section\b([^>]*\bid\s*=\s*["']sobre["'][^>]*)>[\s\S]*?<\/section>/i);
  expect(m, '<section id="sobre"> ausente de dist/index.html').not.toBeNull();
  return m![0];
}

function inlineEscondido(attrs: Record<string, string | true>): boolean {
  const estilo = typeof attrs.style === 'string' ? attrs.style : '';
  return /display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0(?:\.0*)?\s*(?:;|$)/i.test(estilo);
}

describe('T032 — sobre: estrutura (CA01)', () => {
  it('existe exatamente um id="sobre", numa <section> dentro do <main>', () => {
    expect([...semScripts.matchAll(/\bid\s*=\s*["']sobre["']/gi)], 'esperado exatamente 1 id="sobre"').toHaveLength(1);
    const main = semScripts.match(/<main\b[^>]*>([\s\S]*)<\/main>/i);
    expect(main, '<main> ausente').not.toBeNull();
    expect(main![1], 'a seção Sobre deve ficar dentro do <main>').toMatch(/<section\b[^>]*\bid\s*=\s*["']sobre["']/i);
  });

  it('vem logo depois do hero: a <section> seguinte a #inicio é #sobre', () => {
    const ids = [...semScripts.matchAll(/<section\b([^>]*)>/gi)].map((m) => lerAtributos(m[1]).id);
    const iHero = ids.indexOf('inicio');
    expect(iHero, '#inicio ausente').toBeGreaterThanOrEqual(0);
    expect(ids[iHero + 1], 'a seção depois do hero deve ser #sobre').toBe('sobre');
  });

  it('o link "#sobre" do menu agora tem destino', () => {
    expect(/href\s*=\s*["']#sobre["']/i.test(semScripts), 'link para #sobre ausente (T030)').toBe(true);
    expect(/<section\b[^>]*\bid\s*=\s*["']sobre["']/i.test(semScripts), 'nenhuma <section id="sobre">').toBe(true);
  });

  it('rotulada pelo título: aria-labelledby="sobre-titulo" e exatamente um <h2 id="sobre-titulo">', () => {
    const secao = secaoSobre();
    expect(aberturas(secao, 'section')[0]['aria-labelledby']).toBe('sobre-titulo');
    const h2s = aberturas(secao, 'h2');
    expect(h2s, 'esperado exatamente 1 <h2> na seção Sobre').toHaveLength(1);
    expect(h2s[0].id).toBe('sobre-titulo');
    expect(aberturas(secao, 'h1'), 'o único <h1> é o do hero').toHaveLength(0);
  });
});

describe('T032 — sobre: conteúdo vindo de site.ts', () => {
  it('o <h2> mostra sobreSecao.titulo', () => {
    const t = tituloSecao();
    const h2 = secaoSobre().match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/i);
    expect(h2, '<h2> ausente').not.toBeNull();
    expect(texto(h2![1])).toBe(norm(t));
  });

  it('o texto `sobre` (site.ts, hoje PENDENTE) aparece num <p> da seção', () => {
    const paragrafos = [...secaoSobre().matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)].map((m) => texto(m[1]));
    expect(
      paragrafos.some((p) => p.includes(norm(sobre))),
      `nenhum <p> da seção contém o texto de site.ts: "${sobre}"`,
    ).toBe(true);
  });

  it('sem preço, sem <form> e sem <iframe> na seção', () => {
    const secao = secaoSobre();
    expect(texto(secao)).not.toMatch(/R\$\s?\d/);
    expect(secao).not.toMatch(/<form\b/i);
    expect(secao).not.toMatch(/<iframe\b/i);
  });
});

describe('T032 — sobre: foto', () => {
  function fotos(): Record<string, string | true>[] {
    const imgs = aberturas(secaoSobre(), 'img');
    expect(imgs, 'esperada exatamente 1 <img> (foto da fachada) na seção').toHaveLength(1);
    return imgs;
  }

  it('gerada pelo <Image> do Astro a partir de sobre-showroom.jpg (src em /_astro/, webp/avif)', () => {
    const [img] = fotos();
    const src = String(img.src ?? '');
    expect(src, 'src deve vir do pipeline de imagens do Astro').toMatch(/^\/_astro\//);
    expect(src, 'formato otimizado (webp/avif)').toMatch(/\.(webp|avif)(\?.*)?$/i);
    expect(src, 'deve usar src/assets/fotos/sobre-showroom.jpg').toContain('sobre-showroom');
  });

  it('alt não vazio, loading="lazy" (fora da primeira dobra) e width/height', () => {
    const [img] = fotos();
    expect(typeof img.alt === 'string' && img.alt.trim() !== '', 'alt da foto vazio').toBe(true);
    expect(img.loading).toBe('lazy');
    expect(Number(img.width), 'width ausente').toBeGreaterThan(0);
    expect(Number(img.height), 'height ausente').toBeGreaterThan(0);
  });

  it('alt vem de site.ts (sobreSecao.fotoAlt), não vazio, e o alt renderizado é igual a ele', () => {
    expect(sobreSecao, 'export `sobreSecao` ausente').toBeDefined();
    const alt = sobreSecao!.fotoAlt;
    expect(typeof alt, 'sobreSecao.fotoAlt deve ser texto').toBe('string');
    expect(alt!.trim(), 'sobreSecao.fotoAlt vazio').not.toBe('');
    const [img] = fotos();
    expect(norm(String(img.alt))).toBe(norm(alt!));
  });
});

describe('T032 — sobre: animação declarada, visível sem JS', () => {
  it('declara ao menos um data-anim na seção', () => {
    const valores = [...secaoSobre().matchAll(/\bdata-anim\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1].trim());
    expect(valores.filter(Boolean).length, 'nenhum data-anim na seção (ex.: reveal-lines no título)').toBeGreaterThan(0);
  });

  it('nenhum elemento da seção sai oculto no HTML estático', () => {
    for (const m of secaoSobre().matchAll(/<([a-z][a-z0-9-]*)\b([^>]*)>/gi)) {
      const attrs = lerAtributos(m[2]);
      const nome = `<${m[1]}${attrs.id ? ` id="${String(attrs.id)}"` : ''}>`;
      expect(attrs, `${nome} não pode ter hidden`).not.toHaveProperty('hidden');
      expect(attrs, `${nome} não pode ter inert`).not.toHaveProperty('inert');
      expect(inlineEscondido(attrs), `${nome} escondido por style inline`).toBe(false);
    }
  });
});

describe('T032 — Sobre.astro: regras de código', () => {
  function fonte(): string {
    expect(existsSync(ARQUIVO_SOBRE), 'src/components/sections/Sobre.astro ausente').toBe(true);
    return readFileSync(ARQUIVO_SOBRE, 'utf8').normalize('NFC');
  }

  it('importa `sobre` e `sobreSecao` de src/data/site.ts e usa <Image> do Astro', () => {
    const f = fonte();
    expect(f).toMatch(/import\s*\{[^}]*\bsobre\b[^}]*\}\s*from\s+['"][./]*data\/site(\.ts)?['"]/);
    expect(f).toMatch(/import\s*\{[^}]*\bsobreSecao\b[^}]*\}\s*from\s+['"][./]*data\/site(\.ts)?['"]/);
    expect(f, 'use <Image> de astro:assets').toMatch(/from\s+['"]astro:assets['"]/);
  });

  it('textos não ficam hard-coded no componente; sem cor literal no CSS', () => {
    const f = fonte();
    expect(f, 'texto `sobre` hard-coded em Sobre.astro').not.toContain(norm(sobre));
    expect(f, 'sobreSecao.titulo hard-coded em Sobre.astro').not.toContain(norm(tituloSecao()));
    const css = [...f.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join('\n');
    expect(f, 'sobreSecao.fotoAlt hard-coded em Sobre.astro').not.toContain(norm(sobreSecao?.fotoAlt ?? '\u0000sem-alt'));
    expect(css, 'cor hex literal (use tokens --cm-*)').not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(css, 'cor rgb()/hsl() literal (use tokens --cm-*)').not.toMatch(/\b(rgba?|hsla?)\s*\(/i);
  });
});
