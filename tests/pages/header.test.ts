import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { elementos, nomeAcessivel } from '../components/contact/helpers';

// T030 — Header com navegação por âncoras (tasks.md T030; specs/design.md §1.2 e §2.2; DA-1, DA-15).
// Teste sobre o HTML publicado (dist/index.html — o build roda antes dos testes).
//
// Contrato (src/components/layout/Header.astro, incluído em src/pages/index.astro antes do <main>):
//   - um único <header data-header>;
//   - logo dentro de <a href="#inicio"> com nome acessível "Casa Móveis e Colchões";
//   - <nav aria-label="Principal"> com <ul id="menu-principal"> e um <a href="#..."> por item de
//     `navegacao` (src/data/site.ts), na ordem; "Depoimentos" só se a coleção tiver itens (DA-1);
//   - <button data-menu-toggle aria-controls="menu-principal" aria-expanded="false"> com nome "Menu";
//   - sem JS a navegação continua acessível: a lista NÃO sai com `hidden` no HTML estático.
// Comportamento (menu compacto no celular, sticky, sem rolagem horizontal): tests/e2e/header.spec.ts.

const html = readFileSync(fileURLToPath(new URL('../../dist/index.html', import.meta.url)), 'utf8');
const semScripts = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');

/** Ordem esperada (mesma de tests/data/site.test.ts — design §2.2, sem X01). */
const NAVEGACAO = [
  { rotulo: 'Sobre', ancora: '#sobre' },
  { rotulo: 'Destaques', ancora: '#destaques' },
  { rotulo: 'Parceiros', ancora: '#parceiros' },
  { rotulo: 'Pagamento e entrega', ancora: '#pagamento' },
  { rotulo: 'Depoimentos', ancora: '#depoimentos' },
  { rotulo: 'Lojas', ancora: '#lojas' },
];

const DIR_DEPOIMENTOS = fileURLToPath(new URL('../../src/content/depoimentos', import.meta.url));
const TEM_DEPOIMENTOS =
  existsSync(DIR_DEPOIMENTOS) && readdirSync(DIR_DEPOIMENTOS).some((f) => f.endsWith('.json'));
const NAVEGACAO_VISIVEL = NAVEGACAO.filter((i) => TEM_DEPOIMENTOS || i.ancora !== '#depoimentos');

const NOME_EMPRESA = 'Casa Móveis e Colchões';

function lerAtributos(trecho: string): Record<string, string | true> {
  const attrs: Record<string, string | true> = {};
  const re = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  for (const m of trecho.matchAll(re)) {
    const valor = m[2] ?? m[3] ?? m[4];
    attrs[m[1].toLowerCase()] = valor === undefined ? true : valor.replace(/&amp;/g, '&');
  }
  return attrs;
}

/** Trecho bruto de um elemento (da tag de abertura ao fechamento correspondente, sem aninhamento do mesmo tipo). */
function trecho(fonte: string, tag: string, filtroAbertura: RegExp): string | null {
  const re = new RegExp(`<${tag}\\b([^>]*)>[\\s\\S]*?<\\/${tag}>`, 'gi');
  for (const m of fonte.matchAll(re)) if (filtroAbertura.test(m[1])) return m[0];
  return null;
}

function aberturas(fonte: string, tag: string): Record<string, string | true>[] {
  return [...fonte.matchAll(new RegExp(`<${tag}\\b([^>]*)>`, 'gi'))].map((m) => lerAtributos(m[1]));
}

function header(): string {
  const h = trecho(semScripts, 'header', /data-header/);
  expect(h, '<header data-header> ausente de dist/index.html').not.toBeNull();
  return h!;
}

