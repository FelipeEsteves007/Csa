import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';

// T053 — X01 quarto desligado por padrão (SPEC CA20; constitution Art. X). dist/index.html é construído com a flag
// desligada: nenhum vestígio do experimento. (Cuidado: a palavra "quarto" pode aparecer em textos; por isso os
// padrões abaixo são só os marcadores do experimento.)

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const html = readFileSync(resolve(ROOT, 'dist/index.html'), 'utf8');
const MARCADORES = /data-movel|data-base=|data-luminaria|data-quadro|quarto-fundo|QuartoBuild|QuartoFundo|data-anim="quarto"/i;

describe('X01 quarto com flag desligada — dist/index.html (CA20)', () => {
  it('nenhum id="quarto", data-experimento="quarto" nem marcadores do experimento', () => {
    expect(html).not.toMatch(/id="quarto"/);
    expect(html).not.toMatch(/data-experimento="quarto"/);
    expect(html).not.toMatch(MARCADORES);
  });

  it('nenhum <script>/<link> do HTML inicial aponta para o código do quarto', () => {
    const refs = [...html.matchAll(/<(?:script|link)\b[^>]*(?:src|href)="([^"]+)"[^>]*>/gi)].map((m) => m[1]);
    expect(refs.filter((r) => /quarto/i.test(r))).toEqual([]);
  });

  it('JS/CSS inline e assets referenciados não carregam o experimento', () => {
    const inline = [...html.matchAll(/<(?:script|style)\b[^>]*>([\s\S]*?)<\/(?:script|style)>/gi)].map((m) => m[1]).join('\n');
    expect(inline).not.toMatch(MARCADORES);
    const arquivos = [...html.matchAll(/(?:src|href)="(\/_astro\/[^"]+\.(?:js|css))"/gi)].map((m) => m[1]);
    for (const a of arquivos) {
      const f = resolve(ROOT, 'dist', a.replace(/^\//, ''));
      if (!existsSync(f)) continue;
      expect(readFileSync(f, 'utf8'), `${a} não deve conter o experimento`).not.toMatch(
        /data-movel|quarto-fundo|\[data-anim=["']?quarto/i,
      );
    }
  });
});

describe('flags.experimentoQuarto (src/data/site.ts)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  async function flagCom(valor: string) {
    vi.stubEnv('CM_EXPERIMENTO_QUARTO', valor);
    vi.resetModules();
    const { flags } = (await import('../../src/data/site')) as { flags: Record<string, unknown> };
    return flags;
  }

  it('é false quando CM_EXPERIMENTO_QUARTO não está definida', async () => {
    expect((await flagCom('')).experimentoQuarto).toBe(false);
  });
  it('é true com CM_EXPERIMENTO_QUARTO=1', async () => {
    expect((await flagCom('1')).experimentoQuarto).toBe(true);
  });
  it('com CM_EXPERIMENTO_QUARTO=0 continua false', async () => {
    expect((await flagCom('0')).experimentoQuarto).toBe(false);
  });
  it('é independente da flag do colchão', async () => {
    vi.stubEnv('CM_EXPERIMENTO_CAMADAS', '');
    const f = await flagCom('1');
    expect(f.experimentoCamadas).toBe(false);
    expect(f.experimentoQuarto).toBe(true);
  });
});

describe('quartoSecao (textos provisórios em site.ts)', () => {
  it('tem título, 5 móveis na ordem, cada um com nome e frase, e nenhum preço', async () => {
    const { quartoSecao } = (await import('../../src/data/site')) as {
      quartoSecao?: { titulo: string; moveis: { id: string; nome: string; frase: string }[] };
    };
    expect(quartoSecao, 'export quartoSecao ausente em site.ts').toBeDefined();
    expect(quartoSecao!.titulo.length).toBeGreaterThan(0);
    expect(quartoSecao!.moveis.map((m) => m.id)).toEqual(['cama', 'colchao', 'criado-mudo', 'guarda-roupa', 'tapete']);
    for (const m of quartoSecao!.moveis) {
      expect(m.nome.length).toBeGreaterThan(0);
      expect(m.frase.length).toBeGreaterThan(5);
    }
    expect(JSON.stringify(quartoSecao)).not.toMatch(/R\$|\d+[.,]\d{2}\b|reais|desconto/i);
  });
});
