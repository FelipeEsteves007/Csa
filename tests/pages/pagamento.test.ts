import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// T035 — Pagamento, entrega e montagem (tasks.md T035; SPEC F08, CA08; specs/design.md §2.2 item 05).
// Teste sobre o HTML publicado (dist/index.html).
//
// Contrato (src/components/sections/Pagamento.astro, logo depois de <Parceiros /> no <main>):
//   - <section id="pagamento">, um único <h2> = pagamentoSecao.titulo, subtítulo = pagamentoSecao.subtitulo;
//   - dois grupos [data-grupo="pagamento"] e [data-grupo="servicos"], cada um com <h3>
//     (tituloPagamento / tituloServicos) e <ul> com um <li> por item de `pagamento` / `servicos` (site.ts);
//   - ícones SVG inline decorativos (aria-hidden="true"); data-anim declarado; nada oculto sem JS;
//   - sem PENDENTE, sem preço, sem <form>.

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const html = readFileSync(resolve(ROOT, 'dist/index.html'), 'utf8');
const semScripts = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');
const ARQUIVO = resolve(ROOT, 'src/components/sections/Pagamento.astro');

const site = (await import('../../src/data/site')) as {
  pagamento: readonly string[];
  servicos: readonly string[];
  pagamentoSecao?: { titulo?: string; subtitulo?: string; tituloPagamento?: string; tituloServicos?: string };
};
const textos = () => {
  expect(site.pagamentoSecao, 'export `pagamentoSecao` ausente em src/data/site.ts').toBeDefined();
  return site.pagamentoSecao!;
};

function decodificar(s: string): string {
  return s
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}
function lerAtributos(trecho: string): Record<string, string | true> {
  const attrs: Record<string, string | true> = {};
  const re = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  for (const m of trecho.matchAll(re)) {
    const valor = m[2] ?? m[3] ?? m[4];
    attrs[m[1].toLowerCase()] = valor === undefined ? true : decodificar(valor);
  }
  return attrs;
}
const aberturas = (fonte: string, tag: string) =>
  [...fonte.matchAll(new RegExp(`<${tag}\\b([^>]*)>`, 'gi'))].map((m) => lerAtributos(m[1]));
