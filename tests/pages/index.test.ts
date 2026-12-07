import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// Guardas permanentes sobre o HTML publicado (dist/). Passam hoje e quebram
// no dia em que alguém violar a regra — por isso existem antes das features.
const html = readFileSync(fileURLToPath(new URL('../../dist/index.html', import.meta.url)), 'utf8');

// Marcação sem o corpo de <script> inline (sem src): o código do LazyMap cita a URL do embed,
// mas texto dentro de script não é requisição. Mesma regra de tests/pages/mapa.test.ts.
const marcacao = html.replace(/<script\b(?![^>]*\bsrc\s*=)[^>]*>[\s\S]*?<\/script>/gi, '');

describe('página inicial publicada', () => {
  it('CA10/DA-16: nenhum Google Maps nem iframe no HTML inicial', () => {
    expect(html).not.toMatch(/<iframe/i);
    // src/href de script, link, img etc. continuam dentro de `marcacao`.
    expect(marcacao).not.toMatch(/google\.[a-z.]+\/maps|maps\.google|maps\.googleapis/i);
  });

  it('CA09: nenhum formulário', () => {
    expect(html).not.toMatch(/<form/i);
  });

  it('CA05/Art. V: nenhum preço em reais', () => {
    expect(html).not.toMatch(/R\$\s?\d/);
  });
});

// T039 — montagem da página (design §2.2; CA01).
describe('T039 — montagem da página', () => {
  const DIR_DEPOIMENTOS = fileURLToPath(new URL('../../src/content/depoimentos', import.meta.url));
  const TEM_DEPOIMENTOS =
    existsSync(DIR_DEPOIMENTOS) && readdirSync(DIR_DEPOIMENTOS).some((f) => f.endsWith('.json'));
  const ORDEM = ['inicio', 'sobre', 'destaques', 'parceiros', 'pagamento', 'depoimentos', 'lojas'].filter(
    (id) => TEM_DEPOIMENTOS || id !== 'depoimentos',
  );

  const semScripts = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');
  const main = semScripts.match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1] ?? '';

  it('CA01: seções dentro do <main> na ordem do design §2.2', () => {
    expect(main, '<main> ausente').not.toBe('');
    const ids = [...main.matchAll(/<section\b[^>]*\bid\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1]);
    expect(ids.filter((id) => ORDEM.includes(id))).toEqual(ORDEM);
  });

  it('DA-1: sem depoimentos, não existe #depoimentos', () => {
    if (TEM_DEPOIMENTOS) return;
    expect(semScripts).not.toMatch(/\bid\s*=\s*["']depoimentos["']/i);
  });

  it('há exatamente um <main> e um <footer>, com o footer depois do main', () => {
    expect(semScripts.match(/<main\b/gi) ?? []).toHaveLength(1);
    expect(semScripts.match(/<footer\b/gi) ?? []).toHaveLength(1);
    expect(semScripts.search(/<footer\b/i)).toBeGreaterThan(semScripts.search(/<\/main>/i));
  });

  it('toda âncora interna (href="#...") aponta para um id existente', () => {
    const ids = new Set([...semScripts.matchAll(/\bid\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1]));
    const hrefs = [...semScripts.matchAll(/\bhref\s*=\s*["']#([^"']*)["']/gi)].map((m) => m[1]).filter(Boolean);
    expect(hrefs.length, 'nenhuma âncora interna encontrada').toBeGreaterThan(0);
    const quebradas = [...new Set(hrefs)].filter((h) => !ids.has(h));
    expect(quebradas, `âncoras sem alvo: ${quebradas.join(', ')}`).toEqual([]);
  });

  it('ids duplicados não existem', () => {
    const ids = [...semScripts.matchAll(/\sid\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1]);
    const duplicados = ids.filter((id, i) => ids.indexOf(id) !== i);
    expect(duplicados).toEqual([]);
  });
});
