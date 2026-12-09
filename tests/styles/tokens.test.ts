import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// T010 — Design tokens (paleta A2) e estilos globais.
// CA13: cores = tokens da paleta A2 (specs/design.md §1.2).
// CA21 / DA-15: contraste WCAG 2.1 AA calculado a partir dos valores LIDOS de tokens.css
//   (texto marrom sobre laranja; branco só sobre marrom; branco sobre laranja é proibido).
// Regra do CLAUDE.md: cores só em tokens.css.

const srcDir = fileURLToPath(new URL('../../src/', import.meta.url));
const tokensPath = `${srcDir}styles/tokens.css`;
const globalPath = `${srcDir}styles/global.css`;

function lerObrigatorio(caminho: string, nome: string): string {
  if (!existsSync(caminho)) {
    throw new Error(`${nome} não existe (esperado em ${caminho}) — criado na T010`);
  }
  return readFileSync(caminho, 'utf8');
}

function semComentarios(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

/** Lê o valor hex de um token `--cm-*` em tokens.css. Falha com mensagem clara se ausente. */
function token(nome: string): string {
  const css = semComentarios(lerObrigatorio(tokensPath, 'src/styles/tokens.css'));
  const m = css.match(new RegExp(`--${nome}\\s*:\\s*(#[0-9a-fA-F]{3,8})\\s*[;}]`));
  if (!m) throw new Error(`token --${nome} não encontrado (como hex) em src/styles/tokens.css`);
  return m[1];
}

// ---------- WCAG 2.1: luminância relativa e razão de contraste ----------

function hexParaRgb(hex: string): [number, number, number] {
  let h = hex.replace('#', '');
  if (h.length === 3 || h.length === 4) h = [...h.slice(0, 3)].map((c) => c + c).join('');
  if (h.length === 8) h = h.slice(0, 6);
  if (!/^[0-9a-fA-F]{6}$/.test(h)) throw new Error(`hex inválido: ${hex}`);
  return [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as [number, number, number];
}

function luminancia(hex: string): number {
  const [r, g, b] = hexParaRgb(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contraste(a: string, b: string): number {
  const [l1, l2] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

const AA_TEXTO_NORMAL = 4.5;

// ---------- CA13 ----------

describe('T010 / CA13 — tokens da paleta A2 em src/styles/tokens.css', () => {
  const esperados: Record<string, string> = {
    'cm-creme': '#F7F0E6',
    'cm-pessego': '#FCE3CB',
    'cm-laranja-claro': '#F59A4A',
    'cm-laranja': '#E8741A',
    'cm-laranja-queimado': '#C85A0C',
    'cm-marrom': '#3A2318',
    'cm-branco': '#FFFFFF',
    // T080 (DA-22): paleta da página de referência (specs/referencia/style.css).
    'cm-cafe': '#1E1410', // espresso — fundo escuro principal
    'cm-cacau': '#2A1A12', // cocoa — fundo escuro secundário
    'cm-linho': '#EFE6DA', // linen — texto sobre fundo escuro / fundo claro
    'cm-papel': '#FAF6F0', // paper — cartões claros
  };

  it('tokens.css existe', () => {
    expect(existsSync(tokensPath), 'crie src/styles/tokens.css (T010)').toBe(true);
  });

  for (const [nome, hex] of Object.entries(esperados)) {
    it(`--${nome} = ${hex}`, () => {
      expect(token(nome).toUpperCase()).toBe(hex);
    });
  }

  it('os tokens estão declarados em :root', () => {
    const css = semComentarios(lerObrigatorio(tokensPath, 'src/styles/tokens.css'));
    const root = css.match(/:root\s*\{([^}]*)\}/);
    expect(root, 'tokens.css deve ter um bloco :root { ... }').not.toBeNull();
    for (const nome of Object.keys(esperados)) {
      expect(root![1], `--${nome} deve estar dentro de :root`).toMatch(new RegExp(`--${nome}\\s*:`));
    }
  });
});

// ---------- CA21 / DA-15 ----------

describe('T010 / CA21 / DA-15 — contraste WCAG 2.1 calculado a partir de tokens.css', () => {
  it('sanidade da função: preto sobre branco = 21:1 e cor sobre ela mesma = 1:1', () => {
    expect(contraste('#000000', '#FFFFFF')).toBeCloseTo(21, 5);
    expect(contraste('#FFF', '#000')).toBeCloseTo(21, 5);
    expect(contraste('#E8741A', '#E8741A')).toBeCloseTo(1, 5);
  });

  const permitidos: Array<[string, string, string]> = [
    ['marrom sobre laranja (menu, botão WhatsApp, cards)', 'cm-marrom', 'cm-laranja'],
    ['marrom sobre laranja-claro', 'cm-marrom', 'cm-laranja-claro'],
    ['branco sobre marrom (botão secundário, seção de lojas)', 'cm-branco', 'cm-marrom'],
    ['marrom sobre creme', 'cm-marrom', 'cm-creme'],
    ['marrom sobre pêssego (hero)', 'cm-marrom', 'cm-pessego'],
    // T080 (DA-22) + T089 (DA-13): pares da referência e cards escuros de Lojas
    ['linho sobre café (header, footer, cards de Lojas)', 'cm-linho', 'cm-cafe'],
    ['linho sobre cacau (seções Destaques e Lojas)', 'cm-linho', 'cm-cacau'],
    ['papel sobre café', 'cm-papel', 'cm-cafe'],
    ['laranja como TEXTO sobre café (links do footer, detalhes dos cards de Lojas)', 'cm-laranja', 'cm-cafe'],
    ['laranja como TEXTO sobre cacau', 'cm-laranja', 'cm-cacau'],
    ['café sobre laranja (botão WhatsApp nos cards de Lojas, DA-15)', 'cm-cafe', 'cm-laranja'],
    ['marrom sobre linho (seção Parceiros)', 'cm-marrom', 'cm-linho'],
    // T090 (DA-13): título e subtítulo de Lojas em café sobre o fundo linho
    ['café sobre linho (título de Lojas)', 'cm-cafe', 'cm-linho'],
    ['cacau sobre linho', 'cm-cacau', 'cm-linho'],
    ['marrom sobre papel (cartões)', 'cm-marrom', 'cm-papel'],
  ];

  for (const [rotulo, texto, fundo] of permitidos) {
    it(`${rotulo} >= 4.5:1`, () => {
      const r = contraste(token(texto), token(fundo));
      expect(r, `${rotulo}: ${r.toFixed(2)}:1`).toBeGreaterThanOrEqual(AA_TEXTO_NORMAL);
    });
  }

  it('documenta a proibição: branco sobre laranja < 4.5:1 (por isso o texto sobre laranja é marrom)', () => {
    const r = contraste(token('cm-branco'), token('cm-laranja'));
    expect(r, `branco sobre laranja: ${r.toFixed(2)}:1`).toBeLessThan(AA_TEXTO_NORMAL);
  });

  it('DA-15 com a paleta nova: linho e papel sobre laranja < 4.5:1 (sobre laranja o texto é marrom)', () => {
    for (const claro of ['cm-linho', 'cm-papel', 'cm-branco']) {
      const r = contraste(token(claro), token('cm-laranja'));
      expect(r, `${claro} sobre laranja: ${r.toFixed(2)}:1`).toBeLessThan(AA_TEXTO_NORMAL);
    }
  });

  it('documenta a proibição: branco sobre laranja-queimado < 4.5:1', () => {
    const r = contraste(token('cm-branco'), token('cm-laranja-queimado'));
    expect(r, `branco sobre laranja-queimado: ${r.toFixed(2)}:1`).toBeLessThan(AA_TEXTO_NORMAL);
  });
});

// ---------- Cores só em tokens.css ----------

function listarArquivos(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? listarArquivos(`${dir}${e.name}/`) : [`${dir}${e.name}`],
  );
}

/** Extrai o CSS de um arquivo: .css inteiro; .astro só blocos <style> e atributos style="...". */
function cssDoArquivo(caminho: string): string {
  const texto = readFileSync(caminho, 'utf8');
  return caminho.endsWith('.css') ? texto : cssDeAstro(texto);
}

function cssDeAstro(texto: string): string {
  const blocos = [...texto.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]);
  const inline = [...texto.matchAll(/\bstyle\s*=\s*(["'])([\s\S]*?)\1/gi)].map((m) => `${m[2]};`);
  return [...blocos, ...inline].join('\n');
}

/**
 * Procura cores literais apenas em VALORES de declarações CSS (trechos que terminam em ; ou }),
 * para não confundir seletores de id (#lojas { ... }) com hex. Ignora conteúdo de url(...).
 */
function coresLiterais(css: string): string[] {
  const limpo = semComentarios(css).replace(/url\([^)]*\)/gi, 'url()');
  const declaracoes = limpo.match(/[^{};]+(?=[;}])/g) ?? [];
  const achados: string[] = [];
  for (const d of declaracoes) {
    const hex = d.match(/#(?:[0-9a-fA-F]{8}|[0-9a-fA-F]{6}|[0-9a-fA-F]{3,4})\b/g) ?? [];
    const func = d.match(/\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch)\s*\(/gi) ?? [];
    achados.push(...[...hex, ...func].map((c) => `${c.trim()}  ←  ${d.trim()}`));
  }
  return achados;
}

describe('T010 — cores só em src/styles/tokens.css', () => {
  it('nenhum .css (exceto tokens.css) nem <style>/style="" em .astro usa cor literal', () => {
    const arquivos = listarArquivos(srcDir).filter(
      (f) => (f.endsWith('.css') || f.endsWith('.astro')) && !f.endsWith('styles/tokens.css'),
    );
    const violacoes = arquivos.flatMap((f) =>
      coresLiterais(cssDoArquivo(f)).map((c) => `${f.replace(srcDir, 'src/')}: ${c}`),
    );
    expect(violacoes, 'use var(--cm-*) de tokens.css em vez de cor literal').toEqual([]);
  });

  it('o detector pega cores literais e ignora seletores de id e âncoras', () => {
    expect(coresLiterais('a { color: #fff; }')).toHaveLength(1);
    expect(coresLiterais('a { background: rgba(0, 0, 0, .5) }')).toHaveLength(1);
    expect(coresLiterais('#fab { color: var(--cm-marrom); }')).toEqual([]);
    expect(coresLiterais('a:hover #add { color: var(--cm-marrom) }')).toEqual([]);
    const astro = '<a href="#lojas">Lojas</a><div style="color: #E8741A"></div><style>p { color: #000 }</style>';
    expect(coresLiterais(cssDeAstro(astro))).toHaveLength(2); // inline + <style>; a âncora não conta
  });

  it('nenhum token --cm-* é (re)definido fora de tokens.css', () => {
    const arquivos = listarArquivos(srcDir).filter(
      (f) => (f.endsWith('.css') || f.endsWith('.astro')) && !f.endsWith('styles/tokens.css'),
    );
    const redefinicoes = arquivos.filter((f) => /--cm-[\w-]+\s*:/.test(semComentarios(cssDoArquivo(f))));
    expect(redefinicoes.map((f) => f.replace(srcDir, 'src/'))).toEqual([]);
  });
});

// ---------- global.css ----------

describe('T010 — src/styles/global.css depende dos tokens', () => {
  it('global.css existe', () => {
    expect(existsSync(globalPath), 'crie src/styles/global.css (T010)').toBe(true);
  });

  it('global.css usa variáveis var(--cm-*)', () => {
    const css = semComentarios(lerObrigatorio(globalPath, 'src/styles/global.css'));
    expect(css).toMatch(/var\(\s*--cm-/);
  });

  it('o body usa --cm-marrom como cor de texto', () => {
    const css = semComentarios(lerObrigatorio(globalPath, 'src/styles/global.css'));
    const regrasBody = [...css.matchAll(/([^{}]+)\{([^}]*)\}/g)].filter(([, sel]) =>
      sel.split(',').some((s) => /(^|\s)body\s*$/.test(s.trim())),
    );
    expect(regrasBody.length, 'global.css deve ter uma regra para body').toBeGreaterThan(0);
    const corDoTexto = regrasBody.some(([, , corpo]) =>
      /(?:^|[;\s])color\s*:\s*var\(\s*--cm-marrom\s*\)/.test(corpo),
    );
    expect(corDoTexto, 'body { color: var(--cm-marrom) }').toBe(true);
  });

  it('tokens.css é carregado (importado por global.css ou por algum arquivo de src/)', () => {
    const css = semComentarios(lerObrigatorio(globalPath, 'src/styles/global.css'));
    const importadoNoGlobal = /@import\s+(?:url\()?\s*["']?[^"')]*tokens\.css/.test(css);
    const importadoEmSrc = listarArquivos(srcDir)
      .filter((f) => /\.(astro|ts|mjs|js)$/.test(f))
      .some((f) => /import\s+["'][^"']*styles\/tokens\.css["']/.test(readFileSync(f, 'utf8')));
    expect(importadoNoGlobal || importadoEmSrc, 'importe tokens.css (em global.css ou no layout)').toBe(true);
  });
});

// ---------- T088: palavra de fundo do quarto 3D usa transparent ----------

describe('T088 — tokens --cm-quarto-0..5-palavra usam transparent no color-mix', () => {
  for (let i = 0; i <= 5; i++) {
    const nome = `cm-quarto-${i}-palavra`;
    it(`--${nome} mistura com transparent (sem cor sólida de fundo da etapa)`, () => {
      const css = semComentarios(lerObrigatorio(tokensPath, 'src/styles/tokens.css'));
      const m = css.match(new RegExp(`--${nome}\\s*:\\s*([^;]+);`));
      expect(m, `token --${nome} ausente em src/styles/tokens.css`).not.toBeNull();
      const valor = m![1].trim();
      expect(valor, `--${nome} deve usar color-mix(..., transparent)`).toMatch(
        /^color-mix\([^;]*\btransparent\b[^;]*\)$/i,
      );
      const refs = valor.match(/var\(\s*--cm-[\w-]+\s*\)/g) ?? [];
      expect(
        refs,
        `--${nome} deve combinar apenas uma cor da paleta com transparent (não duas cores sólidas): ${valor}`,
      ).toHaveLength(1);
    });
  }
});

// ---------- T088: faixa escura degradê (véu) na base da foto dos cards de Lojas ----------

describe('T088 — token --cm-veu-foto-loja em src/styles/tokens.css', () => {
  it('declara --cm-veu-foto-loja em :root usando linear-gradient com cor escura da paleta (sem cor literal)', () => {
    const css = semComentarios(lerObrigatorio(tokensPath, 'src/styles/tokens.css'));
    const root = css.match(/:root\s*\{([^}]*)\}/);
    expect(root, 'tokens.css deve ter um bloco :root { ... }').not.toBeNull();
    const m = root![1].match(/--cm-veu-foto-loja\s*:\s*([^;]+);/);
    expect(m, 'token --cm-veu-foto-loja ausente em :root de src/styles/tokens.css').not.toBeNull();
    const valor = m![1].trim();
    expect(valor).toMatch(/^linear-gradient\(/i);
    expect(valor, 'deve usar cor escura da paleta (--cm-cafe, --cm-cacau ou --cm-marrom)').toMatch(
      /var\(\s*--cm-(?:cafe|cacau|marrom)\s*\)/,
    );
    expect(valor, 'não pode conter cor literal hex/rgb/hsl').not.toMatch(
      /#[0-9a-fA-F]{3,8}\b|\b(?:rgba?|hsla?)\s*\(/i,
    );
  });
});
