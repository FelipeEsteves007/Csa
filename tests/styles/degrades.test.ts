import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { AA_TEXTO_NORMAL, contraste } from './contraste-helpers';

// T044 — Acabamento com degradês (DA-20; SPEC CA13, CA21; DA-15).
//  1. degradê só como token --cm-degrade-* em tokens.css, com paradas var(--cm-<paleta A2>);
//  2. nenhum *-gradient( fora de tokens.css;
//  3. contraste AA no PIOR ponto: em todas as paradas existe texto legível (marrom OU branco);
//  4. nada anima background / background-image / background-position (repintura pesada);
//  5. os degradês são realmente usados (Hero, fundos, destaques) e chegam ao CSS gerado.
// A aprovação visual é manual (usuário).

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const srcDir = join(RAIZ, 'src');
const tokensPath = join(srcDir, 'styles', 'tokens.css');

// T081: + cores da paleta da referência (T080, DA-22), já com contraste medido em tokens.test.ts.
const PALETA = ['creme', 'pessego', 'laranja-claro', 'laranja', 'laranja-queimado', 'marrom', 'branco', 'cafe', 'cacau', 'linho', 'papel'];

function semComentarios(texto: string): string {
  return texto.replace(/\/\*[\s\S]*?\*\//g, '').replace(/<!--[\s\S]*?-->/g, '');
}

function listar(dir: string): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? listar(join(dir, e.name)) : [join(dir, e.name)],
  );
}
const rel = (f: string) => f.replace(RAIZ, '').replace(/\\/g, '/').replace(/^\//, '');
const ler = (f: string) => readFileSync(f, 'utf8');

const tokensCss = semComentarios(ler(tokensPath));

/** Hex de cada cor da paleta, lido de tokens.css. */
function hexDaPaleta(nome: string): string {
  const m = tokensCss.match(new RegExp(`--cm-${nome}\\s*:\\s*(#[0-9a-fA-F]{6})\\s*;`));
  if (!m) throw new Error(`--cm-${nome} não encontrado como hex em tokens.css`);
  return m[1];
}

/** Todos os tokens --cm-degrade-* (nome -> valor). */
function degrades(css: string): Array<[string, string]> {
  return [...css.matchAll(/(--cm-degrade-[\w-]+)\s*:\s*([^;]+);/g)].map((m) => [m[1], m[2].trim()]);
}

const KEYWORDS = new Set([
  'to', 'top', 'bottom', 'left', 'right', 'center', 'at', 'circle', 'ellipse', 'closest-side',
  'farthest-side', 'closest-corner', 'farthest-corner', 'in', 'srgb', 'oklab', 'oklch', 'shorter', 'longer', 'hue',
]);

/**
 * Analisa o valor de um degradê: devolve as cores (var(--cm-*)) e os problemas
 * (função que não seja linear/radial, cor literal, identificador de cor, var fora da paleta).
 */
function analisar(valor: string): { cores: string[]; problemas: string[] } {
  const problemas: string[] = [];
  const cores = [...valor.matchAll(/var\(\s*--cm-([\w-]+)\s*\)/g)].map((m) => m[1]);
  for (const c of cores) if (!PALETA.includes(c)) problemas.push(`var(--cm-${c}) não é cor da paleta A2`);

  if (!/^(?:linear|radial)-gradient\(/.test(valor)) problemas.push('deve começar com linear-gradient( ou radial-gradient(');
  const funcoes = [...valor.matchAll(/([a-z-]+)\s*\(/g)].map((m) => m[1]).filter((f) => f !== 'var');
  for (const f of funcoes) if (!/^(linear|radial)-gradient$/.test(f)) problemas.push(`função não permitida: ${f}()`);

  const resto = valor
    .replace(/var\(\s*--cm-[\w-]+\s*\)/g, ' ')
    .replace(/(?:linear|radial)-gradient\s*\(/g, ' ')
    .replace(/-?\d*\.?\d+(?:deg|turn|rad|grad|%|px|rem|em)?/g, ' ')
    .replace(/[(),]/g, ' ');
  for (const palavra of resto.split(/\s+/).filter(Boolean)) {
    if (!KEYWORDS.has(palavra)) problemas.push(`valor não permitido (cor literal/nome de cor?): "${palavra}"`);
  }
  if (/#[0-9a-fA-F]{3,8}\b/.test(valor)) problemas.push('hex literal dentro do degradê');
  if (cores.length < 2) problemas.push('degradê precisa de ao menos 2 paradas var(--cm-*)');
  return { cores, problemas };
}

// ---------- 1. tokens ----------

describe('T044 / CA13 — degradês só como tokens da paleta A2 em tokens.css', () => {
  const lista = degrades(tokensCss);

  it('tokens.css define ao menos um --cm-degrade-*', () => {
    expect(lista.length, 'declare --cm-degrade-<nome>: linear-gradient(..., var(--cm-...)) em :root').toBeGreaterThan(0);
  });

  it('todo --cm-degrade-* é linear/radial-gradient com paradas var(--cm-<paleta>) e nenhuma cor literal', () => {
    expect(lista.length, 'sem tokens --cm-degrade-* ainda').toBeGreaterThan(0);
    const problemas = lista.flatMap(([nome, valor]) => analisar(valor).problemas.map((p) => `${nome}: ${p}`));
    expect(problemas).toEqual([]);
  });

  it('os tokens de degradê estão dentro de :root', () => {
    const root = tokensCss.match(/:root\s*\{([\s\S]*)\}/);
    expect(root).not.toBeNull();
    expect(degrades(root![1]).length).toBeGreaterThan(0);
  });

  it('o analisador aceita paleta e rejeita literais (sanidade)', () => {
    expect(analisar('linear-gradient(135deg, var(--cm-pessego) 0%, var(--cm-creme) 100%)').problemas).toEqual([]);
    expect(analisar('radial-gradient(circle at 20% 0%, var(--cm-laranja-claro), var(--cm-laranja))').problemas).toEqual([]);
    expect(analisar('linear-gradient(90deg, #fff, var(--cm-creme))').problemas.length).toBeGreaterThan(0);
    expect(analisar('linear-gradient(90deg, orange, var(--cm-creme))').problemas.length).toBeGreaterThan(0);
    expect(analisar('linear-gradient(90deg, rgb(0 0 0), var(--cm-creme))').problemas.length).toBeGreaterThan(0);
    expect(analisar('linear-gradient(90deg, transparent, var(--cm-creme))').problemas.length).toBeGreaterThan(0);
    expect(analisar('linear-gradient(90deg, var(--cm-azul), var(--cm-creme))').problemas.length).toBeGreaterThan(0);
  });
});

// ---------- 2. degradê só em tokens.css ----------

describe('T044 — nenhum gradient() fora de tokens.css', () => {
  const GRADIENTE = /\b(?:repeating-)?(?:linear|radial|conic)-gradient\s*\(/;

  function semComentariosDoArquivo(f: string): string {
    const t = semComentarios(ler(f));
    return f.endsWith('.ts') ? t.replace(/^\s*\/\/.*$/gm, '') : t;
  }

  it('src/**/*.{astro,css,ts} (exceto tokens.css) usam var(--cm-degrade-*), nunca gradient() próprio', () => {
    const arquivos = listar(srcDir).filter((f) => /\.(astro|css|ts)$/.test(f) && !f.endsWith(join('styles', 'tokens.css')));
    const violacoes = arquivos.filter((f) => GRADIENTE.test(semComentariosDoArquivo(f))).map(rel);
    expect(violacoes, 'mova o degradê para tokens.css como --cm-degrade-*').toEqual([]);
  });

  it('o detector ignora comentários e pega gradientes reais (sanidade)', () => {
    expect(GRADIENTE.test(semComentarios('/* linear-gradient(red, blue) */ a{}'))).toBe(false);
    expect(GRADIENTE.test('a { background: radial-gradient(red, blue) }')).toBe(true);
    expect(GRADIENTE.test('a { background: conic-gradient(red, blue) }')).toBe(true);
  });
});

// ---------- 3. contraste no pior ponto ----------

describe('T044 / CA21 / DA-15 — contraste AA no pior ponto de cada degradê', () => {
  it(
    'em TODAS as paradas há texto legível: marrom >= 4.5 em todas (degradê claro/laranja) OU branco >= 4.5 em todas (degradê marrom). ' +
      'Consequência: laranja-queimado (marrom ~3.4 e branco ~4.3, ambos abaixo de 4.5) não pode entrar em degradê com texto.',
    () => {
      const lista = degrades(tokensCss);
      expect(lista.length, 'sem tokens --cm-degrade-* ainda').toBeGreaterThan(0);
      const marrom = hexDaPaleta('marrom');
      const branco = hexDaPaleta('branco');
      const falhas: string[] = [];
      for (const [nome, valor] of lista) {
        const hexes = [...new Set(analisar(valor).cores.filter((c) => PALETA.includes(c)))].map((c) => [c, hexDaPaleta(c)] as const);
        const piorMarrom = Math.min(...hexes.map(([, h]) => contraste(marrom, h)));
        const piorBranco = Math.min(...hexes.map(([, h]) => contraste(branco, h)));
        if (piorMarrom < AA_TEXTO_NORMAL && piorBranco < AA_TEXTO_NORMAL) {
          falhas.push(
            `${nome}: pior ponto marrom=${piorMarrom.toFixed(2)}:1, branco=${piorBranco.toFixed(2)}:1 (paradas: ${hexes.map(([c]) => c).join(', ')})`,
          );
        }
      }
      expect(falhas).toEqual([]);
    },
  );

  it('sobre laranja o texto é marrom: nenhum degradê com laranja/laranja-claro mistura marrom ou branco como parada', () => {
    const falhas = degrades(tokensCss)
      .filter(([, v]) => /--cm-laranja(?:-claro)?\)/.test(v) && /--cm-(?:marrom|branco)\)/.test(v))
      .map(([n]) => n);
    expect(falhas, 'degradê laranja + marrom/branco deixa o texto ilegível numa das pontas').toEqual([]);
  });
});

// ---------- 4. sem animar background ----------

describe('T044 — nenhum degradê/fundo animado em propriedade que force repintura', () => {
  const PROP = '(?:background(?![-\\w])|background-(?:image|position|size))';
  const TRANSITION = new RegExp(`transition(?:-property)?\\s*:[^;}]*${PROP}`, 'i');
  const DECL_BG = new RegExp(`${PROP}\\s*:`, 'i');
  const GSAP_CHAVE = /\b(?:background|backgroundImage|backgroundPosition|backgroundSize)\b\s*:|['"](?:background|background-image|background-position|background-size)['"]|\.style\.background(?!Color)/;

  function keyframes(css: string): string[] {
    const blocos: string[] = [];
    const re = /@(?:-webkit-)?keyframes\s+[\w-]+\s*\{/g;
    let m: RegExpExecArray | null;
    while ((m = re.exec(css))) {
      let prof = 1;
      let i = m.index + m[0].length;
      while (i < css.length && prof > 0) prof += css[i] === '{' ? 1 : css[i] === '}' ? -1 : 0, i++;
      blocos.push(css.slice(m.index, i));
    }
    return blocos;
  }

  const fontes = listar(srcDir).filter((f) => /\.(astro|css|ts)$/.test(f));

  it('nenhum transition/transition-property de background, background-image, -position ou -size', () => {
    const violacoes = fontes.filter((f) => TRANSITION.test(semComentarios(ler(f)))).map(rel);
    expect(violacoes).toEqual([]);
  });

  it('nenhum @keyframes mexe em background, background-image, -position ou -size', () => {
    const violacoes = fontes.filter((f) => keyframes(semComentarios(ler(f))).some((k) => DECL_BG.test(k))).map(rel);
    expect(violacoes).toEqual([]);
  });

  it('nenhum script (GSAP/JS) anima ou escreve background, backgroundImage, backgroundPosition', () => {
    const scripts = fontes.filter((f) => f.endsWith('.ts') || f.endsWith('.astro'));
    const violacoes = scripts
      .filter((f) => {
        const t = semComentarios(ler(f));
        const js = f.endsWith('.ts') ? t : [...t.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]).join('\n');
        return GSAP_CHAVE.test(js.replace(/^\s*\/\/.*$/gm, ''));
      })
      .map(rel);
    expect(violacoes).toEqual([]);
  });

  it('os detectores pegam os casos proibidos e deixam background-color passar (sanidade)', () => {
    expect(TRANSITION.test('a { transition: background .3s }')).toBe(true);
    expect(TRANSITION.test('a { transition: opacity .2s, background-position 1s }')).toBe(true);
    expect(TRANSITION.test('a { transition-property: background-image }')).toBe(true);
    expect(TRANSITION.test('a { transition: background-color .2s, color .2s }')).toBe(false);
    expect(keyframes('@keyframes x { to { background-position: 100% 0 } } a{}').some((k) => DECL_BG.test(k))).toBe(true);
    expect(GSAP_CHAVE.test("gsap.to(el, { backgroundPosition: '100% 0' })")).toBe(true);
    expect(GSAP_CHAVE.test("gsap.to(el, { opacity: 0 })")).toBe(false);
  });
});

// ---------- 5. aplicação ----------

describe('T044 — degradês aplicados (Hero, fundos, destaques) e presentes no CSS gerado', () => {
  const USA = /var\(\s*--cm-degrade-[\w-]+\s*\)/;
  const usa = (arquivo: string) => existsSync(arquivo) && USA.test(semComentarios(ler(arquivo)));
  const comp = (...p: string[]) => join(srcDir, 'components', ...p);

  it('o Hero usa var(--cm-degrade-*)', () => {
    expect(usa(comp('sections', 'Hero.astro')), 'aplique um degradê suave no fundo do Hero').toBe(true);
  });

  // Fundos claros: cada componente usa o token do degradê da sua cor-base.
  // T081 (DA-22) + T090 (DA-13): fundos claros na paleta nova (papel/linho). Só Destaques é cacau sólido
  // (seção escura, sem degradê — verificado em "estados sem degradê no CSS publicado"); Lojas voltou a linho (T090).
  const FUNDOS: Array<[string, string[], string[]]> = [
    ['Sobre', ['sections', 'Sobre.astro'], ['papel']],
    ['Parceiros', ['sections', 'Parceiros.astro'], ['linho']],
    ['Depoimentos', ['sections', 'Depoimentos.astro'], ['papel']],
    ['Lojas (T090)', ['sections', 'Lojas.astro'], ['linho']],
    ['FundoPalco (camadas linho e papel)', ['layout', 'FundoPalco.astro'], ['linho', 'papel']],
  ];
  it.each(FUNDOS)('fundo claro: %s usa --cm-degrade-<cor-base>', (_nome, caminho, tokens) => {
    const css = semComentarios(ler(comp(...caminho)));
    for (const t of tokens) {
      expect(css, `${caminho.join('/')} deve usar background-image: var(--cm-degrade-${t})`).toMatch(
        new RegExp(`background-image\\s*:\\s*var\\(\\s*--cm-degrade-${t}\\s*\\)`),
      );
    }
  });

  // Destaques laranja: botão, FAB e cards do seletor. T081: os cards de Destaques (sobre cacau) e de Lojas
  // (papel) deixaram de ser laranja no novo visual (referência aprovada, DA-22).
  const LARANJAS: Array<[string, string[]]> = [
    ['WhatsAppButton', ['contact', 'WhatsAppButton.astro']],
    ['WhatsAppFab', ['layout', 'WhatsAppFab.astro']],
    ['StoreSelector (cards)', ['contact', 'StoreSelector.astro']],
  ];
  it.each(LARANJAS)('destaque laranja: %s usa --cm-degrade-laranja', (_nome, caminho) => {
    const css = semComentarios(ler(comp(...caminho)));
    expect(css, `${caminho.join('/')} deve usar background-image: var(--cm-degrade-laranja)`).toMatch(
      /background-image\s*:\s*var\(\s*--cm-degrade-laranja\s*\)/,
    );
  });

  it('o CSS publicado em dist/ referencia var(--cm-degrade-*) e define o token', () => {
    const dist = join(RAIZ, 'dist');
    expect(existsSync(join(dist, 'index.html')), 'dist/index.html ausente (rode o build)').toBe(true);
    const html = ler(join(dist, 'index.html'));
    const inline = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]);
    const arquivos = listar(join(dist, '_astro')).filter((f) => f.endsWith('.css')).map(ler);
    const css = [...inline, ...arquivos].join('\n');
    expect(css, 'token --cm-degrade-* não chegou ao CSS gerado').toMatch(/--cm-degrade-[\w-]+\s*:/);
    expect(css, 'nenhum componente usa var(--cm-degrade-*) no build').toMatch(USA);
  });
});

// ---------- 6. estados no CSS publicado (dist/) ----------

describe('T044 / DA-15 — estados sem degradê no CSS publicado', () => {
  function cssDoBuild(): string {
    const dist = join(RAIZ, 'dist');
    expect(existsSync(join(dist, 'index.html')), 'dist/index.html ausente (rode o build)').toBe(true);
    const html = ler(join(dist, 'index.html'));
    const inline = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]);
    const arquivos = listar(join(dist, '_astro')).filter((f) => f.endsWith('.css')).map(ler);
    return semComentarios([...inline, ...arquivos].join('\n'));
  }

  /** Corpos das regras (sem aninhamento) cujo seletor casa com `seletor`. */
  function corpos(css: string, seletor: RegExp): string[] {
    return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => seletor.test(m[1])).map((m) => m[2]);
  }
  const SEM_IMAGEM = /background-image\s*:\s*none/;
  const TEM_GRADIENTE = /gradient\(|--cm-degrade-/;

  it('item indisponível do seletor tem background-image: none', () => {
    const r = corpos(cssDoBuild(), /\.seletor__loja--indisponivel/);
    expect(r.length, 'regra .seletor__loja--indisponivel ausente no CSS gerado').toBeGreaterThan(0);
    expect(r.some((c) => SEM_IMAGEM.test(c))).toBe(true);
  });

  // T089 (DA-13, DA-15): nos cards escuros de Lojas (--cm-cafe), o botão WhatsApp usa fundo laranja
  // (--cm-laranja / --cm-degrade-laranja) com texto escuro (--cm-cafe ou --cm-marrom) — nunca texto claro sobre laranja.
  it('T089 / DA-15: botão WhatsApp dentro de .loja não usa texto claro sobre laranja (nem o antigo botão marrom)', () => {
    const r = corpos(cssDoBuild(), /\.loja__contatos[^,{]*\.botao-whatsapp(?![\w-]|:)/);
    for (const c of r) {
      expect(c, 'T089: botão WhatsApp em card escuro de loja deve ser laranja, não marrom').not.toMatch(
        /background-color\s*:\s*var\(--cm-marrom\)/,
      );
      expect(c, 'DA-15: nunca usar branco/linho/papel como cor de texto do botão WhatsApp laranja').not.toMatch(
        /(?:^|[;\s])color\s*:\s*var\(--cm-(?:branco|linho|papel)\)/,
      );
      if (/(?:^|[;\s])color\s*:/.test(c)) {
        expect(c, 'DA-15: texto sobre laranja deve ser --cm-cafe ou --cm-marrom').toMatch(
          /(?:^|[;\s])color\s*:\s*var\(--cm-(?:cafe|marrom)\)/,
        );
      }
    }
  });

  // T081 (DA-22) + T090 (DA-13): a única seção escura é Destaques (cacau sólido, sem degradê); Lojas é clara (linho).
  it('seção escura (.destaques) é cacau sólido, sem degradê; .lojas NÃO é mais cacau; o palco não tem camada escura', () => {
    const css = cssDoBuild();
    for (const r of corpos(css, /^\s*\.lojas\[[^\]]+\]\s*$/)) {
      expect(r, 'T090: .lojas não pode mais ter fundo cacau/café/marrom').not.toMatch(/background-color\s*:\s*var\(--cm-(?:cacau|cafe|marrom)\)/);
    }
    for (const [nome, sel] of [['seção .destaques', /^\s*\.destaques\[[^\]]+\]\s*$/]] as const) {
      const r = corpos(css, sel);
      expect(r.length, `regra ${nome} ausente`).toBeGreaterThan(0);
      expect(r.some((c) => /background-color\s*:\s*var\(--cm-cacau\)/.test(c)), `${nome}: fundo cacau sólido`).toBe(true);
      for (const c of r) expect(c, `${nome}: sem degradê`).not.toMatch(TEM_GRADIENTE);
    }
    expect(corpos(css, /\.fundo__camada--(?:cacau|cafe|marrom)/), 'camada escura no palco').toEqual([]);
  });

  it('o Hero mantém o degradê com o palco ativo: regra html[data-fundo-ativo] .hero com --cm-degrade-hero, mais específica que a que zera as seções', () => {
    const css = cssDoBuild();
    const hero = corpos(css, /html\[data-fundo-ativo\]\s+\.hero/);
    expect(hero.some((c) => /background-image\s*:\s*var\(--cm-degrade-hero\)/.test(c))).toBe(true);
    // A regra que zera as seções precisa existir (senão o teste acima não prova nada) e perder para a do Hero:
    // especificidade (a,b,c) de `html[data-fundo-ativo] main section[data-fundo]` = (0,2,3) < `html[data-fundo-ativo] .hero[data-astro-cid]` = (0,3,1) por b.
    const zera = corpos(css, /html\[data-fundo-ativo\]\s+main\s+section\[data-fundo\]/);
    expect(zera.some((c) => SEM_IMAGEM.test(c))).toBe(true);
  });
});
