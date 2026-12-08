import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// T083 — Lógica pura da maquete do frete (src/scripts/frete-3d.ts). Tasks.md T083; DA-22, DA-9.
//
// INTERFACE ESPERADA (sem tocar em DOM/three no topo do módulo, para rodar em Node):
//
//   /** Progresso do trecho preso (0..1) -> fases da maquete, cada uma 0..1, monotônicas (nunca diminuem com o progresso):
//    *   van        = quanto da viagem a van já fez (0 = saindo da loja, 1 = parada em frente à casa);
//    *   montagem   = quanto do móvel já está montado (só começa quando a van chegou: van === 1 sempre que montagem > 0);
//    *   luminaria  = acendimento/entrada da luminária, POR ÚLTIMO (só começa quando montagem === 1).
//    *  Fora de 0..1 é limitado; NaN -> tudo 0. progresso 0 -> {0,0,0}; progresso 1 -> {1,1,1}. */
//   export function fasesDoFrete(progresso: number): { van: number; montagem: number; luminaria: number };
//
//   /** Mesma assinatura da T082 (iniciarQuarto3d): decide o modo com `decidirModo`/`celularFraco` de './quarto-3d'
//    *  (NÃO duplicar a regra), grava data-frete-modo na seção e devolve a limpeza. */
//   export function iniciarFrete3d(secao: HTMLElement, modoMotion: unknown, gsap: unknown, ScrollTrigger: unknown): () => void;
//
// Restrições de código: Three só por `import('three')` dinâmico (mesmo especificador da T082 => mesmo chunk);
// nenhum import estático do three (exceto `import type`); reaproveita decidirModo/celularFraco de ./quarto-3d.

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const ARQUIVO = resolve(ROOT, 'src/scripts/frete-3d.ts');

type Fases = { van: number; montagem: number; luminaria: number };
type Modulo = {
  fasesDoFrete?: (p: number) => Fases;
  iniciarFrete3d?: unknown;
};

let mod: Modulo = {};
try {
  mod = (await import('../../src/scripts/frete-3d')) as Modulo;
} catch {
  mod = {};
}

function fases(p: number): Fases {
  expect(typeof mod.fasesDoFrete, 'src/scripts/frete-3d.ts deve exportar fasesDoFrete').toBe('function');
  return mod.fasesDoFrete!(p);
}

describe('T083 — fasesDoFrete', () => {
  it('extremos: 0 -> tudo 0; 1 -> tudo 1', () => {
    expect(fases(0)).toEqual({ van: 0, montagem: 0, luminaria: 0 });
    expect(fases(1)).toEqual({ van: 1, montagem: 1, luminaria: 1 });
  });

  it('limita fora de 0..1 e trata NaN como 0', () => {
    expect(fases(-3)).toEqual({ van: 0, montagem: 0, luminaria: 0 });
    expect(fases(7)).toEqual({ van: 1, montagem: 1, luminaria: 1 });
    expect(fases(Number.NaN)).toEqual({ van: 0, montagem: 0, luminaria: 0 });
  });

  it('todas as fases ficam entre 0 e 1 e nunca diminuem quando o progresso aumenta', () => {
    let anterior = fases(0);
    for (let i = 1; i <= 200; i++) {
      const f = fases(i / 200);
      for (const k of ['van', 'montagem', 'luminaria'] as const) {
        expect(f[k], `${k} em ${i / 200}`).toBeGreaterThanOrEqual(0);
        expect(f[k], `${k} em ${i / 200}`).toBeLessThanOrEqual(1);
        expect(f[k], `${k} diminuiu em ${i / 200}`).toBeGreaterThanOrEqual(anterior[k]);
      }
      anterior = f;
    }
  });

  it('a van já está em movimento logo no início e a cena não está pronta no meio do caminho', () => {
    expect(fases(0.05).van).toBeGreaterThan(0);
    expect(fases(0.05).van).toBeLessThan(1);
    expect(fases(0.5).luminaria, 'luminária ainda não acesa na metade').toBeLessThan(1);
  });

  it('ordem: a montagem só começa com a van parada (van === 1) e a luminária só começa com o móvel montado (montagem === 1)', () => {
    for (let i = 0; i <= 400; i++) {
      const f = fases(i / 400);
      if (f.montagem > 0) expect(f.van, `montagem começou antes da van chegar em ${i / 400}`).toBe(1);
      if (f.luminaria > 0) expect(f.montagem, `luminária antes do móvel montado em ${i / 400}`).toBe(1);
    }
  });

  it('a luminária é a última: perto do fim o móvel já está montado e só a luminária ainda anda', () => {
    const quaseFim = fases(0.97);
    expect(quaseFim.montagem, 'móvel montado antes do fim').toBe(1);
    expect(quaseFim.luminaria, 'luminária ainda em andamento perto do fim').toBeLessThan(1);
  });
});

describe('T083 — frete-3d.ts: código', () => {
  const fonte = (): string => {
    expect(existsSync(ARQUIVO), 'src/scripts/frete-3d.ts ausente').toBe(true);
    return readFileSync(ARQUIVO, 'utf8');
  };

  it('exporta iniciarFrete3d (função)', () => {
    expect(typeof mod.iniciarFrete3d, 'iniciarFrete3d ausente').toBe('function');
  });

  it('reaproveita decidirModo de ./quarto-3d e não redefine a regra', () => {
    const f = fonte();
    expect(f).toMatch(/from\s+['"]\.\/quarto-3d['"]/);
    expect(f).toMatch(/\bdecidirModo\b/);
    expect(f, 'regra de modo duplicada').not.toMatch(/function\s+(decidirModo|celularFraco)\b/);
  });

  it("o Three entra só por import('three') dinâmico (compartilhado com a abertura)", () => {
    const f = fonte();
    expect(f).toMatch(/import\(\s*['"]three['"]\s*\)|import\(\s*['"]\.\/[^'"]*cena[^'"]*['"]\s*\)/);
    expect(f).not.toMatch(/^\s*import\s+(?!type\b)[^'"\n]*from\s+['"]three(\/[^'"]*)?['"]/m);
    expect(f).not.toMatch(/^\s*import\s+['"]three['"]/m);
  });

  it('grava data-frete-modo na seção e não toca em DOM no topo do módulo', () => {
    const f = fonte();
    expect(f).toMatch(/data-frete-modo|dataset\.freteModo/);
    expect(f).not.toMatch(/^(?:document|window)\./m);
  });
});
