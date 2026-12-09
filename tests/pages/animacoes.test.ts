import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// T041 — Declaração das animações no HTML publicado (SPEC CA12/CA15).
//   - todo data-anim é de um tipo conhecido (o motion só entende esses);
//   - nada escondido no HTML inicial: sem JS tudo visível.

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIST_INDEX = join(RAIZ, 'dist', 'index.html');
const CONHECIDOS = ['reveal-lines', 'stagger', 'parallax', 'horizontal', 'fundo'];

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

  // T092: parallax só existia na foto da Sobre (removida); o motion continua aceitando o tipo.
  const EM_USO = CONHECIDOS.filter((t) => t !== 'parallax');
  it('os tipos em uso (incluindo horizontal, T042) aparecem na página', () => {
    const usados = new Set(tags.map((t) => t.match(/\sdata-anim\s*=\s*"([^"]*)"/i)?.[1]));
    for (const tipo of EM_USO) expect(usados.has(tipo), tipo).toBe(true);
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

describe('T042 — faixa horizontal dos destaques no HTML publicado', () => {
  const semScripts = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');
  const secao = semScripts.match(/<section\b[^>]*\bid\s*=\s*["']destaques["'][^>]*>[\s\S]*?<\/section>/i)?.[0] ?? '';

  it('#destaques (ou um wrapper dentro dele) declara data-anim="horizontal" e contém a faixa', () => {
    expect(secao, '<section id="destaques"> ausente').not.toBe('');
    const m = secao.match(/<([a-z][a-z0-9-]*)\b[^>]*\sdata-anim\s*=\s*"horizontal"[^>]*>/i);
    expect(m, 'nenhum data-anim="horizontal" em #destaques').not.toBeNull();
    const abre = secao.indexOf(m![0]);
    const dentro = secao.slice(abre);
    // a faixa precisa estar no próprio elemento ou depois dele (descendente)
    expect(dentro).toMatch(/data-destaques-faixa/);
  });

  it('data-anim="horizontal" só existe em #destaques', () => {
    const total = [...semScripts.matchAll(/data-anim\s*=\s*"horizontal"/gi)].length;
    const naSecao = [...secao.matchAll(/data-anim\s*=\s*"horizontal"/gi)].length;
    expect(total).toBe(naSecao);
    expect(total).toBeGreaterThan(0);
  });

  it('os cards continuam no HTML estático e sem valor monetário', () => {
    expect([...secao.matchAll(/<li\b[^>]*\bdata-produto-id\s*=/gi)].length).toBeGreaterThanOrEqual(4);
    const texto = secao.replace(/<[^>]*>/g, ' ');
    expect(texto).not.toMatch(/R\$|\d+[.,]\d{2}/);
  });
});
