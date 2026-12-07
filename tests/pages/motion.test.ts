import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// T040 — Integração do motion (tasks.md T040; SPEC CA15 e CA12; specs/design.md §2.3).
//   - só src/scripts/motion.ts importa gsap/lenis: componentes (.astro) e os outros scripts não;
//   - a página carrega o script de motion (módulo, empacotado pelo Astro em dist/);
//   - nada no HTML publicado esconde conteúdo de [data-anim] (visível sem JS; a animação é aprimoramento).

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIST_INDEX = join(RAIZ, 'dist', 'index.html');

function listar(dir: string, ext: string[]): string[] {
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((nome) => {
    const caminho = join(dir, nome);
    if (statSync(caminho).isDirectory()) return listar(caminho, ext);
    return ext.some((e) => nome.endsWith(e)) ? [caminho] : [];
  });
}

const IMPORTA_BIBLIOTECA = /(?:from\s+|import\s*\(?\s*|require\(\s*)['"](?:gsap|lenis)(?:[/'"][^'"]*)?['"]/;

describe('T040 — só motion.ts importa gsap/lenis', () => {
  it('src/scripts/motion.ts existe', () => {
    expect(existsSync(join(RAIZ, 'src', 'scripts', 'motion.ts')), 'src/scripts/motion.ts ausente').toBe(true);
  });

  it('nenhum componente/layout/página (.astro) importa gsap ou lenis', () => {
    const arquivos = [
      ...listar(join(RAIZ, 'src', 'components'), ['.astro', '.ts']),
      ...listar(join(RAIZ, 'src', 'layouts'), ['.astro', '.ts']),
      ...listar(join(RAIZ, 'src', 'pages'), ['.astro', '.ts']),
    ];
    expect(arquivos.length).toBeGreaterThan(0);
    const infratores = arquivos.filter((a) => IMPORTA_BIBLIOTECA.test(readFileSync(a, 'utf8')));
    expect(infratores, 'só src/scripts/motion.ts pode importar gsap/lenis').toEqual([]);
  });

  it('nenhum outro script em src/scripts importa gsap ou lenis', () => {
    const outros = listar(join(RAIZ, 'src', 'scripts'), ['.ts']).filter((a) => !/[\\/]motion\.ts$/.test(a));
    const infratores = outros.filter((a) => IMPORTA_BIBLIOTECA.test(readFileSync(a, 'utf8')));
    expect(infratores).toEqual([]);
  });

  it('motion.ts importa gsap e lenis (as duas bibliotecas estão em uso)', () => {
    const caminho = join(RAIZ, 'src', 'scripts', 'motion.ts');
    expect(existsSync(caminho), 'src/scripts/motion.ts ausente').toBe(true);
    const fonte = readFileSync(caminho, 'utf8');
    expect(fonte).toMatch(/['"]gsap['"]/);
    expect(fonte).toMatch(/['"]lenis['"]/);
  });
});

describe('T040 — dist/index.html', () => {
  const html = existsSync(DIST_INDEX) ? readFileSync(DIST_INDEX, 'utf8') : '';

  it('o build existe', () => {
    expect(existsSync(DIST_INDEX), 'dist/index.html ausente (rode o build)').toBe(true);
  });

  it('carrega o script de motion como módulo', () => {
    // O Astro empacota o <script> em /_astro/*.js e referencia com type="module" (ou inline, em módulo).
    const modulos = [...html.matchAll(/<script\b[^>]*type="module"[^>]*>/g)];
    expect(modulos.length, 'nenhum <script type="module"> no HTML').toBeGreaterThan(0);
    // O empacotamento do motion deve referenciar o atributo/mecanismo de marcação do modo.
    const scripts = [...html.matchAll(/<script\b[^>]*src="([^"]+)"/g)].map((m) => m[1]);
    const inline = [...html.matchAll(/<script\b[^>]*type="module"[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]);
    const dist = join(RAIZ, 'dist');
    const conteudo = [
      ...inline,
      ...scripts.filter((s) => s.startsWith('/')).map((s) => {
        const p = join(dist, s.split('?')[0]);
        return existsSync(p) ? readFileSync(p, 'utf8') : '';
      }),
    ].join('\n');
    expect(conteudo, 'nenhum script publicado marca data-motion').toMatch(/data-motion|dataset\.motion/);
  });

  it('nenhum elemento [data-anim] vem escondido por estilo inline ou atributo hidden', () => {
    const tags = [...html.matchAll(/<[a-z][^>]*\sdata-anim\b[^>]*>/gi)].map((m) => m[0]);
    expect(tags.length, 'nenhum [data-anim] na página').toBeGreaterThan(0);
    for (const tag of tags) {
      expect(tag, tag).not.toMatch(/opacity\s*:\s*0(?![.\d])/i);
      expect(tag, tag).not.toMatch(/visibility\s*:\s*hidden/i);
      expect(tag, tag).not.toMatch(/display\s*:\s*none/i);
      expect(tag, tag).not.toMatch(/\shidden(\s|=|>)/i);
    }
  });

  it('o <html> não vem com data-motion estático (é o script que marca, só com JS)', () => {
    const abertura = html.match(/<html\b[^>]*>/i)?.[0] ?? '';
    expect(abertura).not.toMatch(/data-motion/);
  });

  it('nenhuma regra CSS publicada esconde [data-anim] por padrão (sem depender de data-motion)', () => {
    const estilos = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].map((m) => m[1]);
    const links = [...html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+)"/g)].map((m) => m[1]);
    const css = [
      ...estilos,
      ...links.filter((l) => l.startsWith('/')).map((l) => {
        const p = join(RAIZ, 'dist', l.split('?')[0]);
        return existsSync(p) ? readFileSync(p, 'utf8') : '';
      }),
    ].join('\n');
    // Regra que mira [data-anim] e zera opacidade, sem estar condicionada a data-motion.
    const regras = [...css.matchAll(/([^{}]*\[data-anim[^{}]*)\{([^}]*)\}/g)];
    for (const [, seletor, corpo] of regras) {
      if (/data-motion/.test(seletor)) continue;
      expect(corpo, `${seletor.trim()} esconde conteúdo sem JS`).not.toMatch(/opacity\s*:\s*0(?![.\d])|visibility\s*:\s*hidden/i);
    }
  });
});
