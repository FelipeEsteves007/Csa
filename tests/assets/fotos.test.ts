import { existsSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// DA-6: fotos próprias do cliente ficam em src/assets/fotos/ SEM prefixo `provisorio-`;
// o prefixo é reservado a imagens provisórias/de terceiros (src/assets/provisorio/).
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const DIR = resolve(ROOT, 'src/assets/fotos');

describe('DA-6 · src/assets/fotos', () => {
  it('a pasta existe', () => {
    expect(existsSync(DIR), 'src/assets/fotos ausente').toBe(true);
  });

  it('nenhum arquivo tem prefixo `provisorio-`', () => {
    const arquivos = existsSync(DIR) ? readdirSync(DIR) : [];
    expect(arquivos.filter((f) => /^provisorio-/i.test(f))).toEqual([]);
  });
});
