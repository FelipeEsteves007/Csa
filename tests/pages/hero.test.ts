import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { rotulos, seo } from '../../src/data/site';
import { elementos, nomeAcessivel } from '../components/contact/helpers';

// T031 — Hero (tasks.md T031; SPEC CA01; specs/design.md §1.2, §2.2 item 01 e §5.1; DA-15).
// "Pronto quando": logo, chamada, botão WhatsApp, botão "Ver lojas", indicador "role para continuar".
// Teste sobre o HTML publicado (dist/index.html — o build roda antes dos testes) + leitura do fonte
// do componente para as regras "texto só em site.ts" e "cor só em tokens".
//
// Contrato (src/components/sections/Hero.astro, PRIMEIRO filho do <main> em src/pages/index.astro):
//   - <section id="inicio" data-hero aria-labelledby="hero-titulo"> (o logo do header linka #inicio — T030);
//   - o ÚNICO <h1> da página fica no hero: <h1 id="hero-titulo">{hero.titulo} <em|span|strong>{hero.destaque}</…></h1>;
//   - {hero.subtitulo} em texto dentro do hero;
//   - logo: <img> com alt contendo seo.nomeSite, sem loading="lazy" (primeira dobra);
//   - <WhatsAppButton /> SEM lojaId → <button type="button" data-abre-seletor> (abre o seletor T021),
//     sem data-produto e sem wa.me (todas as lojas têm WhatsApp PENDENTE — DA-5);
//   - <a href="#lojas">{hero.verLojas}</a> (âncora da seção Lojas, T038);
//   - indicador: elemento com o atributo `data-hero-rolar` contendo {hero.rolarParaContinuar}; não é
//     <a>/<button>, não tem tabindex e não contém nada focável (não pode virar parada inútil do Tab);
//     ícone/seta decorativa pode ter aria-hidden="true";
//   - todo texto vem de `hero` (e `rotulos`/`seo`) de src/data/site.ts — nada hard-coded no componente;
//   - visível sem JS (nada de hidden/opacity:0 inline: a animação da T041 é aprimoramento).
// Comportamento no navegador (abre o seletor, primeira dobra, cores/contraste, sem JS): tests/e2e/hero.spec.ts.

const html = readFileSync(fileURLToPath(new URL('../../dist/index.html', import.meta.url)), 'utf8');
const semScripts = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');

const ARQUIVO_HERO = fileURLToPath(new URL('../../src/components/sections/Hero.astro', import.meta.url));

type TextosHero = {
  titulo?: string;
  destaque?: string;
  subtitulo?: string;
  verLojas?: string;
  rolarParaContinuar?: string;
};
// Import dinâmico tipado: enquanto `hero` não existir em site.ts, os testes falham com mensagem clara.
const { hero } = (await import('../../src/data/site')) as { hero?: TextosHero };

function textosHero(): Required<TextosHero> {
  expect(hero, 'export `hero` ausente em src/data/site.ts').toBeDefined();
  return hero as Required<TextosHero>;
}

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

/** Texto visível de um trecho HTML: sem tags, entidades básicas decodificadas, espaços normalizados, NFC. */
function texto(trecho: string): string {
  return trecho
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim()
    .normalize('NFC');
}

function norm(s: string): string {
  return s.replace(/\s+/g, ' ').trim().normalize('NFC');
}

