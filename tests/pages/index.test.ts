import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// Guardas permanentes sobre o HTML publicado (dist/). Passam hoje e quebram
// no dia em que alguém violar a regra — por isso existem antes das features.
const html = readFileSync(fileURLToPath(new URL('../../dist/index.html', import.meta.url)), 'utf8');

// Marcação sem o corpo de <script> inline (sem src): o código do LazyMap cita a URL do embed,
// mas texto dentro de script não é requisição. Mesma regra de tests/pages/mapa.test.ts.
const marcacao = html.replace(/<script\b(?![^>]*\bsrc\s*=)[^>]*>[\s\S]*?<\/script>/gi, '');

describe('página inicial publicada', () => {
  it('CA10/DA-16: nenhum Google Maps nem iframe no HTML inicial', () => {
    expect(html).not.toMatch(/<iframe/i);
    // src/href de script, link, img etc. continuam dentro de `marcacao`.
    expect(marcacao).not.toMatch(/google\.[a-z.]+\/maps|maps\.google|maps\.googleapis/i);
  });

  it('CA09: nenhum formulário', () => {
    expect(html).not.toMatch(/<form/i);
  });

  it('CA05/Art. V: nenhum preço em reais', () => {
    expect(html).not.toMatch(/R\$\s?\d/);
  });
});
