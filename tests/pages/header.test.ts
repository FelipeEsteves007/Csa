import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { elementos } from '../components/contact/helpers';

// T030 + T080 — Header (tasks.md T030/T080; DA-1, DA-15, DA-22; alvo visual: specs/referencia/ `.hdr`).
// Teste sobre o HTML publicado (dist/index.html — o build roda antes dos testes).
//
// Contrato (src/components/layout/Header.astro, incluído em src/pages/index.astro antes do <main>):
//   - um único <header data-header>;
//   - marca: <a href="#inicio"> com o símbolo (<img>) e o nome em duas linhas "Casa Móveis" / "e Colchões";
//     nome acessível contém "Casa Móveis e Colchões";
//   - <nav aria-label="Principal"> com SÓ três links, nesta ordem: Entrega e montagem grátis (#frete), Destaques
//     (#destaques) e Lojas (#lojas) (T092, DA-25);
//   - faixa <a class="cabecalho__faixa" href="#frete"> "Entrega e montagem grátis" fora do nav (só aparece < 900px);
//   - botão "Fale com a loja": <a href="#lojas"> (pílula laranja, texto marrom) FORA do <nav>, funciona sem JS;
//   - SEM menu compacto: nenhum <button data-menu-toggle>, nenhum "Menu" (abaixo de 900px o nav some e ficam
//     logo + botão — comportamento em tests/e2e/header.spec.ts).
// Visual (vidro ao rolar, cores computadas, 44px de alvo): tests/e2e/header.spec.ts.

const html = readFileSync(fileURLToPath(new URL('../../dist/index.html', import.meta.url)), 'utf8');
const semScripts = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');

/** T092 (DA-25): o menu tem só estes três links. */
const NAVEGACAO = [
  { rotulo: 'Entrega e montagem grátis', ancora: '#frete' },
  { rotulo: 'Destaques', ancora: '#destaques' },
  { rotulo: 'Lojas', ancora: '#lojas' },
];
const ROTULO_CTA = 'Fale com a loja';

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

/** Remove o <nav> do trecho (para achar o botão fora dele). */
function foraDoNav(trechoHeader: string): string {
  return trechoHeader.replace(/<nav\b[^>]*>[\s\S]*?<\/nav>/gi, '');
}

describe('T080 — header no HTML publicado', () => {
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

  it('o nav "Principal" tem SÓ Entrega e montagem grátis, Destaques e Lojas, nesta ordem (DA-25)', () => {
    const links = elementos(nav()).filter((e) => e.tag === 'a');
    expect(links.map((l) => l.attrs.href)).toEqual(NAVEGACAO.map((i) => i.ancora));
    expect(links.map((l) => l.texto)).toEqual(NAVEGACAO.map((i) => i.rotulo));
  });

  it('a faixa do celular "Entrega e montagem grátis" leva a #frete e fica fora do nav (T092)', () => {
    const faixa = elementos(header()).filter((e) => e.tag === 'a' && /\bcabecalho__faixa\b/.test(String(e.attrs.class ?? '')));
    expect(faixa, 'faixa ausente').toHaveLength(1);
    expect(faixa[0].attrs.href).toBe('#frete');
    expect(faixa[0].texto).toBe('Entrega e montagem grátis');
    expect(nav(), 'a faixa não pode estar dentro do nav').not.toMatch(/cabecalho__faixa/);
  });

  it('o header não aponta para as seções que saíram do menu (#sobre, #parceiros, #depoimentos; #pagamento não existe mais)', () => {
    for (const ancora of ['#sobre', '#parceiros', '#pagamento', '#depoimentos']) {
      expect(header(), `link ${ancora} não deve estar no header`).not.toMatch(
        new RegExp(`href\\s*=\\s*["']${ancora}["']`, 'i'),
      );
    }
  });

  it('não há menu compacto: sem <button data-menu-toggle>, sem aria-controls="menu-principal", sem botão "Menu"', () => {
    const h = header();
    expect(h).not.toMatch(/data-menu-toggle/i);
    expect(h).not.toMatch(/menu-principal/i);
    const botoes = elementos(h).filter((e) => e.tag === 'button');
    expect(botoes, 'o header não tem <button> (menu compacto saiu)').toHaveLength(0);
  });

  it('marca: link para #inicio com <img>, nome acessível e nome visível em duas linhas', () => {
    const h = header();
    const m = h.match(/<a\b([^>]*\bhref\s*=\s*["']#inicio["'][^>]*)>([\s\S]*?)<\/a>/i);
    expect(m, 'link da marca (<a href="#inicio">) ausente no header').not.toBeNull();
    const attrs = lerAtributos(m![1]);
    const conteudo = m![2];
    expect(aberturas(conteudo, 'img').length, 'o link da marca deve conter o símbolo (<img>)').toBeGreaterThan(0);
    const alts = aberturas(conteudo, 'img')
      .map((i) => (typeof i.alt === 'string' ? i.alt : ''))
      .join(' ');
    const texto = conteudo.replace(/<[^>]*>/g, ' ');
    const label = typeof attrs['aria-label'] === 'string' ? attrs['aria-label'] : '';
    const nome = (label.trim() || `${texto} ${alts}`).replace(/\s+/g, ' ').trim().normalize('NFC');
    expect(nome).toContain(NOME_EMPRESA);
    const visivel = texto.replace(/\s+/g, ' ').trim().normalize('NFC');
    expect(visivel, 'nome visível: "Casa Móveis" e "e Colchões"').toMatch(/Casa Móveis\s+e Colchões/);
  });

  it(`botão "${ROTULO_CTA}": <a href="#lojas"> fora do <nav>, visível sem JS (não é <button>)`, () => {
    const links = elementos(foraDoNav(header())).filter((e) => e.tag === 'a' && e.texto.includes(ROTULO_CTA));
    expect(links, `link "${ROTULO_CTA}" ausente no header (fora do nav)`).toHaveLength(1);
    const [cta] = links;
    expect(cta.attrs.href).toBe('#lojas');
    expect(cta.attrs, 'o CTA não pode sair oculto no HTML estático').not.toHaveProperty('hidden');
    expect(cta.attrs['aria-hidden']).not.toBe('true');
  });

  it('sem JS a navegação fica acessível: nav e links não saem ocultos no HTML estático', () => {
    const [n] = aberturas(nav(), 'nav');
    expect(n, '<nav> não pode ter hidden').not.toHaveProperty('hidden');
    expect(n['aria-hidden']).not.toBe('true');
    expect(n).not.toHaveProperty('inert');
    for (const a of elementos(nav()).filter((e) => e.tag === 'a')) {
      expect(a.attrs, `link ${String(a.attrs.href)} não pode sair com hidden`).not.toHaveProperty('hidden');
      expect(a.attrs.tabindex, `link ${String(a.attrs.href)} não pode sair fora da ordem de tab`).not.toBe('-1');
    }
  });

  it('links do header são âncoras internas (sem wa.me nem URLs externas)', () => {
    const links = elementos(header()).filter((e) => e.tag === 'a');
    expect(links.length).toBeGreaterThanOrEqual(4); // marca + 2 do menu + CTA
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

  it('sem cor literal inline no header (cores só por tokens)', () => {
    expect(header()).not.toMatch(/style\s*=\s*["'][^"']*(#[0-9a-f]{3,8}\b|rgb|hsl)/i);
  });
});