/** Trecho bruto da <section id="inicio"> (sem <section> aninhada). */
function secaoHero(): string {
  const m = semScripts.match(/<section\b([^>]*\bid\s*=\s*["']inicio["'][^>]*)>[\s\S]*?<\/section>/i);
  expect(m, '<section id="inicio"> ausente de dist/index.html').not.toBeNull();
  return m![0];
}

function aberturaHero(): Record<string, string | true> {
  return aberturas(secaoHero(), 'section')[0];
}

function conteudoMain(): string {
  const m = semScripts.match(/<main\b[^>]*>([\s\S]*)<\/main>/i);
  expect(m, '<main> ausente').not.toBeNull();
  return m![1];
}

function h1s(fonte: string): string[] {
  return [...fonte.matchAll(/<h1\b[^>]*>[\s\S]*?<\/h1>/gi)].map((m) => m[0]);
}

/** Trecho do indicador "role para continuar" (elemento com data-hero-rolar até o fechamento da mesma tag). */
function indicador(): string {
  const m = secaoHero().match(/<([a-z0-9-]+)\b([^>]*\bdata-hero-rolar\b[^>]*)>([\s\S]*?)<\/\1>/i);
  expect(m, 'indicador [data-hero-rolar] ausente dentro do hero').not.toBeNull();
  return m![0];
}

function inlineEscondido(attrs: Record<string, string | true>): boolean {
  const estilo = typeof attrs.style === 'string' ? attrs.style : '';
  return /display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0(?:\.0*)?\s*(?:;|$)/i.test(estilo);
}

describe('T031 — hero: estrutura (CA01)', () => {
  it('existe exatamente um elemento com id="inicio", e é <section data-hero>', () => {
    const ids = [...semScripts.matchAll(/\bid\s*=\s*["']inicio["']/gi)];
    expect(ids, 'esperado exatamente 1 id="inicio" na página').toHaveLength(1);
    expect(aberturaHero(), '<section id="inicio"> sem data-hero').toHaveProperty('data-hero');
  });

  it('o hero está dentro do <main> e é o primeiro elemento dele', () => {
    const main = conteudoMain();
    expect(main, 'o hero deve ficar dentro do <main>').toMatch(/<section\b[^>]*\bid\s*=\s*["']inicio["']/i);
    const primeiraTag = main.match(/<([a-z][a-z0-9-]*)\b([^>]*)>/i);
    expect(primeiraTag, '<main> vazio').not.toBeNull();
    expect(primeiraTag![1].toLowerCase(), 'o primeiro elemento do <main> deve ser o hero').toBe('section');
    expect(lerAtributos(primeiraTag![2]).id, 'a primeira <section> do <main> deve ser #inicio').toBe('inicio');
  });

  it('o logo do header (href="#inicio") tem alvo na página', () => {
    expect(/href\s*=\s*["']#inicio["']/i.test(semScripts), 'link para #inicio ausente (T030)').toBe(true);
    expect(/\bid\s*=\s*["']inicio["']/i.test(semScripts), 'nenhum elemento com id="inicio": o link do logo não tem alvo').toBe(
      true,
    );
  });

  it('a página tem exatamente um <h1>, e ele está no hero', () => {
    expect(h1s(semScripts), 'esperado exatamente 1 <h1> na página').toHaveLength(1);
    expect(h1s(secaoHero()), 'o <h1> deve ficar dentro do hero').toHaveLength(1);
  });

  it('a seção é rotulada pelo título: aria-labelledby="hero-titulo" e <h1 id="hero-titulo">', () => {
    expect(aberturaHero()['aria-labelledby']).toBe('hero-titulo');
    const [h1] = aberturas(secaoHero(), 'h1');
    expect(h1, '<h1> ausente no hero').toBeDefined();
    expect(h1.id).toBe('hero-titulo');
  });
});

describe('T031 — hero: conteúdo vindo de site.ts', () => {
  it('<h1> tem texto não vazio com hero.titulo e hero.destaque', () => {
    const t = textosHero();
    const [h1] = h1s(secaoHero());
    expect(h1, '<h1> ausente no hero').toBeDefined();
    const textoH1 = texto(h1);
    expect(textoH1).not.toBe('');
    expect(textoH1).toContain(norm(t.titulo));
    expect(textoH1).toContain(norm(t.destaque));
  });

  it('hero.destaque fica num elemento próprio dentro do <h1> (para a cor de destaque)', () => {
    const t = textosHero();
    const [h1] = h1s(secaoHero());
    expect(h1, '<h1> ausente no hero').toBeDefined();
    const internos = [...h1.matchAll(/<(em|span|strong|mark)\b[^>]*>([\s\S]*?)<\/\1>/gi)].map((m) => texto(m[2]));
    expect(internos, `destaque "${t.destaque}" deve estar em <em>/<span>/<strong> dentro do <h1>`).toContain(
      norm(t.destaque),
    );
  });

  it('mostra hero.subtitulo', () => {
    expect(texto(secaoHero())).toContain(norm(textosHero().subtitulo));
  });

  it('logo: <img> com alt contendo o nome da empresa, sem loading="lazy" (primeira dobra)', () => {
    const imgs = aberturas(secaoHero(), 'img');
    expect(imgs.length, 'o hero deve mostrar o logo (<img>)').toBeGreaterThan(0);
    const logo = imgs.find((i) => typeof i.alt === 'string' && norm(i.alt).includes(seo.nomeSite));
    expect(logo, `nenhuma <img> do hero com alt contendo "${seo.nomeSite}"`).toBeDefined();
    expect(logo!.loading, 'logo está na primeira dobra: não pode ser lazy (CA17)').not.toBe('lazy');
    expect(String(logo!.src ?? ''), 'logo sem src').not.toBe('');
  });

  it('nenhum texto do hero é PENDENTE nem preço', () => {
    const t = texto(secaoHero());
    expect(t).not.toMatch(/PENDENTE/);
    expect(t).not.toMatch(/R\$\s?\d/);
  });
});

describe('T031 — hero: botões', () => {
  it('botão WhatsApp: <button type="button" data-abre-seletor> com o rótulo de site.ts (sem loja → seletor)', () => {
    const botoes = elementos(secaoHero()).filter((e) => 'data-abre-seletor' in e.attrs);
    expect(botoes, 'esperado 1 botão de WhatsApp (data-abre-seletor) no hero').toHaveLength(1);
    const [b] = botoes;
    expect(b.tag, 'sem loja definida o WhatsApp do hero é <button>, não link').toBe('button');
    expect(b.attrs.type).toBe('button');
    expect(b.attrs, 'o hero não cita produto').not.toHaveProperty('data-produto');
    expect(b.attrs).not.toHaveProperty('href');
    expect(nomeAcessivel(b)).toContain(rotulos.whatsapp);
  });

  it('botão WhatsApp usa o componente WhatsAppButton (classe botao-whatsapp: laranja com texto marrom)', () => {
    const [b] = elementos(secaoHero()).filter((e) => 'data-abre-seletor' in e.attrs);
    expect(b, 'botão de WhatsApp ausente no hero').toBeDefined();
    expect(String(b.attrs.class ?? '').split(/\s+/)).toContain('botao-whatsapp');
  });

  it('nenhum link wa.me inventado no hero (WhatsApp das lojas PENDENTE — DA-5)', () => {
    expect(secaoHero()).not.toMatch(/wa\.me|api\.whatsapp\.com/i);
  });

  it('"Ver lojas" é <a href="#lojas"> com o texto hero.verLojas', () => {
    const t = textosHero();
    const links = elementos(secaoHero()).filter((e) => e.tag === 'a' && e.attrs.href === '#lojas');
    expect(links, 'esperado 1 <a href="#lojas"> no hero').toHaveLength(1);
    expect(nomeAcessivel(links[0]).normalize('NFC')).toContain(norm(t.verLojas));
    expect(links[0].attrs, '"Ver lojas" é âncora interna: sem nova aba').not.toHaveProperty('target');
  });

  it('todos os links do hero são âncoras internas (#...)', () => {
    for (const l of elementos(secaoHero()).filter((e) => e.tag === 'a')) {
      expect(String(l.attrs.href), 'link do hero').toMatch(/^#[a-z0-9-]+$/);
    }
  });
});

describe('T031 — hero: indicador "role para continuar"', () => {
  it('existe [data-hero-rolar] com o texto hero.rolarParaContinuar', () => {
    expect(texto(indicador())).toContain(norm(textosHero().rolarParaContinuar));
  });

  it('não é parada de foco: não é <a>/<button>, sem tabindex e sem nada focável dentro', () => {
    const trechoIndicador = indicador();
    const tag = trechoIndicador.match(/^<([a-z0-9-]+)/i)![1].toLowerCase();
    expect(['a', 'button', 'input', 'select', 'textarea'], `indicador não pode ser <${tag}>`).not.toContain(tag);
    expect(trechoIndicador, 'indicador não pode ter tabindex').not.toMatch(/\btabindex\s*=/i);
    expect(trechoIndicador, 'indicador não pode conter link/botão').not.toMatch(/<(a|button|input|select|textarea)\b/i);
  });
});

describe('T031 — hero: visível sem JavaScript', () => {
  it('seção, <h1>, botões e indicador não saem ocultos no HTML estático', () => {
    const secao = secaoHero();
    const alvos: [string, Record<string, string | true> | undefined][] = [
      ['section', aberturaHero()],
      ['h1', aberturas(secao, 'h1')[0]],
      ...elementos(secao).map((e) => [`${e.tag} ${String(e.attrs.href ?? '')}`, e.attrs] as [string, Record<string, string | true>]),
    ];
    for (const [nome, attrs] of alvos) {
      expect(attrs, `${nome} ausente`).toBeDefined();
      expect(attrs!, `${nome} não pode ter hidden`).not.toHaveProperty('hidden');
      expect(attrs!['aria-hidden'], `${nome} não pode ter aria-hidden="true"`).not.toBe('true');
      expect(attrs!, `${nome} não pode ter inert`).not.toHaveProperty('inert');
      expect(inlineEscondido(attrs!), `${nome} escondido por style inline`).toBe(false);
    }
  });
});

describe('T031 — Hero.astro: regras de código', () => {
  function fonte(): string {
    expect(existsSync(ARQUIVO_HERO), 'src/components/sections/Hero.astro ausente').toBe(true);
    return readFileSync(ARQUIVO_HERO, 'utf8');
  }

  it('importa os textos de src/data/site.ts e usa o WhatsAppButton', () => {
    const f = fonte();
    expect(f, 'Hero.astro deve importar de ../../data/site').toMatch(/from\s+['"][./]*data\/site(\.ts)?['"]/);
    expect(f, 'Hero.astro deve importar `hero`').toMatch(/import\s*\{[^}]*\bhero\b[^}]*\}\s*from/);
    expect(f, 'Hero.astro deve usar o componente WhatsAppButton').toMatch(/<WhatsAppButton\b/);
    expect(f, 'WhatsAppButton deve vir de src/components/contact/').toMatch(
      /from\s+['"][^'"]*contact\/WhatsAppButton(\.astro)?['"]/,
    );
  });

  it('nenhum texto do hero escrito à mão no componente (vem de site.ts)', () => {
    const f = fonte().normalize('NFC');
    const t = textosHero();
    for (const campo of ['titulo', 'destaque', 'subtitulo', 'rolarParaContinuar'] as const) {
      expect(f, `hero.${campo} está hard-coded em Hero.astro`).not.toContain(norm(t[campo]));
    }
    expect(f, '"Ver lojas" está hard-coded em Hero.astro').not.toMatch(/>\s*Ver lojas\s*</i);
    expect(f, 'rótulo do WhatsApp hard-coded em Hero.astro').not.toContain(rotulos.whatsapp);
  });

  it('sem <form> e sem cor literal (só tokens --cm-*)', () => {
    const f = fonte();
    expect(f).not.toMatch(/<form\b/i);
    const css = [...f.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join('\n');
    expect(css, 'cor hex literal em Hero.astro').not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(css, 'cor rgb()/hsl() literal em Hero.astro').not.toMatch(/\b(rgba?|hsla?)\s*\(/i);
    expect(css, 'branco/preto por nome em Hero.astro (use tokens)').not.toMatch(/:\s*[^;]*\b(white|black)\b/i);
    expect(f, 'style="" inline com cor em Hero.astro').not.toMatch(/style\s*=\s*["'][^"']*(color|background)/i);
  });
});
