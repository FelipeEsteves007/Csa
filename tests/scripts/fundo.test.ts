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
  opacidadesFundo: (cor: CorFundo) => Record<string, number>;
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
  it('CORES_FUNDO começa por pessego, creme (nessa ordem); marrom, se existir, vem por último', async () => {
    const { CORES_FUNDO } = await carregar();
    expect([['pessego', 'creme'], ['pessego', 'creme', 'marrom']]).toContainEqual([...CORES_FUNDO!]);
  });

  it('aceita pêssego e creme', async () => {
    const { ehCorFundo } = await carregar();
    for (const c of ['pessego', 'creme']) expect(ehCorFundo!(c), c).toBe(true);
  });

  it('rejeita vazio, cor desconhecida e variação de caixa', async () => {
    const { ehCorFundo } = await carregar();
    for (const c of ['', 'laranja', 'Creme', 'MARROM', ' pessego', 'pêssego', 'branco']) expect(ehCorFundo!(c), JSON.stringify(c)).toBe(false);
  });
});

// Correção pós-T043: o palco só alterna entre fundos CLAROS. Seção marrom (Lojas) tem fundo sólido próprio
// e entra como cortina; se a camada marrom existir, nunca passa de 0. A forma fica a critério do dev.
describe('T043 — opacidadesFundo (camadas empilhadas, só fundos claros)', () => {
  const marrom = (o: Record<string, number>): number => o.marrom ?? 0;

  it('pessego: só a base', async () => {
    const { opacidadesFundo } = await carregar();
    const o = opacidadesFundo!('pessego');
    expect(o.pessego).toBe(1);
    expect(o.creme).toBe(0);
    expect(marrom(o)).toBe(0);
  });

  it('creme: base + creme', async () => {
    const { opacidadesFundo } = await carregar();
    const o = opacidadesFundo!('creme');
    expect(o.pessego).toBe(1);
    expect(o.creme).toBe(1);
    expect(marrom(o)).toBe(0);
  });

  it('a opacidade marrom é 0 (ou inexistente) para QUALQUER cor, inclusive "marrom"', async () => {
    const { opacidadesFundo } = await carregar();
    for (const c of ['pessego', 'creme', 'marrom'] as CorFundo[]) expect(marrom(opacidadesFundo!(c)), c).toBe(0);
  });

  it('seção marrom não entra na mistura do palco: o resultado não tem nada visível além de pêssego/creme', async () => {
    const { opacidadesFundo } = await carregar();
    const o = opacidadesFundo!('marrom');
    expect(o.pessego).toBe(1);
    expect(o.creme).toBeGreaterThanOrEqual(0);
    expect(o.creme).toBeLessThanOrEqual(1);
    expect(marrom(o)).toBe(0);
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

  it('misturar creme em qualquer proporção nunca produz marrom (interpolação pêssego↔creme)', async () => {
    const { opacidadesFundo } = await carregar();
    const a = opacidadesFundo!('pessego');
    const b = opacidadesFundo!('creme');
    for (let p = 0; p <= 1.0001; p += 0.1) expect(marrom({ marrom: (a.marrom ?? 0) + ((b.marrom ?? 0) - (a.marrom ?? 0)) * p })).toBe(0);
  });
});
