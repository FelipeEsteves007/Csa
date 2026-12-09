import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { hero, rotulos } from '../../src/data/site';
import { elementos } from '../components/contact/helpers';

// T082 — Cena 3D do quarto na abertura (tasks.md T082; DA-22, DA-9, DA-15). Testes sobre dist/ (o build roda antes)
// e sobre o fonte dos componentes. O comportamento no navegador está em tests/e2e/quarto-3d.spec.ts.
//
// CONTRATO DE HTML (a cena vive DENTRO do hero existente: Hero.astro, ou QuartoCena.astro importado por ele):
//   - <section id="inicio" data-hero data-quarto-cena> continua com o único <h1 id="hero-titulo"> e o botão WhatsApp;
//   - 6 elementos [data-quarto-etapa="0".."5"] dentro de #inicio, no HTML estático (não só injetados por JS), cada um
//     com título e texto de `quartoCena.etapas[i]` em src/data/site.ts (quarto vazio, cama, colchão, criado-mudo e
//     luminária, guarda-roupa, tapete e quadro). Nenhum deles é <h1>;
//   - <img data-quarto-estatico alt="{quartoCena.imagemAlt}" src=…> dentro de #inicio: o quarto pronto, usado em modo
//     estático e sem JS; sem loading="lazy" (primeira dobra) e sem hidden/inert/aria-hidden="true" no HTML inicial;
//   - NENHUM <canvas> no HTML inicial: o canvas WebGL é criado pelo script só no modo 3d;
//   - nada de style="" inline escondendo etapas/imagem; textos sem preço nem PENDENTE;
//   - o Three.js nunca está no JS inicial: nenhum script do HTML (nem os módulos que ele importa estaticamente)
//     contém o Three; ele existe só em chunk carregado por import() dinâmico.
//   - textos só em site.ts; cores só em tokens.css (sem hex/rgb()/white/black nos <style> do componente).

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const html = readFileSync(resolve(ROOT, 'dist/index.html'), 'utf8');
const semScripts = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');

type EtapaCena = { palavra?: string; titulo?: string; texto?: string; cta?: string };
type QuartoCena = { imagemAlt?: string; etapas?: EtapaCena[] };
// Import dinâmico: enquanto `quartoCena` não existir em site.ts, os testes falham com mensagem clara.
const { quartoCena } = (await import('../../src/data/site')) as { quartoCena?: QuartoCena };

