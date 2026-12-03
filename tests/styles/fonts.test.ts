import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// T011 — Tipografia (specs/design.md §1.3 e §6; DA-13).
// Pronto quando: Fraunces + Inter auto-hospedadas, font-display: swap, subset latino.
// Testes de build leem dist/ (o build roda antes dos testes em `npm run verify`).
// Tolerante a onde o Astro coloca o CSS: <style> inline no HTML ou arquivos .css em dist/.

const raiz = fileURLToPath(new URL('../../', import.meta.url));
const distDir = `${raiz}dist/`;
const srcDir = `${raiz}src/`;

function listarArquivos(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? listarArquivos(`${dir}${e.name}/`) : [`${dir}${e.name}`],
  );
}

function semComentarios(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

const arquivosDist = listarArquivos(distDir);
const htmls = arquivosDist.filter((f) => f.endsWith('.html'));
const html = existsSync(`${distDir}index.html`) ? readFileSync(`${distDir}index.html`, 'utf8') : '';

/** Todo o CSS publicado: arquivos .css + blocos <style> de todos os HTML de dist/. */
function cssPublicado(): string {
  const deArquivos = arquivosDist.filter((f) => f.endsWith('.css')).map((f) => readFileSync(f, 'utf8'));
  const inline = htmls.flatMap((f) =>
    [...readFileSync(f, 'utf8').matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]),
  );
  return semComentarios([...deArquivos, ...inline].join('\n'));
}

function regrasFontFace(css: string): string[] {
  return [...css.matchAll(/@font-face\s*\{([^}]*)\}/gi)].map((m) => m[1]);
}

const css = cssPublicado();
const fontFaces = regrasFontFace(css);
const arquivosDeFonte = arquivosDist.filter((f) => /\.(woff2?|ttf|otf|eot)$/i.test(f));

