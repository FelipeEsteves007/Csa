import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { elementos } from '../components/contact/helpers';
import * as site from '../../src/data/site';

// T039 — Rodapé (tasks.md T039; SPEC CA01, CA09; specs/design.md §2.2).
// Teste sobre o HTML publicado (dist/index.html).
//
// Contrato (src/components/layout/Footer.astro, em src/pages/index.astro DEPOIS do </main>):
//   - exatamente um <footer data-footer>, fora do <main>;
//   - nome da empresa (seo.nomeSite) e símbolo provisório (imagem decorativa ou com alt);
//   - <nav aria-label="..."> próprio (não "Principal") repetindo os links do menu (`navegacao`),
//     Depoimentos só com coleção não vazia (DA-1);
//   - lista das cidades das lojas na ordem `ordem`, cada uma linkando para #lojas;
//   - link do Instagram da empresa só se houver handle válido; nunca com PENDENTE;
//   - copyright com o ano do build (site.rodape.direitos(ano));
//   - proibido: preço, <form>, telefone/WhatsApp escrito à mão, PENDENTE visível, iframe.

const html = readFileSync(fileURLToPath(new URL('../../dist/index.html', import.meta.url)), 'utf8');
const semScripts = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');

type Rodape = { direitos?: (ano: number) => string; tituloNavegacao?: string; tituloLojas?: string };
const rodape = (site as { rodape?: Rodape }).rodape;

const DIR = (pasta: string) => fileURLToPath(new URL(`../../src/content/${pasta}`, import.meta.url));
const TEM_DEPOIMENTOS =
  existsSync(DIR('depoimentos')) && readdirSync(DIR('depoimentos')).some((f) => f.endsWith('.json'));
const CIDADES = readdirSync(DIR('lojas'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(`${DIR('lojas')}/${f}`, 'utf8')) as { cidade: string; ordem: number })
  .sort((a, b) => a.ordem - b.ordem)
  .map((l) => l.cidade);
const NAVEGACAO_VISIVEL = site.navegacao.filter((i) => TEM_DEPOIMENTOS || i.ancora !== '#depoimentos');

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

function trecho(fonte: string, tag: string, filtro: RegExp): string | null {
  for (const m of fonte.matchAll(new RegExp(`<${tag}\\b([^>]*)>[\\s\\S]*?<\\/${tag}>`, 'gi'))) {
    if (filtro.test(m[1])) return m[0];
  }
  return null;
}

function rodapeHtml(): string {
  const f = trecho(semScripts, 'footer', /data-footer/);
  expect(f, '<footer data-footer> ausente de dist/index.html').not.toBeNull();
  return f!;
}

function navDoRodape(): string {
  const f = rodapeHtml();
  for (const m of f.matchAll(/<nav\b([^>]*)>[\s\S]*?<\/nav>/gi)) {
    const rotulo = lerAtributos(m[1])['aria-label'];
    if (typeof rotulo === 'string' && rotulo.trim() && rotulo !== 'Principal') return m[0];
  }
  throw new Error('<nav aria-label="..."> (diferente de "Principal") ausente no rodapé');
}

const textoVisivel = (s: string) => s.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();

