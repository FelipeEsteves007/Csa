import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { elementos } from '../components/contact/helpers';
import * as site from '../../src/data/site';

// T039 + T080 — Rodapé (tasks.md T039/T080; SPEC CA01, CA09; DA-22; alvo visual: specs/referencia/ `.ftr`).
// Teste sobre o HTML publicado (dist/index.html).
//
// Contrato (src/components/layout/Footer.astro, em src/pages/index.astro DEPOIS do </main>):
//   - exatamente um <footer data-footer>, fora do <main>;
//   - marca: <a href="#inicio"> com símbolo PEQUENO (<img> com width <= 64) + nome da empresa; SEM slogan;
//   - <nav aria-label="..."> próprio (não "Principal") com SÓ Entrega e montagem grátis (#frete), Destaques e Lojas;
//   - uma coluna por loja, `[data-footer-loja]`, na ordem de `ordem` (src/content/lojas): título (h3/h4) com a
//     cidade; endereço só se existir de verdade (nunca PENDENTE, nunca texto inventado como "Inauguração em breve");
//   - linha de base: "© <ano> Casa Móveis e Colchões" e link "Voltar ao topo" (#inicio);
//   - proibido: preço, <form>, telefone/WhatsApp escrito à mão, PENDENTE visível, iframe.
// Visual (cores, alinhamento, FAB): tests/e2e/footer.spec.ts.

const html = readFileSync(fileURLToPath(new URL('../../dist/index.html', import.meta.url)), 'utf8');
const semScripts = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');

const DIR = (pasta: string) => fileURLToPath(new URL(`../../src/content/${pasta}`, import.meta.url));
type Loja = { id: string; cidade: string; endereco: string; instagram?: string; ordem: number };
const LOJAS: Loja[] = readdirSync(DIR('lojas'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(`${DIR('lojas')}/${f}`, 'utf8')) as Loja)
  .sort((a, b) => a.ordem - b.ordem);
const CIDADES = LOJAS.map((l) => l.cidade);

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

/** Colunas de loja: cada `[data-footer-loja]` (div/li/article), até o fechamento correspondente do mesmo tipo. */
function colunasDeLoja(): string[] {
  const f = rodapeHtml();
  const colunas: string[] = [];
  for (const m of f.matchAll(/<(div|li|article|section)\b([^>]*\bdata-footer-loja\b[^>]*)>/gi)) {
    const tag = m[1].toLowerCase();
    const ini = m.index!;
    let prof = 0;
    const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'gi');
    re.lastIndex = ini;
    for (let t = re.exec(f); t; t = re.exec(f)) {
      prof += t[1] ? -1 : 1;
      if (prof === 0) {
        colunas.push(f.slice(ini, re.lastIndex));
        break;
      }
    }
  }
  return colunas;
}