const texto = (t: string) => decodificar(t.replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim().normalize('NFC');
const norm = (s: string) => s.replace(/\s+/g, ' ').trim().normalize('NFC');

function secao(): string {
  const m = semScripts.match(/<section\b[^>]*\bid\s*=\s*["']pagamento["'][^>]*>[\s\S]*?<\/section>/i);
  expect(m, '<section id="pagamento"> ausente de dist/index.html').not.toBeNull();
  return m![0];
}

/** Trecho do grupo [data-grupo="<nome>"] (do abrir ao próximo grupo/fim da seção). */
function grupo(nome: string): string {
  const s = secao();
  const ini = [...s.matchAll(/<(\w+)\b([^>]*\bdata-grupo\s*=[^>]*)>/gi)];
  const i = ini.findIndex((m) => lerAtributos(m[2])['data-grupo'] === nome);
  expect(i, `[data-grupo="${nome}"] ausente`).toBeGreaterThanOrEqual(0);
  const fim = i + 1 < ini.length ? ini[i + 1].index! : s.length;
  return s.slice(ini[i].index!, fim);
}

describe('T035 — pagamento: estrutura', () => {
  it('exatamente um id="pagamento", numa <section> dentro do <main>, logo depois de #parceiros', () => {
    expect([...semScripts.matchAll(/\bid\s*=\s*["']pagamento["']/gi)]).toHaveLength(1);
    const ids = [...semScripts.matchAll(/<section\b([^>]*)>/gi)].map((m) => lerAtributos(m[1]).id);
    const i = ids.indexOf('parceiros');
    expect(i, '#parceiros ausente').toBeGreaterThanOrEqual(0);
    expect(ids[i + 1], 'a seção depois de Parceiros deve ser #pagamento').toBe('pagamento');
    const main = semScripts.match(/<main\b[^>]*>([\s\S]*)<\/main>/i);
    expect(main![1]).toMatch(/<section\b[^>]*\bid\s*=\s*["']pagamento["']/i);
  });

  it('um único <h2> com o título de site.ts, sem <h1>, e o subtítulo presente', () => {
    const s = secao();
    expect(aberturas(s, 'h2')).toHaveLength(1);
    expect(aberturas(s, 'h1')).toHaveLength(0);
    expect(texto(s.match(/<h2\b[^>]*>([\s\S]*?)<\/h2>/i)![1])).toBe(norm(textos().titulo ?? ''));
    expect(texto(s)).toContain(norm(textos().subtitulo ?? '\u0000'));
  });

  it('o link "Pagamento e entrega" do menu aponta para o alvo existente', () => {
    expect(aberturas(semScripts, 'a').filter((a) => a.href === '#pagamento').length).toBeGreaterThanOrEqual(1);
    expect([...semScripts.matchAll(/\bid\s*=\s*["']pagamento["']/gi)]).toHaveLength(1);
  });
});

describe('T035 — pagamento: grupos e itens vindos de site.ts (CA08)', () => {
  const casos = [
    ['pagamento', 'tituloPagamento', () => site.pagamento],
    ['servicos', 'tituloServicos', () => site.servicos],
  ] as const;

  it.each(casos)('grupo %s: <h3> %s e um <li> por item, na ordem', (nome, chave, itens) => {
    const g = grupo(nome);
    const h3 = g.match(/<h3\b[^>]*>([\s\S]*?)<\/h3>/i);
    expect(h3, `<h3> ausente no grupo ${nome}`).not.toBeNull();
    expect(texto(h3![1])).toBe(norm(textos()[chave] ?? ''));
    expect(itens().length).toBeGreaterThan(0);
    const lis = [...g.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)].map((m) => texto(m[1]));
    expect(lis).toEqual(itens().map(norm));
    expect(g).toMatch(/<ul\b/i);
  });

  it('cada item tem ícone SVG inline decorativo (aria-hidden="true")', () => {
    const s = secao();
    const lis = [...s.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)].map((m) => m[1]);
    expect(lis).toHaveLength(site.pagamento.length + site.servicos.length);
    for (const li of lis) {
      const svgs = aberturas(li, 'svg');
      expect(svgs.length, 'item sem <svg>').toBeGreaterThanOrEqual(1);
      for (const svg of svgs) expect(svg['aria-hidden']).toBe('true');
    }
  });
});

describe('T035 — pagamento: sem PENDENTE, sem preço, visível sem JS', () => {
  it('nenhum "PENDENTE" no HTML da seção', () => {
    expect(secao()).not.toMatch(/PENDENTE/i);
  });

  it('sem preço e sem <form>', () => {
    const s = secao();
    expect(texto(s)).not.toMatch(/R\$/i);
    expect(s).not.toMatch(/<form\b/i);
  });

  it('declara data-anim e nada sai oculto no HTML estático', () => {
    const s = secao();
    expect([...s.matchAll(/\bdata-anim\s*=\s*["']([^"']+)["']/gi)].length).toBeGreaterThan(0);
    for (const m of s.matchAll(/<([a-z][a-z0-9-]*)\b([^>]*)>/gi)) {
      const a = lerAtributos(m[2]);
      expect(a, `<${m[1]}> com hidden`).not.toHaveProperty('hidden');
      expect(a, `<${m[1]}> com inert`).not.toHaveProperty('inert');
      const estilo = typeof a.style === 'string' ? a.style : '';
      expect(estilo, `<${m[1]}> escondido por style`).not.toMatch(/display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0(?:\.0*)?\s*(?:;|$)/i);
    }
  });
});

describe('T035 — Pagamento.astro: regras de código', () => {
  const fonte = () => {
    expect(existsSync(ARQUIVO), 'src/components/sections/Pagamento.astro ausente').toBe(true);
    return readFileSync(ARQUIVO, 'utf8').normalize('NFC');
  };

  it('importa pagamento, servicos e pagamentoSecao de site.ts; itens e título não são hard-coded', () => {
    const f = fonte();
    expect(f).toMatch(/import\s*\{[^}]*\bpagamentoSecao\b[^}]*\}\s*from\s+['"][./]*data\/site(\.ts)?['"]/);
    expect(f).toMatch(/\bpagamento\b[\s\S]*from\s+['"][./]*data\/site/);
    expect(f).toMatch(/\bservicos\b[\s\S]*from\s+['"][./]*data\/site/);
    expect(f).not.toContain(norm(textos().titulo ?? '\u0000'));
    for (const item of [...site.pagamento, ...site.servicos]) {
      expect(f, `"${item}" hard-coded`).not.toMatch(new RegExp(`>\\s*${item}\\s*<`));
    }
  });

  it('sem cor literal no CSS', () => {
    const css = [...fonte().matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/gi)].map((m) => m[1]).join('\n');
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(css).not.toMatch(/\b(rgba?|hsla?)\s*\(/i);
  });
});
