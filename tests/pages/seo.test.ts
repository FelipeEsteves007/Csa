import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// T012 — Layout base + SEO mínimo (SPEC M09; specs/design.md §7).
// Pronto quando: lang="pt-BR", title/description com as três cidades, Open Graph, favicon provisório.
// Lê o HTML publicado em dist/ (o build roda antes dos testes em `npm run verify`).
// Não testa o texto exato (é conteúdo da empresa, em src/data/site.ts → `seo`); testa o HTML.

const raiz = fileURLToPath(new URL('../../', import.meta.url));
const caminhoHtml = `${raiz}dist/index.html`;
const html = existsSync(caminhoHtml) ? readFileSync(caminhoHtml, 'utf8') : '';
const head = html.match(/<head[^>]*>([\s\S]*?)<\/head>/i)?.[1] ?? '';

const NOME = 'Casa Móveis e Colchões';
const CIDADES = ['Cerqueira César', 'Itaí', 'Avaré'];

/** Decodifica entidades HTML comuns (nomeadas e numéricas) e normaliza Unicode (NFC). */
function decodificar(texto: string): string {
  const nomeadas: Record<string, string> = {
    amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ',
    aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú',
    Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú',
    atilde: 'ã', otilde: 'õ', Atilde: 'Ã', Otilde: 'Õ',
    acirc: 'â', ecirc: 'ê', ocirc: 'ô', Acirc: 'Â', Ecirc: 'Ê', Ocirc: 'Ô',
    ccedil: 'ç', Ccedil: 'Ç', agrave: 'à', Agrave: 'À', middot: '·', ndash: '–', mdash: '—',
  };
  return texto
    .replace(/&#x([0-9a-f]+);/gi, (_, h: string) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d: string) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&([a-z]+);/gi, (m, n: string) => nomeadas[n] ?? m)
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .trim();
}

/** Atributos de uma tag, independente da ordem e do tipo de aspas. */
function atributos(tag: string): Record<string, string> {
  const attrs: Record<string, string> = {};
  for (const m of tag.matchAll(/([a-z:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)) {
    attrs[m[1].toLowerCase()] = decodificar(m[2] ?? m[3] ?? m[4] ?? '');
  }
  return attrs;
}

function tags(nome: string): Record<string, string>[] {
  return [...head.matchAll(new RegExp(`<${nome}\\b[^>]*>`, 'gi'))].map((m) => atributos(m[0]));
}

function meta(chave: 'name' | 'property', valor: string): string | undefined {
  return tags('meta').find((a) => a[chave]?.toLowerCase() === valor.toLowerCase())?.content;
}

const titulo = decodificar(head.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '');
const descricao = meta('name', 'description') ?? '';

describe('T012 — SEO e metadados (dist/index.html)', () => {
  it('existe o HTML publicado com <head>', () => {
    expect(html, 'rode `npm run build` antes').not.toBe('');
    expect(head).not.toBe('');
  });

  it('<html lang="pt-BR">', () => {
    const tagHtml = html.match(/<html\b[^>]*>/i)?.[0] ?? '';
    expect(atributos(tagHtml).lang).toBe('pt-BR');
  });

  it('meta charset utf-8', () => {
    const charset = tags('meta').find((a) => 'charset' in a)?.charset;
    expect(charset?.toLowerCase()).toBe('utf-8');
  });

  it('meta viewport responsivo', () => {
    const viewport = meta('name', 'viewport') ?? '';
    expect(viewport).toMatch(/width\s*=\s*device-width/);
    expect(viewport).toMatch(/initial-scale\s*=\s*1/);
  });

  it('<title> único, não vazio, com o nome da empresa', () => {
    expect(head.match(/<title[\s>]/gi) ?? []).toHaveLength(1);
    expect(titulo).not.toBe('');
    expect(titulo).toContain(NOME);
  });

  it.each(CIDADES)('<title> cita a cidade %s', (cidade) => {
    expect(titulo).toContain(cidade);
  });

  it('<meta name="description"> única e não vazia', () => {
    expect(tags('meta').filter((a) => a.name?.toLowerCase() === 'description')).toHaveLength(1);
    expect(descricao).not.toBe('');
  });

  it.each(CIDADES)('description cita a cidade %s', (cidade) => {
    expect(descricao).toContain(cidade);
  });

  describe('Open Graph mínimo', () => {
    it('og:title igual ao <title>', () => {
      expect(meta('property', 'og:title')).toBe(titulo);
    });

    it('og:description igual à meta description', () => {
      expect(meta('property', 'og:description')).toBe(descricao);
    });

    it('og:type = website', () => {
      expect(meta('property', 'og:type')).toBe('website');
    });

    it('og:locale = pt_BR', () => {
      expect(meta('property', 'og:locale')).toBe('pt_BR');
    });

    it('og:site_name com o nome da empresa', () => {
      expect(meta('property', 'og:site_name') ?? '').toContain(NOME);
    });

    it('og:url e og:image, se presentes, são URLs absolutas (exigidas só com `site` definido / T061)', () => {
      for (const prop of ['og:url', 'og:image']) {
        const valor = meta('property', prop);
        if (valor !== undefined) expect(valor, prop).toMatch(/^https?:\/\//);
      }
    });
  });

  describe('favicon provisório', () => {
    it('<link rel="icon" type="image/svg+xml" href="/favicon.svg">', () => {
      const icone = tags('link').find((a) => a.rel?.toLowerCase().split(/\s+/).includes('icon'));
      expect(icone, 'link rel="icon" ausente').toBeDefined();
      expect(icone?.type).toBe('image/svg+xml');
      expect(icone?.href).toBe('/favicon.svg');
    });

    it('public/favicon.svg existe e é um SVG', () => {
      const arq = `${raiz}public/favicon.svg`;
      expect(existsSync(arq)).toBe(true);
      expect(readFileSync(arq, 'utf8')).toMatch(/<svg\b/i);
    });

    it('dist/favicon.svg é publicado', () => {
      expect(existsSync(`${raiz}dist/favicon.svg`)).toBe(true);
    });
  });

  it('nenhum "PENDENTE" no <head> (nome e cidades são conhecidos)', () => {
    expect(head).not.toMatch(/PENDENTE/i);
  });
});
