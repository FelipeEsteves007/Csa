import { describe, expect, it } from 'vitest';

// T050 — X01 "montagem em camadas" (tasks.md T050; SPEC X01/CA20). Lógica pura de src/scripts/camadas.ts.
// Contrato: formatarContador(indice, total) -> 'NN / MM' (2 dígitos); camadaAtiva(progresso, total) -> índice 1-based,
// faixas iguais, progresso limitado a 0..1.

type Camadas = {
  formatarContador?: (indice: number, total: number) => string;
  camadaAtiva?: (progresso: number, total: number) => number;
};

async function carregar(): Promise<Required<Camadas>> {
  let mod: Camadas;
  try {
    mod = (await import('../../src/scripts/camadas')) as Camadas;
  } catch (e) {
    throw new Error(`src/scripts/camadas.ts ainda não existe ou não carrega: ${(e as Error).message}`);
  }
  expect(mod.formatarContador, 'export formatarContador ausente').toBeTypeOf('function');
  expect(mod.camadaAtiva, 'export camadaAtiva ausente').toBeTypeOf('function');
  return mod as Required<Camadas>;
}

describe('formatarContador', () => {
  it('formata com dois dígitos e " / "', async () => {
    const { formatarContador } = await carregar();
    expect(formatarContador(1, 5)).toBe('01 / 05');
    expect(formatarContador(5, 5)).toBe('05 / 05');
    expect(formatarContador(3, 5)).toBe('03 / 05');
  });

  it('não corta números de dois dígitos e não fixa o total', async () => {
    const { formatarContador } = await carregar();
    expect(formatarContador(10, 12)).toBe('10 / 12');
    expect(formatarContador(1, 3)).toBe('01 / 03');
  });
});

describe('camadaAtiva', () => {
  it('progresso 0 -> primeira camada; 1 -> última', async () => {
    const { camadaAtiva } = await carregar();
    expect(camadaAtiva(0, 5)).toBe(1);
    expect(camadaAtiva(1, 5)).toBe(5);
  });

  it('divide em faixas iguais (total 5)', async () => {
    const { camadaAtiva } = await carregar();
    expect(camadaAtiva(0.19, 5)).toBe(1);
    expect(camadaAtiva(0.2, 5)).toBe(2);
    expect(camadaAtiva(0.39, 5)).toBe(2);
    expect(camadaAtiva(0.4, 5)).toBe(3);
    expect(camadaAtiva(0.6, 5)).toBe(4);
    expect(camadaAtiva(0.8, 5)).toBe(5);
    expect(camadaAtiva(0.99, 5)).toBe(5);
  });

  it('limita progresso fora de 0..1', async () => {
    const { camadaAtiva } = await carregar();
    expect(camadaAtiva(-0.5, 5)).toBe(1);
    expect(camadaAtiva(7, 5)).toBe(5);
  });

  it('respeita outros totais', async () => {
    const { camadaAtiva } = await carregar();
    expect(camadaAtiva(0.49, 2)).toBe(1);
    expect(camadaAtiva(0.5, 2)).toBe(2);
    expect(camadaAtiva(0.5, 4)).toBe(3);
    expect(camadaAtiva(1, 1)).toBe(1);
  });

  it('é monótona e sempre entre 1 e total', async () => {
    const { camadaAtiva } = await carregar();
    let anterior = 1;
    for (let i = 0; i <= 100; i++) {
      const c = camadaAtiva(i / 100, 5);
      expect(c).toBeGreaterThanOrEqual(anterior);
      expect(c).toBeLessThanOrEqual(5);
      anterior = c;
    }
  });
});