function cena(): { imagemAlt: string; etapas: Required<Pick<EtapaCena, 'titulo' | 'texto'>>[] } {
  expect(quartoCena, 'export `quartoCena` ausente em src/data/site.ts').toBeDefined();
  expect(typeof quartoCena!.imagemAlt, 'quartoCena.imagemAlt ausente').toBe('string');
  expect(Array.isArray(quartoCena!.etapas), 'quartoCena.etapas ausente').toBe(true);
  return quartoCena as never;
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

function secaoHero(): string {
  const m = semScripts.match(/<section\b[^>]*\bid\s*=\s*["']inicio["'][^>]*>[\s\S]*?<\/section>/i);
  expect(m, '<section id="inicio"> ausente de dist/index.html').not.toBeNull();
  return m![0];
}

/** Elementos [data-quarto-etapa] da seção, com o HTML interno (assume que não há mesma tag aninhada). */
function etapasNoHtml(): { indice: string; tag: string; interno: string }[] {
  return [...secaoHero().matchAll(/<([a-z][a-z0-9-]*)\b([^>]*\bdata-quarto-etapa\b[^>]*)>([\s\S]*?)<\/\1>/gi)].map((m) => ({
    indice: (m[2].match(/data-quarto-etapa\s*=\s*["']?(\d+)/i) ?? [])[1] ?? '',
    tag: m[1].toLowerCase(),
    interno: m[3],
  }));
}

/** Atributos de cada <img data-quarto-estatico> da seção de abertura. */
function imgsEstaticas(): Record<string, string | true>[] {
  return [...secaoHero().matchAll(/<img\b([^>]*)>/gi)]
    .map((m) => {
      const attrs: Record<string, string | true> = {};
      for (const a of m[1].matchAll(/([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
        const v = a[2] ?? a[3] ?? a[4];
        attrs[a[1].toLowerCase()] = v === undefined ? true : v.replace(/&amp;/g, '&');
      }
      return attrs;
    })
    .filter((a) => 'data-quarto-estatico' in a);
}

describe('T082 — textos por etapa (site.ts)', () => {
  it('quartoCena tem 6 etapas, cada uma com título e texto não vazios, e imagemAlt', () => {
    const c = cena();
    expect(c.etapas).toHaveLength(6);
    for (const [i, e] of c.etapas.entries()) {
      expect(e.titulo.trim().length, `etapa ${i}: título vazio`).toBeGreaterThan(0);
      expect(e.texto.trim().length, `etapa ${i}: texto vazio`).toBeGreaterThan(10);
    }
    expect(c.imagemAlt.trim().length).toBeGreaterThan(10);
  });

  it('nenhum texto da cena tem preço, promoção nem PENDENTE', () => {
    expect(JSON.stringify(cena())).not.toMatch(/R\$|\d+[.,]\d{2}\b|reais|desconto|promo|PENDENTE/i);
  });

  it('o texto das etapas não repete o <h1> do hero', () => {
    const c = cena();
    for (const e of c.etapas) expect(norm(e.titulo)).not.toBe(norm(hero.titulo));
  });
});

describe('T082 — HTML estático: abertura com H1, etapas e imagem', () => {
  it('a seção de abertura continua sendo <section id="inicio" data-hero> com o <h1> do hero e marca data-quarto-cena', () => {
    const s = secaoHero();
    expect(s).toMatch(/\bdata-hero\b/);
    expect(s, '<section id="inicio"> sem data-quarto-cena').toMatch(/<section\b[^>]*\bdata-quarto-cena\b/i);
    const h1s = [...s.matchAll(/<h1\b[^>]*>[\s\S]*?<\/h1>/gi)].map((m) => texto(m[0]));
    expect(h1s).toHaveLength(1);
    expect(h1s[0]).toContain(norm(hero.titulo));
    expect(h1s[0]).toContain(norm(hero.destaque));
  });

  it('as 6 etapas [data-quarto-etapa="0".."5"] estão no HTML, em ordem, com o título e o texto de site.ts', () => {
    const c = cena();
    const achadas = etapasNoHtml();
    expect(achadas.map((e) => e.indice), 'esperado [data-quarto-etapa] 0..5 em ordem').toEqual(['0', '1', '2', '3', '4', '5']);
    for (const [i, e] of achadas.entries()) {
      const t = texto(e.interno);
      expect(t, `etapa ${i}: título de site.ts ausente do HTML`).toContain(norm(c.etapas[i].titulo));
      expect(t, `etapa ${i}: texto de site.ts ausente do HTML`).toContain(norm(c.etapas[i].texto));
      expect(e.tag, 'etapa não pode ser <h1>').not.toBe('h1');
      expect(e.interno, 'etapa não pode conter <h1>').not.toMatch(/<h1\b/i);
    }
  });

  it('as etapas não saem escondidas no HTML inicial (visíveis sem JS)', () => {
    for (const el of elementos(secaoHero()).filter((e) => 'data-quarto-etapa' in e.attrs)) {
      expect(el.attrs).not.toHaveProperty('hidden');
      expect(el.attrs).not.toHaveProperty('inert');
      expect(el.attrs['aria-hidden']).not.toBe('true');
      expect(String(el.attrs.style ?? '')).not.toMatch(/display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0(?:\.0*)?\s*(?:;|$)/i);
    }
  });

  it('existe <img data-quarto-estatico> do quarto pronto, com alt de site.ts, src, e sem lazy', () => {
    const c = cena();
    const imgs = imgsEstaticas();
    expect(imgs, 'esperada 1 <img data-quarto-estatico> dentro de #inicio').toHaveLength(1);
    const [img] = imgs;
    expect(norm(String(img.alt ?? ''))).toBe(norm(c.imagemAlt));
    expect(String(img.src ?? ''), 'imagem estática sem src').not.toBe('');
    expect(img.loading, 'imagem do quarto está na primeira dobra: não pode ser lazy').not.toBe('lazy');
    expect(img).not.toHaveProperty('hidden');
    expect(img['aria-hidden']).not.toBe('true');
  });

  it('a imagem estática (src e cada item do srcset) aponta para arquivo que existe no build', () => {
    const [img] = imgsEstaticas();
    expect(img, '<img data-quarto-estatico> ausente').toBeDefined();
    const urls = [String(img.src ?? '')];
    if (typeof img.srcset === 'string') urls.push(...img.srcset.split(',').map((x) => x.trim().split(/\s+/)[0]));
    for (const u of urls.map((x) => x.split('?')[0]).filter(Boolean)) {
      if (/^https?:/i.test(u) || u.startsWith('data:')) continue;
      expect(existsSync(resolve(ROOT, 'dist', u.replace(/^\//, ''))), `arquivo ${u} não existe em dist/`).toBe(true);
    }
  });

  it('nenhum <canvas> no HTML inicial (o canvas WebGL nasce no script, só no modo 3d)', () => {
    expect(html).not.toMatch(/<canvas\b/i);
  });

  it('o botão do WhatsApp do hero continua presente (data-abre-seletor) e o "Fale com a loja" do header também', () => {
    const botoes = elementos(secaoHero()).filter((e) => 'data-abre-seletor' in e.attrs);
    expect(botoes).toHaveLength(1);
    expect(texto(secaoHero())).toContain(rotulos.whatsapp);
    expect(semScripts).toMatch(/Fale com a loja/);
  });

  it('nenhum texto da cena é PENDENTE ou preço no HTML', () => {
    const t = etapasNoHtml().map((e) => texto(e.interno)).join(' ');
    expect(t).not.toMatch(/PENDENTE|R\$\s?\d/);
  });
});

describe('T082 — Three.js fora do JS inicial', () => {
  const arquivoDe = (ref: string): string => resolve(ROOT, 'dist', ref.replace(/^\//, '').split('?')[0]);

  /** Marcas que só existem no código do Three (qualquer chunk com isto "contém o Three"). */
  const MARCA_THREE = /WebGLRenderer/;

  /** Entradas: <script src>, e scripts inline type=module; segue só imports ESTÁTICOS (import dinâmico fica de fora). */
  function jsInicial(): { arquivo: string; codigo: string }[] {
    const vistos = new Map<string, string>();
    const fila: string[] = [];
    for (const m of html.matchAll(/<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["'][^>]*>/gi)) fila.push(m[1]);
    for (const m of html.matchAll(/<link\b[^>]*rel\s*=\s*["']modulepreload["'][^>]*href\s*=\s*["']([^"']+)["']/gi)) fila.push(m[1]);
    const inline = [...html.matchAll(/<script\b(?![^>]*\bsrc=)[^>]*>([\s\S]*?)<\/script>/gi)].map((m) => m[1]);
    const estaticos = (cod: string, base: string): string[] =>
      [...cod.matchAll(/(?:^|[;{}\s])(?:import|export)\s*(?:[^'"()`]*?\bfrom\s*)?["']([^"']+\.js)["']/g)].map((m) =>
        m[1].startsWith('.') ? resolve(dirname(base), m[1]) : arquivoDe(m[1]),
      );
    for (const cod of inline) for (const f of estaticos(cod, resolve(ROOT, 'dist/index.html'))) fila.push(f);
    const resultado: { arquivo: string; codigo: string }[] = inline.map((c) => ({ arquivo: 'inline', codigo: c }));
    while (fila.length) {
      const ref = fila.pop()!;
      const arquivo = /^[A-Za-z]:|^\//.test(ref) && existsSync(ref) ? ref : arquivoDe(ref);
      if (vistos.has(arquivo) || !existsSync(arquivo) || !/\.js$/.test(arquivo)) continue;
      const codigo = readFileSync(arquivo, 'utf8');
      vistos.set(arquivo, codigo);
      resultado.push({ arquivo, codigo });
      for (const f of estaticos(codigo, arquivo)) fila.push(f);
    }
    return resultado;
  }

  it('nenhum script do HTML inicial (nem módulos importados estaticamente por eles) contém o Three', () => {
    const comThree = jsInicial()
      .filter((j) => MARCA_THREE.test(j.codigo))
      .map((j) => j.arquivo);
    expect(comThree, 'o Three está no JS inicial (deve vir só por import() dinâmico)').toEqual([]);
  });

  it('nenhum <link rel="modulepreload"|"preload"> aponta para chunk do Three', () => {
    const refs = [...html.matchAll(/<link\b[^>]*rel\s*=\s*["'](?:modulepreload|preload)["'][^>]*href\s*=\s*["']([^"']+)["']/gi)].map(
      (m) => m[1],
    );
    for (const r of refs) {
      const f = arquivoDe(r);
      if (!existsSync(f) || !/\.js$/.test(f)) continue;
      expect(MARCA_THREE.test(readFileSync(f, 'utf8')), `${r} é o Three pré-carregado`).toBe(false);
    }
  });

  it('o Three existe no build, em chunk separado (carregado por import dinâmico)', () => {
    const pasta = resolve(ROOT, 'dist/_astro');
    expect(existsSync(pasta), 'dist/_astro ausente').toBe(true);
    const chunks = readdirSync(pasta).filter((n: string) => n.endsWith('.js'));
    const comThree = chunks.filter((n: string) => MARCA_THREE.test(readFileSync(resolve(pasta, n), 'utf8')));
    expect(comThree.length, 'nenhum chunk com o Three em dist/_astro: a cena 3D não foi construída').toBeGreaterThan(0);
  });
});

describe('T082 — componente: textos em site.ts e cores em tokens.css', () => {
  const candidatos = ['src/components/sections/Hero.astro', 'src/components/sections/QuartoCena.astro']
    .map((p) => resolve(ROOT, p))
    .filter((p) => existsSync(p));

  it('Hero.astro existe e usa quartoCena de site.ts (direto ou via QuartoCena.astro)', () => {
    expect(candidatos.length, 'Hero.astro ausente').toBeGreaterThan(0);
    const todo = candidatos.map((p) => readFileSync(p, 'utf8')).join('\n');
    expect(todo, 'nenhum componente importa `quartoCena`').toMatch(/import\s*\{[^}]*\bquartoCena\b[^}]*\}\s*from/);
  });

  it('nenhum título/texto de etapa escrito à mão nos componentes', () => {
    const todo = candidatos.map((p) => readFileSync(p, 'utf8')).join('\n').normalize('NFC');
    for (const [i, e] of cena().etapas.entries()) {
      expect(todo, `etapa ${i}: título hard-coded`).not.toContain(norm(e.titulo));
      expect(todo, `etapa ${i}: texto hard-coded`).not.toContain(norm(e.texto));
    }
  });

  it('sem cor literal nos <style> (só tokens --cm-*) e sem <form>', () => {
    for (const p of candidatos) {
      const f = readFileSync(p, 'utf8');
      expect(f, `${p}: <form>`).not.toMatch(/<form\b/i);
      const css = [...f.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join('\n');
      expect(css, `${p}: hex literal`).not.toMatch(/#[0-9a-f]{3,8}\b/i);
      expect(css, `${p}: rgb()/hsl() literal`).not.toMatch(/\b(rgba?|hsla?)\s*\(/i);
      expect(css, `${p}: white/black por nome`).not.toMatch(/:\s*[^;]*\b(white|black)\b/i);
    }
  });

  it('T088: .hero__palavra-caixa alinha a palavra no topo (align-items: flex-start, não center)', () => {
    const heroPath = resolve(ROOT, 'src/components/sections/Hero.astro');
    const fonte = readFileSync(heroPath, 'utf8');
    const css = [...fonte.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)]
      .map((m) => m[1])
      .join('\n')
      .replace(/\/\*[\s\S]*?\*\//g, '');
    const regras = [...css.matchAll(/([^{}]*\.hero__palavra-caixa[^{}]*)\{([^}]*)\}/g)].map((m) => m[2]);
    expect(regras.length, 'regra CSS de .hero__palavra-caixa ausente em Hero.astro').toBeGreaterThan(0);
    const todo = regras.join('\n');
    expect(todo, '.hero__palavra-caixa deve alinhar no topo (align-items: flex-start)').toMatch(
      /align-items\s*:\s*flex-start\b/i,
    );
    expect(todo, '.hero__palavra-caixa não pode alinhar no centro (align-items: center)').not.toMatch(
      /align-items\s*:\s*center\b/i,
    );
  });
});
