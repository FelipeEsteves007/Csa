import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { AA_TEXTO_NORMAL, contraste } from '../styles/contraste-helpers';
import { elementos } from '../components/contact/helpers';

// T083 — Seção "Frete e montagem grátis" (tasks.md T083; DA-11, DA-22, DA-15, DA-9; referência specs/referencia/index.html
// linhas 72–85). Testes sobre dist/ (o build roda antes) e sobre o fonte. Navegador: tests/e2e/frete.spec.ts.
//
// CONTRATO DE HTML (src/components/sections/Frete.astro, em src/pages/index.astro ENTRE o Hero e Destaques):
//   - <section id="frete" data-frete-cena aria-labelledby="frete-titulo">; ordem no <main>: inicio < frete < destaques;
//   - <h2 id="frete-titulo"> com `freteSecao.titulo` ("Frete e montagem grátis"); não é <h1>;
//   - <ol> com 2 <li data-frete-passo="0"|"1">, cada um com <h3> (título) e o texto de `freteSecao.passos[i]`, no HTML
//     estático e visíveis sem JS (nada hidden/inert/aria-hidden/style escondendo);
//   - <img data-frete-estatico alt="{freteSecao.imagemAlt}" src=…>: maquete pronta (van em frente à casa, móvel montado
//     com a luminária acesa), arquivo existente em dist/. Fora da primeira dobra: pode ser lazy;
//   - NENHUM <canvas> no HTML inicial; o script grava data-frete-modo="3d"|"estatico" (sem JS: atributo ausente);
//   - sem condição de entrega (DA-11: "valem sempre"): nada de PENDENTE, preço, "acima de", "consulte", condiç*, região, km, CEP.
// CONTRATO de src/data/site.ts:
//   export const freteSecao: { titulo: string; imagemAlt: string; passos: { titulo: string; texto: string }[]; descontos: string }  // 2 passos
//   T086 (DA-11, DA-23): `descontos` = frase "sempre tem descontos especiais" dentro de #frete (sem condição, preço, cartão/crediário).
// Textos só em site.ts; cores só em tokens.css.

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const html = readFileSync(resolve(ROOT, 'dist/index.html'), 'utf8');
const semScripts = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');

type Passo = { titulo?: string; texto?: string };
type Frete = { titulo?: string; imagemAlt?: string; passos?: Passo[]; descontos?: string };
const { freteSecao } = (await import('../../src/data/site')) as { freteSecao?: Frete };

function dados(): { titulo: string; imagemAlt: string; passos: Required<Passo>[]; descontos: string } {
  expect(freteSecao, 'export `freteSecao` ausente em src/data/site.ts').toBeDefined();
  expect(typeof freteSecao!.titulo, 'freteSecao.titulo ausente').toBe('string');
  expect(typeof freteSecao!.imagemAlt, 'freteSecao.imagemAlt ausente').toBe('string');
  expect(Array.isArray(freteSecao!.passos), 'freteSecao.passos ausente').toBe(true);
  return freteSecao as never;
}

function norm(s: string): string {
  return s.replace(/\s+/g, ' ').trim().normalize('NFC');
}
function texto(trecho: string): string {
  return norm(
    trecho
      .replace(/<[^>]*>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&quot;/g, '"')
      .replace(/&#39;|&#x27;/g, "'")
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&amp;/g, '&'),
  );
}