/** <link> de preload de fonte no HTML. */
function preloadsDeFonte(doc: string): string[] {
  return [...doc.matchAll(/<link\b[^>]*>/gi)]
    .map((m) => m[0])
    .filter((tag) => /\brel\s*=\s*["']?preload/i.test(tag) && /\bas\s*=\s*["']?font/i.test(tag));
}

describe('T011 — fontes auto-hospedadas (design.md §1.3 e §6)', () => {
  const cdns = /fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr|fontsource\.org|unpkg\.com|use\.typekit|fonts\.bunny/i;

  it('dist/index.html e o CSS de dist/ não citam CDN de fontes', () => {
    expect(html, 'rode o build antes (dist/index.html ausente)').not.toBe('');
    expect(html).not.toMatch(cdns);
    expect(css).not.toMatch(cdns);
  });

  it('nenhum src: url(...) de @font-face aponta para http(s) externo', () => {
    const externas = fontFaces.flatMap((f) =>
      [...f.matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/gi)].map((m) => m[1]).filter((u) => /^(https?:)?\/\//i.test(u)),
    );
    expect(externas, 'as fontes devem ser servidas pelo próprio site').toEqual([]);
  });

  it('nenhum <link rel="preload" as="font"> aponta para http(s) externo', () => {
    const externos = preloadsDeFonte(html).filter((tag) => /\bhref\s*=\s*["']?(https?:)?\/\//i.test(tag));
    expect(externos).toEqual([]);
  });

  it('há arquivos .woff2 dentro de dist/', () => {
    expect(
      arquivosDeFonte.filter((f) => f.toLowerCase().endsWith('.woff2')).length,
      'nenhum .woff2 em dist/ — as fontes não foram baixadas no build',
    ).toBeGreaterThan(0);
  });

  it('há regras @font-face para Fraunces e para Inter', () => {
    expect(fontFaces.length, 'nenhuma regra @font-face no HTML/CSS de dist/').toBeGreaterThan(0);
    expect(fontFaces.some((f) => /font-family\s*:[^;]*fraunces/i.test(f)), '@font-face de Fraunces').toBe(true);
    expect(fontFaces.some((f) => /font-family\s*:[^;]*\binter\b/i.test(f)), '@font-face de Inter').toBe(true);
  });

  it('Fraunces tem a variante itálica (palavras de destaque nos títulos)', () => {
    const italico = fontFaces.some(
      (f) => /font-family\s*:[^;]*fraunces/i.test(f) && /font-style\s*:\s*italic/i.test(f),
    );
    expect(italico, '@font-face de Fraunces com font-style: italic').toBe(true);
  });

  it('toda regra @font-face tem font-display: swap', () => {
    expect(fontFaces.length, 'nenhuma regra @font-face no HTML/CSS de dist/').toBeGreaterThan(0);
    const semSwap = fontFaces.filter((f) => !/font-display\s*:\s*swap/i.test(f));
    expect(semSwap, 'regras @font-face sem font-display: swap').toEqual([]);
  });
});

// ---------- Subset latino ----------

/** Converte "U+0400-045F", "U+04??" ou "U+00E9" em [início, fim]. */
function faixa(token: string): [number, number] | null {
  const t = token.trim().replace(/^U\+/i, '');
  if (!t) return null;
  if (t.includes('?')) return [parseInt(t.replace(/\?/g, '0'), 16), parseInt(t.replace(/\?/g, 'F'), 16)];
  const [a, b] = t.split('-');
  const ini = parseInt(a, 16);
  const fim = b ? parseInt(b, 16) : ini;
  return Number.isNaN(ini) || Number.isNaN(fim) ? null : [ini, fim];
}

// Pontos representativos de cada script: se uma face cobre algum deles, não é subset latino.
const FORA_DO_LATINO: Record<string, number[]> = {
  cyrillic: [0x0410, 0x0430], // А, а
  greek: [0x0391, 0x03b1], // Α, α
  vietnamese: [0x1ea0, 0x01a0], // Ạ, Ơ
};

function scriptsCobertos(regra: string): string[] {
  const m = regra.match(/unicode-range\s*:\s*([^;]+)/i);
  if (!m) return []; // sem unicode-range não dá para afirmar nada — não fica frágil
  const faixas = m[1].split(',').map(faixa).filter((f): f is [number, number] => f !== null);
  return Object.entries(FORA_DO_LATINO)
    .filter(([, pontos]) => pontos.some((p) => faixas.some(([a, b]) => p >= a && p <= b)))
    .map(([nome]) => nome);
}

describe('T011 — subset latino', () => {
  it('nenhum arquivo de fonte em dist/ tem cyrillic/greek/vietnamese no nome', () => {
    const fora = arquivosDeFonte
      .map((f) => f.replace(distDir, 'dist/'))
      .filter((f) => /cyrillic|greek|vietnamese/i.test(f));
    expect(fora).toEqual([]);
  });

  it('nenhuma regra @font-face cobre cirílico, grego ou vietnamita (unicode-range)', () => {
    const fora = fontFaces
      .map((f) => ({ familia: f.match(/font-family\s*:\s*([^;]+)/i)?.[1]?.trim(), scripts: scriptsCobertos(f) }))
      .filter((r) => r.scripts.length > 0);
    expect(fora, 'use subsets: ["latin"]').toEqual([]);
  });

  it('o detector de unicode-range funciona', () => {
    expect(scriptsCobertos('unicode-range: U+0000-00FF, U+0131, U+2000-206F;')).toEqual([]);
    expect(scriptsCobertos('unicode-range: U+0301, U+0400-045F, U+0490-0491;')).toEqual(['cyrillic']);
    expect(scriptsCobertos('unicode-range: U+0370-0377, U+037A-037F, U+0384-03FF;')).toEqual(['greek']);
    expect(scriptsCobertos('unicode-range: U+0102-0103, U+01A0-01A1, U+1EA0-1EF9;')).toEqual(['vietnamese']);
    expect(scriptsCobertos('unicode-range: U+04??;')).toEqual(['cyrillic']);
    expect(scriptsCobertos('font-family: X;')).toEqual([]);
  });
});

// ---------- Tokens de família e uso no global.css ----------

function lerObrigatorio(caminho: string, nome: string): string {
  if (!existsSync(caminho)) throw new Error(`${nome} não existe (esperado em ${caminho})`);
  return semComentarios(readFileSync(caminho, 'utf8'));
}

function valorDoToken(nome: string): string {
  const tokens = lerObrigatorio(`${srcDir}styles/tokens.css`, 'src/styles/tokens.css');
  const m = tokens.match(new RegExp(`--${nome}\\s*:\\s*([^;}]+)[;}]`));
  if (!m) throw new Error(`token --${nome} não encontrado em src/styles/tokens.css (T011)`);
  return m[1].trim();
}

function regras(cssTexto: string): Array<{ seletores: string[]; corpo: string }> {
  return [...cssTexto.matchAll(/([^{}]+)\{([^}]*)\}/g)].map(([, sel, corpo]) => ({
    seletores: sel.split(',').map((s) => s.trim()),
    corpo,
  }));
}

describe('T011 — tokens de família em src/styles/tokens.css', () => {
  it('--cm-fonte-titulo contém Fraunces e tem fallback serifado', () => {
    const v = valorDoToken('cm-fonte-titulo');
    expect(v).toMatch(/fraunces/i);
    expect(v).toMatch(/\bserif\b/i);
  });

  it('--cm-fonte-texto contém Inter e tem fallback sem serifa', () => {
    const v = valorDoToken('cm-fonte-texto');
    expect(v).toMatch(/inter/i);
    expect(v).toMatch(/sans-serif|system-ui/i);
  });

  it('--cm-fonte-mono é a monoespaçada do sistema (sem fonte da web)', () => {
    const v = valorDoToken('cm-fonte-mono');
    expect(v).toMatch(/\bmonospace\b/i);
    expect(v).not.toMatch(/fraunces|inter/i);
  });
});

describe('T011 — src/styles/global.css aplica as famílias', () => {
  const caminho = `${srcDir}styles/global.css`;

  it('body usa font-family: var(--cm-fonte-texto)', () => {
    const r = regras(lerObrigatorio(caminho, 'src/styles/global.css')).filter((x) =>
      x.seletores.some((s) => /(^|\s)body$/.test(s)),
    );
    expect(r.some((x) => /font-family\s*:\s*var\(\s*--cm-fonte-texto\s*\)/.test(x.corpo))).toBe(true);
  });

  it('h1, h2 e h3 usam font-family: var(--cm-fonte-titulo)', () => {
    const r = regras(lerObrigatorio(caminho, 'src/styles/global.css')).filter((x) =>
      /font-family\s*:\s*var\(\s*--cm-fonte-titulo\s*\)/.test(x.corpo),
    );
    for (const h of ['h1', 'h2', 'h3']) {
      expect(
        r.some((x) => x.seletores.some((s) => new RegExp(`(^|\\s|>)${h}$`).test(s))),
        `${h} deve receber var(--cm-fonte-titulo)`,
      ).toBe(true);
    }
  });
});
