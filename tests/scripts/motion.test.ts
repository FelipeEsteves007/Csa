import { describe, expect, it } from 'vitest';

// T040 — Inicialização de motion com degradação (SPEC CA15 e CA12; specs/design.md §2.3).
// Funções PURAS de src/scripts/motion.ts (sem DOM): decidem o modo e quais recursos ficam ligados.
//   - reduzido (prefers-reduced-motion) vence sempre: nada de Lenis, pin, horizontal nem entrada;
//   - móvel (largura < 768 = 48rem, mesmo corte do menu): Lenis e entradas, sem pin/horizontal;
//   - completo: tudo ligado.
// Import dinâmico: enquanto o arquivo não existir, cada teste falha com "Failed to load url" /
// "Cannot find module" em vez de derrubar o arquivo inteiro.

type Modo = 'reduzido' | 'movel' | 'completo';
type Recursos = { lenis: boolean; pin: boolean; horizontal: boolean; entradas: boolean };

type MotionModule = {
  BREAKPOINT_MOVEL_PX: number;
  decidirModoMotion: (entrada: { reduzido: boolean; largura: number }) => Modo;
  recursosDoModo: (modo: Modo) => Recursos;
};

async function carregar(): Promise<MotionModule> {
  const mod = (await import('../../src/scripts/motion.ts')) as Partial<MotionModule>;
  expect(typeof mod.decidirModoMotion, 'export `decidirModoMotion` ausente').toBe('function');
  expect(typeof mod.recursosDoModo, 'export `recursosDoModo` ausente').toBe('function');
  return mod as MotionModule;
}

describe('T040 — BREAKPOINT_MOVEL_PX', () => {
  it('vale 768 (48rem, o mesmo corte do menu)', async () => {
    const mod = (await import('../../src/scripts/motion.ts')) as Partial<MotionModule>;
    expect(mod.BREAKPOINT_MOVEL_PX).toBe(768);
  });
});

describe('T040 — decidirModoMotion', () => {
  it('largura 767 sem reduzido -> movel', async () => {
    const { decidirModoMotion } = await carregar();
    expect(decidirModoMotion({ reduzido: false, largura: 767 })).toBe('movel');
  });

  it('largura 768 sem reduzido -> completo (o corte é "< 768")', async () => {
    const { decidirModoMotion } = await carregar();
    expect(decidirModoMotion({ reduzido: false, largura: 768 })).toBe('completo');
  });

  it('larguras típicas: 360 e 412 -> movel; 1024 e 1920 -> completo', async () => {
    const { decidirModoMotion } = await carregar();
    expect(decidirModoMotion({ reduzido: false, largura: 360 })).toBe('movel');
    expect(decidirModoMotion({ reduzido: false, largura: 412 })).toBe('movel');
    expect(decidirModoMotion({ reduzido: false, largura: 1024 })).toBe('completo');
    expect(decidirModoMotion({ reduzido: false, largura: 1920 })).toBe('completo');
  });

  it('reduzido vence com largura grande', async () => {
    const { decidirModoMotion } = await carregar();
    expect(decidirModoMotion({ reduzido: true, largura: 1920 })).toBe('reduzido');
  });

  it('reduzido vence com largura de celular e no limite 768', async () => {
    const { decidirModoMotion } = await carregar();
    expect(decidirModoMotion({ reduzido: true, largura: 360 })).toBe('reduzido');
    expect(decidirModoMotion({ reduzido: true, largura: 767 })).toBe('reduzido');
    expect(decidirModoMotion({ reduzido: true, largura: 768 })).toBe('reduzido');
  });

  it('largura 0 (janela ainda sem medida) não quebra e cai em movel', async () => {
    const { decidirModoMotion } = await carregar();
    expect(decidirModoMotion({ reduzido: false, largura: 0 })).toBe('movel');
  });
});

describe('T040 — recursosDoModo', () => {
  it('reduzido: tudo desligado (conteúdo estático, sem entrada)', async () => {
    const { recursosDoModo } = await carregar();
    expect(recursosDoModo('reduzido')).toEqual({ lenis: false, pin: false, horizontal: false, entradas: false });
  });

  it('movel: Lenis e entradas ligados; pin e horizontal desligados', async () => {
    const { recursosDoModo } = await carregar();
    expect(recursosDoModo('movel')).toEqual({ lenis: true, pin: false, horizontal: false, entradas: true });
  });

  it('completo: tudo ligado', async () => {
    const { recursosDoModo } = await carregar();
    expect(recursosDoModo('completo')).toEqual({ lenis: true, pin: true, horizontal: true, entradas: true });
  });

  it('integração: reduzido nunca liga Lenis/pin, em qualquer largura', async () => {
    const { decidirModoMotion, recursosDoModo } = await carregar();
    for (const largura of [0, 360, 767, 768, 1024, 1920]) {
      const r = recursosDoModo(decidirModoMotion({ reduzido: true, largura }));
      expect(r.lenis, `lenis em ${largura}px`).toBe(false);
      expect(r.pin, `pin em ${largura}px`).toBe(false);
    }
  });

  it('integração: abaixo de 768 sem reduzido nunca liga pin/horizontal', async () => {
    const { decidirModoMotion, recursosDoModo } = await carregar();
    for (const largura of [320, 375, 767]) {
      const r = recursosDoModo(decidirModoMotion({ reduzido: false, largura }));
      expect(r.pin, `pin em ${largura}px`).toBe(false);
      expect(r.horizontal, `horizontal em ${largura}px`).toBe(false);
    }
  });
});