function secaoFrete(): string {
  const m = semScripts.match(/<section\b[^>]*\bid\s*=\s*["']frete["'][^>]*>[\s\S]*?<\/section>/i);
  expect(m, '<section id="frete"> ausente de dist/index.html').not.toBeNull();
  return m![0];
}

function atributos(trecho: string): Record<string, string | true> {
  const attrs: Record<string, string | true> = {};
  for (const a of trecho.matchAll(/([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
    const v = a[2] ?? a[3] ?? a[4];
    attrs[a[1].toLowerCase()] = v === undefined ? true : v.replace(/&amp;/g, '&');
  }
  return attrs;
}

function passosNoHtml(): { indice: string; tag: string; interno: string }[] {
  return [...secaoFrete().matchAll(/<([a-z][a-z0-9-]*)\b([^>]*\bdata-frete-passo\b[^>]*)>([\s\S]*?)<\/\1>/gi)].map((m) => ({
    indice: (m[2].match(/data-frete-passo\s*=\s*["']?(\d+)/i) ?? [])[1] ?? '',
    tag: m[1].toLowerCase(),
    interno: m[3],
  }));
}

const PROIBIDO_CONDICAO =
  /PENDENTE|R\$|\d+[.,]\d{2}\b|reais|promo|acima de|a partir de|consulte|condi[cç]|regi[aã]o|\bkm\b|\bcep\b|raio|dependendo|sujeit|exceto/i;

describe('T083 — textos (site.ts)', () => {
  it('freteSecao: título "Frete e montagem grátis", 2 passos (Entrega, Montagem) com texto, e imagemAlt', () => {
    const d = dados();
    expect(norm(d.titulo)).toBe('Frete e montagem grátis');
    expect(d.passos).toHaveLength(2);
    expect(norm(d.passos[0].titulo)).toBe('Entrega');
    expect(norm(d.passos[1].titulo)).toBe('Montagem');
    for (const [i, p] of d.passos.entries()) expect(p.texto.trim().length, `passo ${i}: texto curto`).toBeGreaterThan(15);
    expect(d.imagemAlt.trim().length).toBeGreaterThan(10);
  });

  it('sem condição, preço nem PENDENTE (DA-11: frete e montagem valem sempre)', () => {
    expect(JSON.stringify(dados())).not.toMatch(PROIBIDO_CONDICAO);
  });

  it('T086: `descontos` diz "descontos especiais", sem condição, preço, cartão nem crediário (DA-11, DA-23)', () => {
    const d = dados();
    expect(typeof d.descontos, 'campo `freteSecao.descontos` ausente em site.ts').toBe('string');
    expect(norm(d.descontos).toLowerCase()).toContain('descontos especiais');
    expect(d.descontos).not.toMatch(PROIBIDO_CONDICAO);
    expect(d.descontos).not.toMatch(/cart[aã]o|credi[aá]rio|parcel|juros|boleto|\bpix\b/i);
  });

  it('o texto dos passos descreve entrega e montagem', () => {
    const d = dados();
    expect(d.passos[0].texto).toMatch(/entreg|lev/i);
    expect(d.passos[1].texto).toMatch(/mont/i);
  });
});

describe('T083 — HTML estático da seção #frete', () => {
  it('existe exatamente um id="frete": <section data-frete-cena aria-labelledby="frete-titulo"> dentro do <main>', () => {
    expect([...semScripts.matchAll(/\bid\s*=\s*["']frete["']/gi)]).toHaveLength(1);
    const abertura = atributos(secaoFrete().match(/^<section\b([^>]*)>/i)![1]);
    expect(abertura).toHaveProperty('data-frete-cena');
    expect(abertura['aria-labelledby']).toBe('frete-titulo');
    const main = semScripts.match(/<main\b[^>]*>([\s\S]*)<\/main>/i)?.[1] ?? '';
    expect(main).toMatch(/\bid\s*=\s*["']frete["']/i);
  });

  it('ordem no <main>: #frete depois de #inicio e antes de #destaques, sem outra seção entre #frete e #destaques', () => {
    const main = semScripts.match(/<main\b[^>]*>([\s\S]*)<\/main>/i)?.[1] ?? '';
    const ids = [...main.matchAll(/<section\b[^>]*\bid\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1]);
    expect(ids.indexOf('inicio')).toBeGreaterThanOrEqual(0);
    expect(ids.indexOf('frete'), 'frete deve vir depois de inicio').toBeGreaterThan(ids.indexOf('inicio'));
    expect(ids.indexOf('destaques'), 'destaques logo depois de frete').toBe(ids.indexOf('frete') + 1);
  });

  it('<h2 id="frete-titulo"> com o título de site.ts; a página continua com um só <h1> (no hero)', () => {
    const m = secaoFrete().match(/<h2\b([^>]*)>([\s\S]*?)<\/h2>/i);
    expect(m, '<h2> ausente na seção').not.toBeNull();
    expect(atributos(m![1]).id).toBe('frete-titulo');
    expect(texto(m![2])).toBe(norm(dados().titulo));
    expect(secaoFrete()).not.toMatch(/<h1\b/i);
    expect([...semScripts.matchAll(/<h1\b/gi)]).toHaveLength(1);
  });

  it('os 2 passos estão numa <ol>, em ordem, como <li>, com título (<h3>) e texto de site.ts', () => {
    const d = dados();
    expect(secaoFrete()).toMatch(/<ol\b[\s\S]*<\/ol>/i);
    const achados = passosNoHtml();
    expect(achados.map((p) => p.indice)).toEqual(['0', '1']);
    for (const [i, p] of achados.entries()) {
      expect(p.tag, 'passo deve ser <li>').toBe('li');
      expect(p.interno, `passo ${i}: sem <h3> com o título`).toMatch(/<h3\b/i);
      const t = texto(p.interno);
      expect(t).toContain(norm(d.passos[i].titulo));
      expect(t).toContain(norm(d.passos[i].texto));
    }
  });

  it('T086 (CA08): a frase de descontos especiais está dentro de #frete, perto do título, visível e fora do <h2>', () => {
    const d = dados();
    const sec = secaoFrete();
    const t = texto(sec);
    expect(t, 'frase de `freteSecao.descontos` ausente em #frete').toContain(norm(d.descontos));
    expect(t.toLowerCase()).toContain('descontos especiais');
    expect(t).toContain('Frete e montagem grátis');
    const h2 = texto(sec.match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/i)![1]);
    expect(h2, 'o título continua só "Frete e montagem grátis"').toBe(norm(d.titulo));
    // a frase vem antes da lista de passos (junto do título), em elemento próprio com texto exato
    const iFrase = sec.indexOf(d.descontos.slice(0, 20));
    expect(iFrase, 'frase não encontrada no HTML da seção').toBeGreaterThan(-1);
    expect(iFrase, 'a frase deve vir depois do título').toBeGreaterThan(sec.search(/<h2\b/i));
    expect(iFrase, 'a frase deve vir antes dos passos (<ol>)').toBeLessThan(sec.search(/<ol\b/i));
  });

  it('T086 (CA08/DA-11): a página inteira não tem seção/âncora #pagamento, nem "crediário" nem cartão como pagamento', () => {
    expect(semScripts).not.toMatch(/\bid\s*=\s*["']pagamento["']/i);
    expect(semScripts).not.toMatch(/href\s*=\s*["']#pagamento["']/i);
    expect(semScripts).not.toMatch(/data-grupo\s*=\s*["']pagamento["']/i);
    const t = texto(semScripts).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    expect(t, '"crediario" não pode aparecer na página').not.toContain('crediario');
    expect(t, '"cartao" não pode aparecer na página').not.toMatch(/\bcart(ao|oes)\b/);
    expect(t).not.toMatch(/forma(s)? de pagamento|pagamento e entrega/);
    expect(html).not.toMatch(/R\$\s?\d/);
  });

  it('nada escondido no HTML inicial (visível sem JS)', () => {
    for (const el of elementos(secaoFrete())) {
      expect(el.attrs, `${el.tag}`).not.toHaveProperty('hidden');
      expect(el.attrs).not.toHaveProperty('inert');
    }
    for (const m of secaoFrete().matchAll(/<([a-z][a-z0-9-]*)\b([^>]*\bdata-frete-[a-z]+\b[^>]*)>/gi)) {
      const a = atributos(m[2]);
      expect(a['aria-hidden'], `${m[1]} data-frete-* com aria-hidden`).not.toBe('true');
      expect(String(a.style ?? '')).not.toMatch(/display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0(?:\.0*)?\s*(?:;|$)/i);
    }
  });

  it('imagem estática: <img data-frete-estatico> com alt de site.ts e arquivo existente em dist/', () => {
    const imgs = [...secaoFrete().matchAll(/<img\b([^>]*)>/gi)].map((m) => atributos(m[1])).filter((a) => 'data-frete-estatico' in a);
    expect(imgs, 'esperada 1 <img data-frete-estatico>').toHaveLength(1);
    const [img] = imgs;
    expect(norm(String(img.alt ?? ''))).toBe(norm(dados().imagemAlt));
    expect(img['aria-hidden']).not.toBe('true');
    expect(img).not.toHaveProperty('hidden');
    const urls = [String(img.src ?? '')];
    if (typeof img.srcset === 'string') urls.push(...img.srcset.split(',').map((x) => x.trim().split(/\s+/)[0]));
    expect(urls[0], 'imagem sem src').not.toBe('');
    for (const u of urls.map((x) => x.split('?')[0]).filter(Boolean)) {
      if (/^https?:/i.test(u) || u.startsWith('data:')) continue;
      expect(existsSync(resolve(ROOT, 'dist', u.replace(/^\//, ''))), `arquivo ${u} não existe em dist/`).toBe(true);
    }
  });

  it('nenhum <canvas> no HTML inicial e nenhum data-frete-modo de fábrica', () => {
    expect(html).not.toMatch(/<canvas\b/i);
    expect(secaoFrete()).not.toMatch(/data-frete-modo/i);
  });

  it('sem PENDENTE, preço nem condição no texto visível; sem <form> nem wa.me', () => {
    expect(texto(secaoFrete())).not.toMatch(PROIBIDO_CONDICAO);
    expect(secaoFrete()).not.toMatch(/<form\b|wa\.me/i);
  });
});

describe('T083 — Three.js compartilhado e fora do JS inicial', () => {
  const MARCA_THREE = /WebGLRenderer/;
  const pasta = resolve(ROOT, 'dist/_astro');
  const chunks = (): string[] => (existsSync(pasta) ? readdirSync(pasta).filter((n) => n.endsWith('.js')) : []);
  const ler = (n: string): string => readFileSync(resolve(pasta, n), 'utf8');
  // O arquivo da biblioteca é o grande que contém o renderizador (a cena só USA o WebGLRenderer, é pequena).
  const ehBiblioteca = (n: string): boolean => MARCA_THREE.test(ler(n)) && readFileSync(resolve(pasta, n)).length > 300_000;

  it('o Three existe em UM só arquivo de dist/_astro (um carregamento para abertura e frete)', () => {
    const comThree = chunks().filter(ehBiblioteca);
    expect(comThree, `esperado exatamente 1 chunk com o Three, achou: ${comThree.join(', ') || 'nenhum'}`).toHaveLength(1);
  });

  it('o JS do HTML inicial não contém o Three', () => {
    const refs = [...html.matchAll(/(?:src|href)\s*=\s*["']([^"']+\.js)["']/gi)].map((m) => m[1]);
    for (const r of refs) {
      const f = resolve(ROOT, 'dist', r.replace(/^\//, '').split('?')[0]);
      if (existsSync(f)) expect(MARCA_THREE.test(readFileSync(f, 'utf8')), `${r} contém o Three`).toBe(false);
    }
    const inline = [...html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]).join('\n');
    expect(inline).not.toMatch(MARCA_THREE);
  });

  it('a cena do frete existe no build: ao menos 2 chunks de cena (abertura e frete) importam o MESMO chunk do Three', () => {
    const arquivos = chunks();
    const three = arquivos.find(ehBiblioteca);
    expect(three, 'chunk do Three ausente').toBeDefined();
    const usuarios = arquivos.filter((n) => n !== three && !/^Base\./.test(n) && ler(n).includes(three!.split('.')[0] + '.'));
    expect(usuarios.length, 'abertura e frete devem importar o MESMO chunk do Three').toBeGreaterThanOrEqual(2);
  });
});

describe('T083 — Frete.astro: textos em site.ts e cores em tokens.css (DA-15)', () => {
  const ARQUIVO = resolve(ROOT, 'src/components/sections/Frete.astro');
  const fonte = (): string => {
    expect(existsSync(ARQUIVO), 'src/components/sections/Frete.astro ausente').toBe(true);
    return readFileSync(ARQUIVO, 'utf8');
  };
  const css = (): string => [...fonte().matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join('\n');
  const tokens = readFileSync(resolve(ROOT, 'src/styles/tokens.css'), 'utf8');
  const valorToken = (nome: string): string => {
    const m = tokens.match(new RegExp(`--${nome}\\s*:\\s*(#[0-9a-fA-F]{6})`));
    expect(m, `token --${nome} não encontrado em tokens.css`).not.toBeNull();
    return m![1];
  };

  it('importa freteSecao de site.ts e não escreve os textos à mão', () => {
    const f = fonte().normalize('NFC');
    expect(f).toMatch(/import\s*\{[^}]*\bfreteSecao\b[^}]*\}\s*from\s+['"][./]*data\/site(\.ts)?['"]/);
    const d = dados();
    expect(f).not.toContain(norm(d.titulo));
    for (const p of d.passos) {
      expect(f).not.toContain(norm(p.titulo));
      expect(f).not.toContain(norm(p.texto));
    }
  });

  it('sem cor literal nem <form>', () => {
    expect(fonte()).not.toMatch(/<form\b/i);
    const c = css();
    expect(c).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(c).not.toMatch(/\b(rgba?|hsla?)\s*\(/i);
    expect(c).not.toMatch(/:\s*[^;]*\b(white|black)\b/i);
  });

  it('T086: o elemento da frase de descontos usa `freteSecao.descontos` (não escrito à mão) e tem cor café/cacau/marrom (DA-15)', () => {
    const f = fonte().normalize('NFC');
    expect(f, 'a frase deve vir de freteSecao.descontos').toMatch(/freteSecao\.descontos|descontos\b[^}]*\}\s*=\s*freteSecao|\{\s*[^}]*\bdescontos\b[^}]*\}\s*=\s*freteSecao/);
    expect(f).not.toContain(norm(dados().descontos));
    const abertura = secaoFrete().match(/<([a-z][a-z0-9]*)\b([^>]*)>[^<]*descontos especiais/i);
    expect(abertura, 'elemento que contém "descontos especiais" não encontrado').not.toBeNull();
    const classe = atributos(abertura![2]).class;
    expect(typeof classe, 'o elemento da frase precisa de class (ex.: frete__descontos) para receber a cor').toBe('string');
    const c = String(classe).split(/\s+/).find((k) => /descont/.test(k));
    expect(c, 'class com "descont" ausente').toBeDefined();
    const bloco = css().match(new RegExp(`\.${c}\b[^{]*\{([^}]*)\}`));
    const cor = (bloco?.[1] ?? '').match(/(?:^|[;{\s])color\s*:\s*([^;}]+)/)?.[1] ?? '';
    // sem regra própria, herda a cor da seção (que já é café/cacau/marrom, testado abaixo)
    if (cor) expect(cor, `cor da frase: ${cor}`).toMatch(/--cm-(cafe|cacau|marrom)/);
    expect(cor).not.toMatch(/cm-(branco|linho|papel|creme|pessego)|white/i);
  });

  it('texto sobre o laranja é marrom/café/cacau, nunca branco/linho/papel/creme (DA-15)', () => {
    const cores = [...css().matchAll(/(?:^|[;{\s])color\s*:\s*([^;}]+)/g)].map((m) => m[1]);
    expect(cores.length, 'a seção deve declarar a cor do texto (color)').toBeGreaterThan(0);
    for (const v of cores) expect(v, `cor de texto inadequada: ${v}`).not.toMatch(/cm-(branco|linho|papel|creme|pessego)|white/i);
    expect(cores.join(' '), 'cor de texto deve vir de --cm-cafe, --cm-cacau ou --cm-marrom').toMatch(/--cm-(cafe|cacau|marrom)/);
  });

  it('contraste AA no pior ponto: cor do texto contra TODOS os laranjas usados no CSS da seção', () => {
    const c = css();
    const txt = [...c.matchAll(/(?:^|[;{\s])color\s*:\s*var\(--(cm-(?:cafe|cacau|marrom))\)/g)].map((m) => m[1]);
    expect(txt.length, 'nenhum color: var(--cm-cafe|cacau|marrom)').toBeGreaterThan(0);
    const fundos = [...new Set([...c.matchAll(/var\(--(cm-laranja(?:-claro|-queimado)?)\)/g)].map((m) => m[1]))];
    expect(fundos.length, 'a seção usa fundo laranja (var(--cm-laranja…))').toBeGreaterThan(0);
    for (const t of txt) {
      for (const f of fundos) {
        // Nota: --cm-cafe sobre --cm-laranja-queimado dá 4,23:1 (< 4,5). Use --cm-laranja (5,97:1) ou --cm-laranja-claro.
        expect(contraste(valorToken(t), valorToken(f)), `${t} sobre ${f}`).toBeGreaterThanOrEqual(AA_TEXTO_NORMAL);
      }
    }
  });
});

// T083 volta 1 — CSS publicado (dist/_astro/*.css): contraste efetivo com opacidade e ocultação acessível.
describe('T083 — CSS do build: passos legíveis e acessíveis', () => {
  const pastaCss = resolve(ROOT, 'dist/_astro');
  const cssBuild = (): string =>
    existsSync(pastaCss)
      ? readdirSync(pastaCss)
          .filter((n) => n.endsWith('.css'))
          .map((n) => readFileSync(resolve(pastaCss, n), 'utf8'))
          .join('\n')
      : '';
  const semComentarios = (s: string): string => s.replace(/\/\*[\s\S]*?\*\//g, '');

  /** Regras simples (seletor{corpo}) do CSS publicado, inclusive dentro de @media (achata o aninhamento). */
  function regras(css: string): { seletor: string; corpo: string }[] {
    return [...semComentarios(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((m) => ({ seletor: m[1].trim(), corpo: m[2] }));
  }
  const dosPassos = (sel: string): boolean => /frete__passo|data-frete-passo/.test(sel);
  const dosTextos = (sel: string): boolean => /frete__passo-texto|data-frete-passo/.test(sel);

  const tokens = readFileSync(resolve(ROOT, 'src/styles/tokens.css'), 'utf8');
  const hexDe = (nome: string): string => {
    const m = tokens.match(new RegExp(`--${nome}\s*:\s*(#[0-9a-fA-F]{6})`));
    expect(m, `token --${nome} ausente`).not.toBeNull();
    return m![1];
  };
  const mistura = (frente: string, fundo: string, a: number): string => {
    const f = [1, 3, 5].map((i) => parseInt(frente.slice(i, i + 2), 16));
    const b = [1, 3, 5].map((i) => parseInt(fundo.slice(i, i + 2), 16));
    return '#' + f.map((c, i) => Math.round(c * a + b[i] * (1 - a)).toString(16).padStart(2, '0')).join('');
  };

  it('qualquer opacity em .frete__passo (ou nos textos dele) mantém o texto >= 4,5:1 contra todos os laranjas da seção', () => {
    const src = readFileSync(resolve(ROOT, 'src/components/sections/Frete.astro'), 'utf8');
    const srcCss = [...src.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join('\n');
    const textos = [...new Set([...srcCss.matchAll(/(?:^|[;{\s])color\s*:\s*var\(--(cm-(?:cafe|cacau|marrom))\)/g)].map((m) => m[1]))];
    const fundos = [...new Set([...srcCss.matchAll(/var\(--(cm-laranja(?:-claro|-queimado)?)\)/g)].map((m) => m[1]))];
    expect(textos.length, 'Frete.astro sem color: var(--cm-cafe|cacau|marrom)').toBeGreaterThan(0);
    expect(fundos.length, 'Frete.astro sem fundo laranja').toBeGreaterThan(0);

    const opacidades = regras(cssBuild())
      .filter((r) => dosPassos(r.seletor))
      .flatMap((r) => [...r.corpo.matchAll(/(?:^|;)\s*opacity\s*:\s*([0-9.]+)/g)].map((m) => ({ sel: r.seletor, valor: Number(m[1]) })));
    if (opacidades.length === 0) return; // sem opacidade declarada: passa
    const produto = opacidades.reduce((p, o) => p * o.valor, 1);
    const casos = [...opacidades.map((o) => ({ rotulo: `${o.sel} opacity ${o.valor}`, a: o.valor })), { rotulo: 'produto das opacidades', a: produto }];
    for (const c of casos) {
      for (const t of textos) {
        for (const f of fundos) {
          const efetiva = mistura(hexDe(t), hexDe(f), c.a);
          expect(contraste(efetiva, hexDe(f)), `${c.rotulo}: ${t} sobre ${f} (cor efetiva ${efetiva})`).toBeGreaterThanOrEqual(AA_TEXTO_NORMAL);
        }
      }
    }
  });

  it('nenhuma regra usa display:none ou visibility:hidden em .frete__passo-texto / [data-frete-passo] (celular lê tudo)', () => {
    const css = cssBuild();
    expect(css, 'CSS do build sem as regras do frete').toMatch(/frete__passo/);
    const ruins = regras(css)
      .filter((r) => dosTextos(r.seletor) && /(?:^|;)\s*(display\s*:\s*none|visibility\s*:\s*hidden)/.test(r.corpo))
      .map((r) => r.seletor);
    expect(ruins, 'ocultação que esconde o texto do leitor de tela: use ocultação só visual (clip/sr-only)').toEqual([]);
  });
});
