import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// Guardas permanentes sobre o HTML publicado (dist/). Passam hoje e quebram
// no dia em que alguém violar a regra — por isso existem antes das features.
const html = readFileSync(fileURLToPath(new URL('../../dist/index.html', import.meta.url)), 'utf8');

describe('página inicial publicada', () => {
  it('CA10/DA-16: nenhum Google Maps nem iframe no HTML inicial', () => {
    expect(html).not.toMatch(/<iframe/i);
    expect(html).not.toMatch(/google\.[a-z.]+\/maps|maps\.google|maps\.googleapis/i);
  });

  it('CA09: nenhum formulário', () => {
    expect(html).not.toMatch(/<form/i);
  });

  it('CA05/Art. V: nenhum preço em reais', () => {
    expect(html).not.toMatch(/R\$\s?\d/);
  });
});