function nav(): string {
  const n = trecho(header(), 'nav', /aria-label\s*=\s*["']Principal["']/);
  expect(n, '<nav aria-label="Principal"> ausente dentro do header').not.toBeNull();
  return n!;
}

function lista(): string {
  const ul = trecho(nav(), 'ul', /id\s*=\s*["']menu-principal["']/);
  expect(ul, '<ul id="menu-principal"> ausente dentro do nav').not.toBeNull();
  return ul!;
}

describe('T030 — header no HTML publicado', () => {
  it('existe exatamente um <header>, e ele tem data-header', () => {
    const headers = aberturas(semScripts, 'header');
    expect(headers, 'esperado 1 <header> na página').toHaveLength(1);
    expect(headers[0], '<header> sem data-header').toHaveProperty('data-header');
  });

  it('o header vem antes do <main>', () => {
    const iHeader = semScripts.search(/<header\b/i);
    const iMain = semScripts.search(/<main\b/i);
    expect(iHeader, '<header> ausente').toBeGreaterThanOrEqual(0);
    expect(iMain, '<main> ausente').toBeGreaterThanOrEqual(0);
    expect(iHeader).toBeLessThan(iMain);
    expect(header(), 'o <main> não pode estar dentro do header').not.toMatch(/<main\b/i);
  });

  it('tem <nav aria-label="Principal"> com <ul id="menu-principal">', () => {
    expect(lista()).toMatch(/<li\b/i);
  });

  it(`links do menu na ordem do design §2.2 (Depoimentos só se houver depoimentos: ${TEM_DEPOIMENTOS ? 'há' : 'não há'})`, () => {
    const links = elementos(lista()).filter((e) => e.tag === 'a');
    expect(links.map((l) => l.attrs.href)).toEqual(NAVEGACAO_VISIVEL.map((i) => i.ancora));
    expect(links.map((l) => l.texto)).toEqual(NAVEGACAO_VISIVEL.map((i) => i.rotulo));
  });

  it('coleção de depoimentos vazia => nenhum link para #depoimentos na página (DA-1)', () => {
    if (TEM_DEPOIMENTOS) return; // com depoimentos, o teste acima já exige o link
    expect(html).not.toMatch(/href\s*=\s*["']#depoimentos["']/i);
  });

  it(`logo é um link para #inicio com nome acessível "${NOME_EMPRESA}" e contém uma imagem`, () => {
    const h = header();
    const m = h.match(/<a\b([^>]*\bhref\s*=\s*["']#inicio["'][^>]*)>([\s\S]*?)<\/a>/i);
    expect(m, 'link do logo (<a href="#inicio">) ausente no header').not.toBeNull();
    const attrs = lerAtributos(m![1]);
    const conteudo = m![2];
    const imgs = aberturas(conteudo, 'img');
    expect(imgs.length, 'o link do logo deve conter a imagem do logo (<img>)').toBeGreaterThan(0);
    const alts = imgs.map((i) => (typeof i.alt === 'string' ? i.alt : '')).join(' ');
    const texto = conteudo.replace(/<[^>]*>/g, ' ');
    const label = typeof attrs['aria-label'] === 'string' ? attrs['aria-label'] : '';
    const nome = (label.trim() || `${texto} ${alts}`).replace(/\s+/g, ' ').trim().normalize('NFC');
    expect(nome).toContain(NOME_EMPRESA);
  });

  it('botão do menu: data-menu-toggle, aria-controls="menu-principal", aria-expanded="false", nome "Menu"', () => {
    const botoes = elementos(header()).filter((e) => e.tag === 'button' && 'data-menu-toggle' in e.attrs);
    expect(botoes, 'esperado 1 <button data-menu-toggle> no header').toHaveLength(1);
    const [b] = botoes;
    expect(b.attrs.type, 'botão do menu deve ser type="button"').toBe('button');
    expect(b.attrs['aria-controls']).toBe('menu-principal');
    expect(b.attrs['aria-expanded']).toBe('false');
    expect(nomeAcessivel(b)).toMatch(/menu/i);
  });

  it('sem JS a navegação fica acessível: a lista não sai oculta no HTML estático', () => {
    const [ul] = aberturas(lista(), 'ul');
    expect(ul, '<ul id="menu-principal"> não pode ter o atributo hidden').not.toHaveProperty('hidden');
    expect(ul['aria-hidden'], 'a lista não pode sair com aria-hidden="true"').not.toBe('true');
    expect(ul, 'a lista não pode sair com inert').not.toHaveProperty('inert');
    const estilo = typeof ul.style === 'string' ? ul.style : '';
    expect(estilo, 'a lista não pode sair com display:none/visibility:hidden inline').not.toMatch(
      /display\s*:\s*none|visibility\s*:\s*hidden/i,
    );
    for (const a of elementos(lista())) {
      expect(a.attrs, `link ${String(a.attrs.href)} não pode sair com hidden`).not.toHaveProperty('hidden');
      expect(a.attrs.tabindex, `link ${String(a.attrs.href)} não pode sair fora da ordem de tab`).not.toBe('-1');
    }
  });

  it('links do header são âncoras internas (sem wa.me nem URLs externas)', () => {
    const links = elementos(header()).filter((e) => e.tag === 'a');
    expect(links.length).toBeGreaterThan(0);
    for (const l of links) expect(String(l.attrs.href), 'link do header').toMatch(/^#[a-z0-9-]+$/);
  });

  it('nenhum <form> na página (Constitution: sem formulário)', () => {
    expect(html).not.toMatch(/<form\b/i);
  });

  it('o header não carrega preço nem PENDENTE visível', () => {
    const texto = header().replace(/<[^>]*>/g, ' ');
    expect(texto).not.toMatch(/R\$\s?\d/);
    expect(texto).not.toMatch(/PENDENTE/);
  });
});
