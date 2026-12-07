import { describe, expect, it } from 'vitest';

// T043 — Transições de fundo entre seções (SPEC CA12; design §2.2). Lógica PURA de src/scripts/motion.ts.
//   - 'fundo' é um tipo de animação: roda em completo e móvel, nunca em reduzido;
//   - T081 (DA-22, paleta nova): o palco mistura só os fundos claros linho (base) e papel; seções escuras
//     (cacau) e o Hero (pessego, até a T082) ficam fora da mistura, com fundo próprio;
//   - camadas empilhadas (linho embaixo, papel em cima): só opacidade.
// Import dinâmico: cada teste falha sozinho enquanto o export não existir.

type Modo = 'reduzido' | 'movel' | 'completo';
type CorFundo = 'linho' | 'papel' | 'cacau' | 'pessego';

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
  it('T081: CORES_FUNDO = linho, papel (nessa ordem: base primeiro)', async () => {
    const { CORES_FUNDO } = await carregar();
    expect([...CORES_FUNDO!]).toEqual(['linho', 'papel']);
  });

  it('aceita linho e papel', async () => {
    const { ehCorFundo } = await carregar();
    for (const c of ['linho', 'papel']) expect(ehCorFundo!(c), c).toBe(true);
  });

  it('rejeita vazio, cor desconhecida, cor escura/fora da mistura e variação de caixa', async () => {
    const { ehCorFundo } = await carregar();
    for (const c of ['', 'laranja', 'Linho', 'PAPEL', ' linho', 'cacau', 'cafe', 'marrom', 'pessego', 'creme', 'branco'])
      expect(ehCorFundo!(c), JSON.stringify(c)).toBe(false);
  });
});

// Correção pós-T043 (mantida na T081): o palco só alterna entre fundos CLAROS. Seção escura (cacau) tem fundo
// sólido próprio e entra como cortina; nenhuma camada escura existe no palco.
describe('T043 — opacidadesFundo (camadas empilhadas, só fundos claros)', () => {
  const ESCURAS = ['cacau', 'cafe', 'marrom'];
  const escura = (o: Record<string, number>): number => ESCURAS.reduce((soma, c) => soma + (o[c] ?? 0), 0);

  it('linho: só a base', async () => {
    const { opacidadesFundo } = await carregar();
    const o = opacidadesFundo!('linho');
    expect(o.linho).toBe(1);
    expect(o.papel).toBe(0);
    expect(escura(o)).toBe(0);
  });

  it('papel: base + papel', async () => {
    const { opacidadesFundo } = await carregar();
    const o = opacidadesFundo!('papel');
    expect(o.linho).toBe(1);
    expect(o.papel).toBe(1);
    expect(escura(o)).toBe(0);
  });

  it('seção escura (cacau) não entra na mistura do palco: o resultado não tem nada visível além de linho/papel', async () => {
    const { opacidadesFundo } = await carregar();
    const o = opacidadesFundo!('cacau');
    expect(o.linho).toBe(1);
    expect(o.papel).toBeGreaterThanOrEqual(0);
    expect(o.papel).toBeLessThanOrEqual(1);
    expect(escura(o)).toBe(0);
  });

  it('linho é sempre 1 e os valores ficam entre 0 e 1', async () => {
    const { opacidadesFundo, CORES_FUNDO } = await carregar();
    for (const c of CORES_FUNDO as CorFundo[]) {
      const o = opacidadesFundo!(c);
      expect(o.linho, c).toBe(1);
      expect(escura(o), c).toBe(0);
      for (const v of Object.values(o)) {
        expect(v).toBeGreaterThanOrEqual(0);
        expect(v).toBeLessThanOrEqual(1);
      }
    }
  });
});
