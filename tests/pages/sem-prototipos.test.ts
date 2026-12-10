import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// T052 — Os protótipos X01 (T050 "montagem em camadas" e T053 "quarto se montando") saíram do código (DA-4: o
// quarto virou a abertura 3D da T082). Nenhum vestígio deles no HTML publicado nem nos assets que ele referencia.
// (A palavra "quarto" aparece nos textos e nos atributos data-quarto-* da T082; por isso só marcadores dos protótipos.)

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const html = readFileSync(resolve(ROOT, 'dist/index.html'), 'utf8');
const MARCADORES = /data-experimento|data-anim="(?:camadas|quarto)"|data-camada=|data-movel|quarto-fundo|LayersBuild|QuartoBuild|QuartoFundo|QuartoDesenho/i;

describe('T052 — sem protótipos X01 em dist/index.html', () => {
  it('nenhum #camadas, #quarto nem [data-experimento]', () => {
    expect(html).not.toMatch(/\bid="camadas"/);
    expect(html).not.toMatch(/\bid="quarto"/);
    expect(html).not.toMatch(/data-experimento/);
    expect(html).not.toMatch(MARCADORES);
  });

  it('JS/CSS inline e assets referenciados não carregam os protótipos', () => {
    const inline = [...html.matchAll(/<(?:script|style)\b[^>]*>([\s\S]*?)<\/(?:script|style)>/gi)].map((m) => m[1]).join('\n');
    expect(inline).not.toMatch(MARCADORES);
    const arquivos = [...html.matchAll(/(?:src|href)="(\/_astro\/[^"]+\.(?:js|css))"/gi)].map((m) => m[1]);
    for (const a of arquivos) {
      const f = resolve(ROOT, 'dist', a.replace(/^\//, ''));
      if (!existsSync(f)) continue;
      expect(readFileSync(f, 'utf8'), `${a} não deve conter os protótipos`).not.toMatch(
        /data-movel|data-camada=|quarto-fundo|\[data-anim=["']?(?:camadas|quarto)\b/i,
      );
    }
  });

  it('depois de #destaques vem #depoimentos (nada entre eles; Parceiros saiu por enquanto)', () => {
    const d = html.indexOf('id="destaques"');
    const p = html.indexOf('id="depoimentos"');
    expect(d).toBeGreaterThan(-1);
    expect(p).toBeGreaterThan(d);
    expect(html.slice(d, p)).not.toMatch(/<section\b[^>]*id="(?!destaques)/);
  });
});