describe('T080 — rodapé no HTML publicado', () => {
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

  it('marca: link para #inicio com o nome da empresa e símbolo pequeno (sem logo gigante)', () => {
    const f = rodapeHtml();
    const m = f.match(/<a\b([^>]*\bhref\s*=\s*["']#inicio["'][^>]*)>([\s\S]*?)<\/a>/i);
    expect(m, 'link da marca (<a href="#inicio">) ausente no rodapé').not.toBeNull();
    const imgs = aberturas(m![2], 'img');
    expect(imgs.length, 'esperada ao menos 1 <img> do símbolo na marca').toBeGreaterThan(0);
    for (const img of imgs) {
      expect(img, '<img> sem atributo alt').toHaveProperty('alt');
      const largura = Number(img.width);
      expect(largura, 'símbolo do rodapé sem width numérico').toBeGreaterThan(0);
      expect(largura, 'logo gigante no rodapé (máx. 64px)').toBeLessThanOrEqual(64);
    }
    const nome = textoVisivel(m![2]);
    expect(nome).toMatch(/Casa Móveis\s+e Colchões/);
    const label = lerAtributos(m![1])['aria-label'];
    expect(`${typeof label === 'string' ? label : ''} ${nome}`).toContain(site.seo.nomeSite);
  });

  it('todas as <img> do rodapé são pequenas (<= 64px) — nada de logo gigante nem foto', () => {
    for (const img of aberturas(rodapeHtml(), 'img')) expect(Number(img.width), 'img do rodapé').toBeLessThanOrEqual(64);
    expect(rodapeHtml()).not.toMatch(/<svg\b[^>]*\bwidth\s*=\s*["']?(?:6[5-9]|[7-9]\d|\d{3,})/i);
  });

  it('sem slogan: o rodapé não repete o título do hero nem chamada de marketing', () => {
    const texto = textoVisivel(rodapeHtml());
    expect(texto).not.toContain(site.hero.titulo);
    expect(texto).not.toContain(site.hero.destaque);
    expect(texto).not.toContain(site.hero.subtitulo);
    expect(rodapeHtml(), 'sem título principal no rodapé').not.toMatch(/<h1\b/i);
    expect(rodapeHtml(), 'sem citação/slogan em destaque').not.toMatch(/<blockquote\b/i);
  });

  it('nav próprio (aria-label diferente de "Principal") com SÓ Entrega e montagem grátis, Destaques e Lojas, na ordem (T092)', () => {
    const links = elementos(navDoRodape()).filter((e) => e.tag === 'a');
    expect(links.map((l) => l.attrs.href)).toEqual(['#frete', '#destaques', '#lojas']);
    expect(links.map((l) => l.texto)).toEqual(['Entrega e montagem grátis', 'Destaques', 'Lojas']);
  });

  it('uma coluna [data-footer-loja] por loja, na ordem da coleção, com a cidade como título', () => {
    const colunas = colunasDeLoja();
    expect(colunas, 'esperada uma coluna [data-footer-loja] por loja').toHaveLength(LOJAS.length);
    colunas.forEach((c, i) => {
      const titulo = c.match(/<h[2-4]\b[^>]*>([\s\S]*?)<\/h[2-4]>/i);
      expect(titulo, `coluna ${i + 1} sem título (h2–h4)`).not.toBeNull();
      expect(textoVisivel(titulo![1])).toBe(CIDADES[i]);
    });
  });

  it('cada coluna mostra o endereço da loja só quando ele existe (nada de PENDENTE nem texto inventado)', () => {
    expect(colunasDeLoja(), 'colunas [data-footer-loja] ausentes').toHaveLength(LOJAS.length);
    colunasDeLoja().forEach((c, i) => {
      const loja = LOJAS[i];
      const texto = textoVisivel(c);
      expect(texto, `${loja.cidade}: PENDENTE visível`).not.toMatch(/PENDENTE/);
      expect(texto, `${loja.cidade}: texto inventado`).not.toMatch(/inaugura|em breve|breve|novidade/i);
      if (/^PENDENTE/.test(loja.endereco)) {
        // Sem endereço real: a coluna traz só o título e os links, sem frase de preenchimento.
        const semTitulo = texto.replace(loja.cidade, '');
        const links = elementos(c)
          .filter((e) => e.tag === 'a')
          .map((e) => e.texto);
        const resto = links.reduce((acc, l) => acc.replace(l, ''), semTitulo).trim();
        expect(resto, `${loja.cidade}: coluna sem endereço não deve ter texto solto`).toBe('');
      } else {
        const rua = loja.endereco.split(' - ')[0];
        expect(texto, `${loja.cidade}: endereço ausente`).toContain(rua);
      }
    });
  });

  it('links das colunas são só Instagram da própria loja (ou âncoras internas)', () => {
    expect(colunasDeLoja(), 'colunas [data-footer-loja] ausentes').toHaveLength(LOJAS.length);
    colunasDeLoja().forEach((c, i) => {
      const loja = LOJAS[i];
      for (const l of elementos(c).filter((e) => e.tag === 'a')) {
        const href = String(l.attrs.href);
        if (href.startsWith('#')) continue;
        expect(href, `${loja.cidade}: link externo deve ser o Instagram da loja`).toMatch(
          new RegExp(`^https://(www\\.)?instagram\\.com/${loja.instagram}/?$`),
        );
      }
    });
  });

  it('linha de base: © do ano do build + nome da empresa, e link "Voltar ao topo" para #inicio', () => {
    const ano = new Date().getFullYear();
    const texto = textoVisivel(rodapeHtml());
    expect(texto).toMatch(new RegExp(`©\\s*${ano}\\s+${site.seo.nomeSite}`));
    const topo = elementos(rodapeHtml()).filter((e) => e.tag === 'a' && /voltar ao topo/i.test(e.texto));
    expect(topo, 'link "Voltar ao topo" ausente').toHaveLength(1);
    expect(topo[0].attrs.href).toBe('#inicio');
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
    expect(f).not.toMatch(/PENDENTE/);
    expect(texto, 'telefone escrito no rodapé').not.toMatch(/\(?\d{2}\)?\s?9?\d{4}[-\s]?\d{4}/);
    expect(f, 'link wa.me/tel: escrito à mão no rodapé').not.toMatch(/wa\.me|api\.whatsapp|href\s*=\s*["']tel:/i);
  });

  it('links do rodapé são âncoras internas, Instagram ou o LinkedIn da assinatura (DA-24) — nada de URL externa solta', () => {
    for (const l of elementos(rodapeHtml()).filter((e) => e.tag === 'a')) {
      expect(String(l.attrs.href)).toMatch(
        new RegExp(`^(#[a-z0-9-]+|https://(www\\.)?instagram\\.com/.+|${LINKEDIN.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')})$`),
      );
    }
  });
});

// DA-24 — assinatura discreta "Feito por Felipe Esteves" no rodapé, com link para o LinkedIn em nova aba. Sem e-mail.
const LINKEDIN = 'https://www.linkedin.com/in/felipe-esteves-c007/';

describe('DA-24 — assinatura do autor no rodapé', () => {
  const linksLinkedin = () =>
    elementos(rodapeHtml()).filter((e) => e.tag === 'a' && e.attrs.href === LINKEDIN);

  it('há exatamente um link para o LinkedIn do autor dentro do <footer>', () => {
    expect(linksLinkedin(), `link ${LINKEDIN} ausente no rodapé`).toHaveLength(1);
  });

  it('o link do LinkedIn abre em nova aba com rel contendo noopener', () => {
    const [l] = linksLinkedin();
    expect(l, 'link do LinkedIn ausente').toBeDefined();
    expect(l.attrs.target).toBe('_blank');
    const rel = typeof l.attrs.rel === 'string' ? l.attrs.rel.toLowerCase().split(/\s+/) : [];
    expect(rel).toContain('noopener');
  });

  it('o texto do rodapé contém "Feito por" e "Felipe Esteves"', () => {
    const texto = textoVisivel(rodapeHtml());
    expect(texto).toContain('Feito por');
    expect(texto).toContain('Felipe Esteves');
  });

  it('o nome do autor é o texto do próprio link', () => {
    const [l] = linksLinkedin();
    expect(l, 'link do LinkedIn ausente').toBeDefined();
    expect(l.texto).toContain('Felipe Esteves');
  });

  it('não há mailto: no rodapé (sem e-mail)', () => {
    expect(rodapeHtml()).not.toMatch(/mailto:/i);
  });
});
