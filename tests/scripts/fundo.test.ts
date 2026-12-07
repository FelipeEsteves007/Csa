import { describe, expect, it } from 'vitest';

// T043 — Transições de fundo entre seções (SPEC CA12; design §2.2). Lógica PURA de src/scripts/motion.ts.
//   - 'fundo' é um tipo de animação: roda em completo e móvel, nunca em reduzido;
//   - cores de fundo válidas: pessego, creme, marrom;
//   - camadas empilhadas (pêssego embaixo, creme no meio, marrom em cima): só opacidade.
// Import dinâmico: cada teste falha sozinho enquanto o export não existir.

type Modo = 'reduzido' | 'movel' | 'completo';
type CorFundo = 'pessego' | 'creme' | 'marrom';

type MotionModule = {
  TIPOS_ANIMACAO: readonly string[];
  animacaoAtiva: (modo: Modo, tipo: string) => boolean;
  CORES_FUNDO: readonly string[];
  ehCorFundo: (valor: string) => boolean;
  opacidadesFundo: (cor: CorFundo) => Record<CorFundo, number>;
};

async function carregar(): Promise<Partial<MotionModule>> {
  return (await import('../../src/scripts/motion.ts')) as Partial<MotionModule>;
}

describe('T043 — tipo de animação "fundo"', () => {
  it('TIPOS_ANIMACAO inclui "fundo" e mantém os anteriores', async () => {
    const { TIPOS_ANIMACAO } = await carregar();
    expect(TIPOS_ANIMACAO).toEqual(expect.arrayContaining(['reveal-lines', 'stagger', 'parallax', 'horizontal', 'fundo']));
  });

  it('ativa em completo e móvel; desligada em reduzido', async () => {
    const { animacaoAtiva } = await carregar();
    expect(animacaoAtiva!('completo', 'fundo')).toBe(true);
    expect(animacaoAtiva!('movel', 'fundo')).toBe(true);
    expect(animacaoAtiva!('reduzido', 'fundo')).toBe(false);
  });

  it('os outros tipos mantêm o comportamento atual', async () => {
    const { animacaoAtiva } = await carregar();
    expect(animacaoAtiva!('completo', 'parallax')).toBe(true);
    expect(animacaoAtiva!('movel', 'parallax')).toBe(false);
    expect(animacaoAtiva!('completo', 'horizontal')).toBe(true);
    expect(animacaoAtiva!('movel', 'horizontal')).toBe(false);
    expect(animacaoAtiva!('movel', 'stagger')).toBe(true);
    expect(animacaoAtiva!('reduzido', 'reveal-lines')).toBe(false);
    expect(animacaoAtiva!('completo', 'inexistente')).toBe(false);
  });
});

describe('T043 — CORES_FUNDO e ehCorFundo', () => {
  it('CORES_FUNDO é pessego, creme, marrom (nessa ordem)', async () => {
    const { CORES_FUNDO } = await carregar();
    expect(CORES_FUNDO).toEqual(['pessego', 'creme', 'marrom']);
  });

  it('aceita as três cores', async () => {
    const { ehCorFundo } = await carregar();
    for (const c of ['pessego', 'creme', 'marrom']) expect(ehCorFundo!(c), c).toBe(true);
  });

  it('rejeita vazio, cor desconhecida e variação de caixa', async () => {
    const { ehCorFundo } = await carregar();
    for (const c of ['', 'laranja', 'Creme', 'MARROM', ' pessego', 'pêssego', 'branco']) expect(ehCorFundo!(c), JSON.stringify(c)).toBe(false);
  });
});

describe('T043 — opacidadesFundo (camadas empilhadas)', () => {
  it('pessego: só a base', async () => {
    const { opacidadesFundo } = await carregar();
    expect(opacidadesFundo!('pessego')).toEqual({ pessego: 1, creme: 0, marrom: 0 });
  });

  it('creme: base + creme', async () => {
    const { opacidadesFundo } = await carregar();
    expect(opacidadesFundo!('creme')).toEqual({ pessego: 1, creme: 1, marrom: 0 });
  });

  it('marrom: base + marrom (creme some)', async () => {
    const { opacidadesFundo } = await carregar();
    expect(opacidadesFundo!('marrom')).toEqual({ pessego: 1, creme: 0, marrom: 1 });
  });

  it('pêssego é sempre 1 e os valores ficam entre 0 e 1', async () => {
    const { opacidadesFundo, CORES_FUNDO } = await carregar();
    for (const c of CORES_FUNDO as CorFundo[]) {
      const o = opacidadesFundo!(c);
      expect(o.pessego, c).toBe(1);
      for (const v of Object.values(o)) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
      }
    }
  });
});