describe('T039 — rodapé no HTML publicado', () => {
  it('existe exatamente um <footer>, com data-footer', () => {
    const footers = aberturas(semScripts, 'footer');
    expect(footers, 'esperado 1 <footer> na página').toHaveLength(1);
    expect(footers[0]).toHaveProperty('data-footer');
  });

  it('o rodapé vem depois do </main> (fora do main)', () => {
    const fimMain = semScripts.search(/<\/main>/i);
    const iFooter = semScripts.search(/<footer\b/i);
    expect(fimMain, '</main> ausente').toBeGreaterThanOrEqual(0);
    expect(iFooter, '<footer> ausente').toBeGreaterThanOrEqual(0);
    expect(iFooter).toBeGreaterThan(fimMain);
  });

  it('mostra o nome da empresa', () => {
    expect(textoVisivel(rodapeHtml())).toContain(site.seo.nomeSite);
  });

  it('tem símbolo/logo: imagem decorativa (alt vazio) ou com alt', () => {
    const imgs = aberturas(rodapeHtml(), 'img');
    expect(imgs.length, 'esperada ao menos 1 <img> do símbolo no rodapé').toBeGreaterThan(0);
    for (const img of imgs) expect(img, '<img> sem atributo alt').toHaveProperty('alt');
  });

  it('nav próprio com aria-label diferente de "Principal"', () => {
    expect(navDoRodape()).toMatch(/<a\b/i);
  });

  it('o nav do rodapé repete os links do menu principal, na ordem (Depoimentos só com coleção não vazia)', () => {
    const links = elementos(navDoRodape()).filter((e) => e.tag === 'a');
    expect(links.map((l) => l.attrs.href)).toEqual(NAVEGACAO_VISIVEL.map((i) => i.ancora));
    expect(links.map((l) => l.texto)).toEqual(NAVEGACAO_VISIVEL.map((i) => i.rotulo));
  });

  it('coleção de depoimentos vazia => rodapé sem link para #depoimentos', () => {
    if (TEM_DEPOIMENTOS) return;
    expect(rodapeHtml()).not.toMatch(/href\s*=\s*["']#depoimentos["']/i);
  });

  it('lista as cidades das lojas na ordem da coleção, cada uma linkando para #lojas', () => {
    const links = elementos(rodapeHtml()).filter((e) => e.tag === 'a' && CIDADES.includes(e.texto));
    expect(links.map((l) => l.texto)).toEqual(CIDADES);
    for (const l of links) expect(l.attrs.href, `link da cidade ${l.texto}`).toBe('#lojas');
  });

  it('as cidades ficam numa lista (<ul>/<li>)', () => {
    const f = rodapeHtml();
    const uls = [...f.matchAll(/<ul\b[^>]*>[\s\S]*?<\/ul>/gi)].map((m) => m[0]);
    const comCidades = uls.filter((ul) => CIDADES.every((c) => textoVisivel(ul).includes(c)));
    expect(comCidades.length, 'nenhuma <ul> do rodapé contém todas as cidades').toBeGreaterThan(0);
  });

  it('copyright com o ano do build', () => {
    const ano = new Date().getFullYear();
    expect(textoVisivel(rodapeHtml())).toMatch(new RegExp(`©\\s*${ano}\\b`));
    expect(textoVisivel(rodapeHtml())).toContain(site.seo.nomeSite);
    expect(rodape, 'export `rodape` ausente em src/data/site.ts').toBeDefined();
    expect(typeof rodape!.direitos, '`rodape.direitos` deve ser função (ano)').toBe('function');
    expect(textoVisivel(rodapeHtml())).toContain(textoVisivel(rodape!.direitos!(ano)));
  });

  it('títulos do rodapé vêm de site.ts', () => {
    expect(rodape, 'export `rodape` ausente em src/data/site.ts').toBeDefined();
    const texto = textoVisivel(rodapeHtml());
    for (const t of [rodape!.tituloNavegacao, rodape!.tituloLojas]) {
      expect(typeof t, 'título ausente em site.rodape').toBe('string');
      expect(texto).toContain(t!);
    }
  });

  it('links de Instagram do rodapé (se houver) são válidos e sem PENDENTE', () => {
    for (const l of elementos(rodapeHtml()).filter((e) => e.tag === 'a' && /instagram\.com/i.test(String(e.attrs.href)))) {
      expect(String(l.attrs.href)).toMatch(/^https:\/\/(www\.)?instagram\.com\/[A-Za-z0-9._]{1,30}\/?$/);
    }
  });

  it('proibido: preço, formulário, iframe, PENDENTE e telefone/WhatsApp escrito à mão', () => {
    const f = rodapeHtml();
    const texto = textoVisivel(f);
    expect(texto).not.toMatch(/R\$\s?\d/);
    expect(f).not.toMatch(/<form\b/i);
    expect(f).not.toMatch(/<iframe\b/i);
    expect(texto).not.toMatch(/PENDENTE/);
    expect(f).not.toMatch(/PENDENTE/);
    expect(texto, 'telefone escrito no rodapé').not.toMatch(/\(?\d{2}\)?\s?9?\d{4}[-\s]?\d{4}/);
    expect(f, 'link wa.me/tel: escrito à mão no rodapé').not.toMatch(/wa\.me|api\.whatsapp|href\s*=\s*["']tel:/i);
  });

  it('links do rodapé são âncoras internas ou Instagram (nada de URL externa solta)', () => {
    for (const l of elementos(rodapeHtml()).filter((e) => e.tag === 'a')) {
      expect(String(l.attrs.href)).toMatch(/^(#[a-z0-9-]+|https:\/\/(www\.)?instagram\.com\/.+)$/);
    }
  });
});
