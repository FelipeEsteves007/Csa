import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// Smoke: inspeciona o build estático em dist/ — exatamente o que vai para a Vercel.
// Pré-requisito: `npm run build` (o `npm run verify` já roda o build antes dos testes).

const dist = fileURLToPath(new URL('../dist/', import.meta.url));

function listFiles(dir: string, prefix = ''): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
    e.isDirectory() ? listFiles(`${dir}/${e.name}`, `${prefix}${e.name}/`) : [`${prefix}${e.name}`],
  );
}

describe('smoke (build estático)', () => {
  it('o build existe', () => {
    expect(existsSync(dist), 'rode `npm run build` antes dos testes').toBe(true);
  });

  it('gera a página inicial em pt-BR', () => {
    const html = readFileSync(`${dist}index.html`, 'utf8');
    expect(html).toMatch(/<html[^>]*lang="pt-BR"/);
  });

  it('não publica arquivos internos do projeto (README, .md)', () => {
    const vazados = listFiles(dist).filter((f) => f.toLowerCase().endsWith('.md'));
    expect(vazados).toEqual([]);
  });
});
