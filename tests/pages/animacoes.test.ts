import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// T041 — Declaração das animações no HTML publicado (SPEC CA12/CA15).
//   - todo data-anim é de um tipo conhecido (o motion só entende esses);
//   - nada escondido no HTML inicial: sem JS tudo visível.

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIST_INDEX = join(RAIZ, 'dist', 'index.html');
const CONHECIDOS = ['reveal-lines', 'stagger', 'parallax'];

const html = existsSync(DIST_INDEX) ? readFileSync(DIST_INDEX, 'utf8') : '';
const tags = [...html.matchAll(/<[a-z][^>]*\sdata-anim(?:\s*=\s*"[^"]*")?[^>]*>/gi)].map((m) => m[0]);

describe('T041 — data-anim em dist/index.html', () => {
  it('o build existe e há elementos animáveis', () => {
    expect(existsSync(DIST_INDEX), 'dist/index.html ausente (rode o build)').toBe(true);
    expect(tags.length).toBeGreaterThan(0);
  });

  it('todo data-anim tem valor de um tipo conhecido', () => {
    for (const tag of tags) {
      const valor = tag.match(/\sdata-anim\s*=\s*"([^"]*)"/i)?.[1];
      expect(CONHECIDOS, tag).toContain(valor);
    }
  });

  it('os três tipos estão em uso', () => {
    const usados = new Set(tags.map((t) => t.match(/\sdata-anim\s*=\s*"([^"]*)"/i)?.[1]));
    for (const tipo of CONHECIDOS) expect(usados.has(tipo), tipo).toBe(true);
  });

  it('nenhum [data-anim] com opacity:0, visibility:hidden ou hidden inline', () => {
    for (const tag of tags) {
      expect(tag, tag).not.toMatch(/opacity\s*:\s*0(?![.\d])/i);
      expect(tag, tag).not.toMatch(/visibility\s*:\s*hidden/i);
      expect(tag, tag).not.toMatch(/\shidden(\s|=|>)/i);
    }
  });

  it('nenhum descendente escondido por estilo inline no HTML (opacity:0 / visibility:hidden)', () => {
    // O HTML inicial nunca traz estado "antes da animação": quem o aplica é o script, só com JS.
    expect(html).not.toMatch(/style="[^"]*opacity\s*:\s*0(?![.\d])[^"]*"/i);
    expect(html).not.toMatch(/style="[^"]*visibility\s*:\s*hidden[^"]*"/i);
  });
});
