import { describe, expect, it } from 'vitest';

// T053 — X01 "quarto se montando" (tasks.md T053; SPEC CA20). Lógica pura de src/scripts/quarto.ts.
// CONTRATO:
//   MOVEIS: readonly string[] = ['cama','colchao','criado-mudo','guarda-roupa','tapete']  (ordem de montagem)
//   movelAtivo(progresso, total): quantos móveis já estão montados, inteiro 0..total.
//     progresso limitado a 0..1; faixas iguais de (total+1) partes: 0 = quarto vazio, total = completo.
//     (total 5: [0,1/6)->0, [1/6,2/6)->1 ... [5/6,1]->5). total <= 0 -> 0.
//   etapaDaSecao(id): quantos móveis estão montados enquanto a seção `id` domina a tela; null se o id é desconhecido.
//     inicio 0 · sobre 1 (cama) · destaques 2 (colchão) · parceiros 3 (criado-mudo) · pagamento 4 (guarda-roupa)
//     depoimentos 5 (tapete/quadro, luminária acesa = completo) · lojas 5 (cobre como cortina; quarto já completo).

type Quarto = {
  MOVEIS?: readonly string[];
  movelAtivo?: (progresso: number, total: number) => number;
  etapaDaSecao?: (id: string) => number | null;
};

async function carregar(): Promise<Required<Quarto>> {
  let mod: Quarto;
  try {
    mod = (await import('../../src/scripts/quarto')) as Quarto;
  } catch (e) {
    throw new Error(`src/scripts/quarto.ts ainda não existe ou não carrega: ${(e as Error).message}`);
  }
  expect(mod.MOVEIS, 'export MOVEIS ausente').toBeDefined();
  expect(mod.movelAtivo, 'export movelAtivo ausente').toBeTypeOf('function');
  expect(mod.etapaDaSecao, 'export etapaDaSecao ausente').toBeTypeOf('function');
  return mod as Required<Quarto>;
}

describe('MOVEIS', () => {
  it('lista a ordem de montagem do quarto', async () => {
    const { MOVEIS } = await carregar();
    expect([...MOVEIS]).toEqual(['cama', 'colchao', 'criado-mudo', 'guarda-roupa', 'tapete']);
  });
});

describe('movelAtivo', () => {
  it('progresso 0 -> vazio (0); 1 -> completo (total)', async () => {
    const { movelAtivo } = await carregar();
    expect(movelAtivo(0, 5)).toBe(0);
    expect(movelAtivo(1, 5)).toBe(5);
  });

  it('divide em faixas iguais (total 5)', async () => {
    const { movelAtivo } = await carregar();
    expect(movelAtivo(0.16, 5)).toBe(0);
    expect(movelAtivo(0.17, 5)).toBe(1);
    expect(movelAtivo(0.33, 5)).toBe(1);
    expect(movelAtivo(0.34, 5)).toBe(2);
    expect(movelAtivo(0.5, 5)).toBe(3);
    expect(movelAtivo(0.67, 5)).toBe(4);
    expect(movelAtivo(0.83, 5)).toBe(4);
    expect(movelAtivo(0.84, 5)).toBe(5);
    expect(movelAtivo(0.99, 5)).toBe(5);
  });

  it('limita progresso fora de 0..1', async () => {
    const { movelAtivo } = await carregar();
    expect(movelAtivo(-3, 5)).toBe(0);
    expect(movelAtivo(9, 5)).toBe(5);
  });

  it('respeita outros totais e total inválido', async () => {
    const { movelAtivo } = await carregar();
    expect(movelAtivo(0.49, 1)).toBe(0);
    expect(movelAtivo(0.5, 1)).toBe(1);
    expect(movelAtivo(1, 3)).toBe(3);
    expect(movelAtivo(0.5, 0)).toBe(0);
    expect(movelAtivo(0.5, -2)).toBe(0);
  });

  it('é monótona e sempre entre 0 e total', async () => {
    const { movelAtivo } = await carregar();
    let anterior = 0;
    for (let i = 0; i <= 100; i++) {
      const m = movelAtivo(i / 100, 5);
      expect(m).toBeGreaterThanOrEqual(anterior);
      expect(m).toBeLessThanOrEqual(5);
      expect(Number.isInteger(m)).toBe(true);
      anterior = m;
    }
  });
});

describe('etapaDaSecao', () => {
  it('mapeia cada seção ao número de móveis montados', async () => {
    const { etapaDaSecao } = await carregar();
    expect(etapaDaSecao('inicio')).toBe(0);
    expect(etapaDaSecao('sobre')).toBe(1);
    expect(etapaDaSecao('destaques')).toBe(2);
    expect(etapaDaSecao('parceiros')).toBe(3);
    expect(etapaDaSecao('pagamento')).toBe(4);
    expect(etapaDaSecao('depoimentos')).toBe(5);
  });

  it('lojas (cortina) mantém o quarto completo', async () => {
    const { etapaDaSecao } = await carregar();
    expect(etapaDaSecao('lojas')).toBe(5);
  });

  it('id desconhecido -> null', async () => {
    const { etapaDaSecao } = await carregar();
    expect(etapaDaSecao('nao-existe')).toBeNull();
    expect(etapaDaSecao('')).toBeNull();
  });

  it('nunca passa do número de móveis', async () => {
    const { etapaDaSecao, MOVEIS } = await carregar();
    for (const id of ['inicio', 'sobre', 'destaques', 'parceiros', 'pagamento', 'depoimentos', 'lojas']) {
      expect(etapaDaSecao(id)!).toBeLessThanOrEqual(MOVEIS.length);
    }
  });
});
