import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// T037 / CA10 — Ao abrir a página, nenhum Google Maps é carregado (DA-16: só no clique).
// Links "Como chegar" (maps.app.goo.gl) são permitidos: são links, não requisições.
// Trava para o futuro: passa hoje e continua passando quando o LazyMap entrar na página (T038).

const html = readFileSync(fileURLToPath(new URL('../../dist/index.html', import.meta.url)), 'utf8');

// Marcação sem o corpo de <script> inline (os que não têm src): um texto como `output=embed` dentro de
// script não é requisição ao Google. Scripts com src ficam (a marcação deles é só a tag).
const marcacao = html.replace(/<script\b(?![^>]*\bsrc\s*=)[^>]*>[\s\S]*?<\/script>/gi, '');

describe('CA10 — nenhum Google Maps no HTML inicial', () => {
  it.each([
    ['<iframe', /<iframe/i],
    ['/maps/embed', /\/maps\/embed/i],
  ])('o HTML inteiro (inclusive scripts) não contém %s', (_n, re) => {
    expect(html).not.toMatch(re);
  });

  it.each([
    ['output=embed', /output=embed/i],
    ['maps.googleapis.com', /maps\.googleapis\.com/i],
    ['maps.gstatic.com', /maps\.gstatic\.com/i],
  ])('a marcação (sem scripts inline) não contém %s', (_n, re) => {
    expect(marcacao).not.toMatch(re);
  });

  it('nenhum <script src> aponta para domínio do Google', () => {
    const srcs = [...html.matchAll(/<script\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/gi)].map((m) => m[1]);
    for (const s of srcs) expect(s).not.toMatch(/google\.|gstatic\.|googleapis\./i);
  });

  it('nenhum <link> de pré-carga/estilo para domínio do Google Maps', () => {
    expect(html).not.toMatch(/<link\b[^>]*href\s*=\s*["'][^"']*(maps\.google|maps\.gstatic|maps\.googleapis)/i);
  });
});

describe('T089 — modal único <dialog id="mapa-loja"> vazio no HTML inicial (CA09, CA10)', () => {
  it('existe exatamente 1 <dialog id="mapa-loja" data-mapa-modal> com [data-mapa-quadro] vazio e sem <form>', () => {
    const dialogs = [...marcacao.matchAll(/<dialog\b[^>]*\bid="mapa-loja"[^>]*>[\s\S]*?<\/dialog>/gi)];
    expect(dialogs).toHaveLength(1);
    const modal = dialogs[0][0];
    expect(modal).toMatch(/\bdata-mapa-modal\b/i);
    expect(modal).toMatch(/\baria-labelledby="mapa-loja-titulo"/i);
    expect(modal).not.toMatch(/^<dialog\b[^>]*\bopen(?:\s|=|>)/i);
    expect(modal).not.toMatch(/<form\b/i);
    expect(modal).not.toMatch(/<iframe\b/i);
    expect(modal).not.toMatch(/google\.com\/maps/i);

    const quadro = modal.match(/<div\b[^>]*\bdata-mapa-quadro\b[^>]*>([\s\S]*?)<\/div>/i);
    expect(quadro, '[data-mapa-quadro] ausente em dialog#mapa-loja').not.toBeNull();
    expect(quadro![1].trim()).toBe('');
  });

  it('nenhum card <article data-loja> contém [data-mapa-quadro]', () => {
    const cards = [...marcacao.matchAll(/<article\b[^>]*\bdata-loja="[^"]+"[\s\S]*?<\/article>/gi)];
    expect(cards.length).toBeGreaterThan(0);
    for (const m of cards) {
      expect(m[0]).not.toMatch(/\bdata-mapa-quadro\b/i);
    }
  });
});
