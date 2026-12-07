import { describe, expect, it } from 'vitest';

// T041/T042 — Revelação de títulos e entradas em cascata (SPEC CA12 e CA15; specs/design.md §2.2).
// Contrato PURO que o dev exporta de src/scripts/motion.ts (sem DOM):
//
//   export const TIPOS_ANIMACAO = ['reveal-lines', 'stagger', 'parallax'] as const;
//   export type TipoAnimacao = (typeof TIPOS_ANIMACAO)[number];
//   export function animacaoAtiva(modo: ModoMotion, tipo: string): boolean;
//
// Regras:
//   - reduzido: nada roda (conteúdo estático);
//   - movel: reveal-lines e stagger rodam; parallax NÃO (celular sem parallax);
//   - completo: os três rodam;
//   - tipo desconhecido (inclusive vazio): nunca roda, em nenhum modo, e não lança.

type Modo = 'reduzido' | 'movel' | 'completo';
type AnimModule = {
  TIPOS_ANIMACAO: readonly string[];
  animacaoAtiva: (modo: Modo, tipo: string) => boolean;
};

async function carregar(): Promise<AnimModule> {
  const mod = (await import('../../src/scripts/motion.ts')) as Partial<AnimModule>;
  expect(Array.isArray(mod.TIPOS_ANIMACAO), 'export `TIPOS_ANIMACAO` ausente').toBe(true);
  expect(typeof mod.animacaoAtiva, 'export `animacaoAtiva` ausente').toBe('function');
  return mod as AnimModule;
}

describe('T041 — TIPOS_ANIMACAO', () => {
  it('lista exatamente fundo (T043), horizontal (T042), parallax, reveal-lines e stagger', async () => {
    const { TIPOS_ANIMACAO } = await carregar();
    expect([...TIPOS_ANIMACAO].sort()).toEqual(['fundo', 'horizontal', 'parallax', 'reveal-lines', 'stagger']);
  });
});

describe('T041 — animacaoAtiva', () => {
  it('reduzido: nenhum tipo roda', async () => {
    const { animacaoAtiva, TIPOS_ANIMACAO } = await carregar();
    for (const tipo of TIPOS_ANIMACAO) expect(animacaoAtiva('reduzido', tipo), tipo).toBe(false);
  });

  it('movel: reveal-lines e stagger rodam; parallax não', async () => {
    const { animacaoAtiva } = await carregar();
    expect(animacaoAtiva('movel', 'reveal-lines')).toBe(true);
    expect(animacaoAtiva('movel', 'stagger')).toBe(true);
    expect(animacaoAtiva('movel', 'parallax')).toBe(false);
  });

  it('T042 — horizontal: só roda no modo completo (celular e reduced-motion sem pin)', async () => {
    const { animacaoAtiva } = await carregar();
    expect(animacaoAtiva('completo', 'horizontal')).toBe(true);
    expect(animacaoAtiva('movel', 'horizontal')).toBe(false);
    expect(animacaoAtiva('reduzido', 'horizontal')).toBe(false);
  });

  it('T042 — horizontal acompanha recursosDoModo.horizontal', async () => {
    const mod = (await import('../../src/scripts/motion.ts')) as unknown as AnimModule & {
      recursosDoModo: (m: Modo) => { horizontal: boolean };
    };
    for (const modo of ['reduzido', 'movel', 'completo'] as const) {
      expect(mod.animacaoAtiva(modo, 'horizontal'), modo).toBe(mod.recursosDoModo(modo).horizontal);
    }
  });

  it('completo: todos os tipos rodam', async () => {
    const { animacaoAtiva, TIPOS_ANIMACAO } = await carregar();
    for (const tipo of TIPOS_ANIMACAO) expect(animacaoAtiva('completo', tipo), tipo).toBe(true);
  });

  it('tipo desconhecido nunca roda e não lança, em nenhum modo', async () => {
    const { animacaoAtiva } = await carregar();
    for (const modo of ['reduzido', 'movel', 'completo'] as const) {
      for (const tipo of ['', 'fade', 'pin', 'REVEAL-LINES', 'reveal-lines ', 'stagger,parallax']) {
        expect(animacaoAtiva(modo, tipo), `${modo}/"${tipo}"`).toBe(false);
      }
    }
  });

  it('coerente com recursosDoModo: sem `entradas`, nada roda', async () => {
    const mod = (await import('../../src/scripts/motion.ts')) as unknown as AnimModule & {
      recursosDoModo: (m: Modo) => { entradas: boolean };
    };
    const { animacaoAtiva, TIPOS_ANIMACAO, recursosDoModo } = mod;
    expect(typeof animacaoAtiva, 'export `animacaoAtiva` ausente').toBe('function');
    for (const modo of ['reduzido', 'movel', 'completo'] as const) {
      if (!recursosDoModo(modo).entradas) {
        for (const tipo of TIPOS_ANIMACAO) expect(animacaoAtiva(modo, tipo), `${modo}/${tipo}`).toBe(false);
      }
    }
  });
});
