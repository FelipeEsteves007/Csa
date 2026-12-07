import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, describe, expect, it, vi } from 'vitest';

// T050 — X01 desligado por padrão (SPEC CA20; constitution Art. X). Teste sobre dist/index.html, que no verify
// é sempre construído com a flag desligada: nenhum vestígio do experimento.

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const html = readFileSync(resolve(ROOT, 'dist/index.html'), 'utf8');

describe('X01 com flag desligada — dist/index.html (CA20)', () => {
  it('nenhum id="camadas", data-experimento nem data-anim="camadas"', () => {
    expect(html).not.toMatch(/id="camadas"/);
    expect(html).not.toMatch(/data-experimento/);
    expect(html).not.toMatch(/data-anim="camadas"/);
    expect(html).not.toMatch(/data-camada/);
  });

  it('nenhum <script> nem modulepreload/link do HTML inicial aponta para o código do experimento', () => {
    const refs = [...html.matchAll(/<(?:script|link)\b[^>]*(?:src|href)="([^"]+)"[^>]*>/gi)].map((m) => m[1]);
    expect(refs.filter((r) => /camadas/i.test(r))).toEqual([]);
  });

  it('o JS/CSS inline e os assets referenciados não carregam o experimento', () => {
    const inline = [...html.matchAll(/<(?:script|style)\b[^>]*>([\s\S]*?)<\/(?:script|style)>/gi)].map((m) => m[1]).join('\n');
    expect(inline).not.toMatch(/camadas|LayersBuild/i);
    const arquivos = [...html.matchAll(/(?:src|href)="(\/_astro\/[^"]+\.(?:js|css))"/gi)].map((m) => m[1]);
    for (const a of arquivos) {
      const f = resolve(ROOT, 'dist', a.replace(/^\//, ''));
      if (!existsSync(f)) continue;
      expect(readFileSync(f, 'utf8'), `${a} não deve conter o experimento`).not.toMatch(/data-camada|\[data-anim=["']?camadas/i);
    }
  });

  it('depois de #destaques vem #parceiros (nada entre eles)', () => {
    const d = html.indexOf('id="destaques"');
    const p = html.indexOf('id="parceiros"');
    expect(d).toBeGreaterThan(-1);
    expect(p).toBeGreaterThan(d);
    expect(html.slice(d, p)).not.toMatch(/<section\b[^>]*id="(?!destaques)/);
  });
});

describe('flags.experimentoCamadas (src/data/site.ts)', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
  });

  it('é false quando CM_EXPERIMENTO_CAMADAS não está definida', async () => {
    vi.stubEnv('CM_EXPERIMENTO_CAMADAS', '');
    vi.resetModules();
    const { flags } = await import('../../src/data/site');
    expect(flags.experimentoCamadas).toBe(false);
  });

  it('é true com CM_EXPERIMENTO_CAMADAS=1', async () => {
    vi.stubEnv('CM_EXPERIMENTO_CAMADAS', '1');
    vi.resetModules();
    const { flags } = await import('../../src/data/site');
    expect(flags.experimentoCamadas).toBe(true);
  });

  it('com CM_EXPERIMENTO_CAMADAS=0 continua false', async () => {
    vi.stubEnv('CM_EXPERIMENTO_CAMADAS', '0');
    vi.resetModules();
    const { flags } = await import('../../src/data/site');
    expect(flags.experimentoCamadas).toBe(false);
  });
});
