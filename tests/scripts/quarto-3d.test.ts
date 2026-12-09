import { existsSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// T082 — Cena 3D do quarto (tasks.md T082; SPEC CA20; DA-22, DA-9, DA-15). Lógica pura de src/scripts/quarto-3d.ts.
//
// INTERFACE ESPERADA (o dev exporta isto de src/scripts/quarto-3d.ts, sem tocar em DOM/three no topo do módulo,
// para rodar em Node):
//
//   export type ModoCena = '3d' | 'estatico';
//
//   export type SinaisCelular = { deviceMemory?: number; hardwareConcurrency?: number; saveData?: boolean };
//
//   /** true se o aparelho é fraco: deviceMemory <= 2 (GB) OU hardwareConcurrency <= 2 OU saveData === true.
//    *  Campo ausente/undefined = sem informação = NÃO conta como fraco (Safari/Firefox não expõem deviceMemory). */
//   export function celularFraco(sinais: SinaisCelular): boolean;
//
//   /** '3d' só quando TEM WebGL, NÃO reduz movimento e NÃO é celular fraco. Qualquer outro caso: 'estatico'. */
//   export function decidirModo(entrada: { temWebGL: boolean; reduzMovimento: boolean; celularFraco: boolean }): ModoCena;
//
//   /** Progresso do trecho preso (0..1) -> índice da etapa (0..total-1), em faixas iguais.
//    *  Fora de 0..1 é limitado; NaN -> 0; total <= 0 -> 0. progresso 1 -> total-1 (nunca total). */
//   export function etapaDoProgresso(progresso: number, total: number): number;
//
// Restrições de código verificadas aqui: three entra só por `import('three')` (dinâmico); nenhum `import ... from 'three'`
// estático (exceto `import type`), para o Three nunca ir no JS inicial (DA-22, tasks.md Fase 8).

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const ARQUIVO = resolve(ROOT, 'src/scripts/quarto-3d.ts');

type Modulo = {
  celularFraco?: (s: { deviceMemory?: number; hardwareConcurrency?: number; saveData?: boolean }) => boolean;
  decidirModo?: (e: { temWebGL: boolean; reduzMovimento: boolean; celularFraco: boolean }) => '3d' | 'estatico';
  etapaDoProgresso?: (progresso: number, total: number) => number;
  areaLivreQuarto?: (e: {
    largura: number;
    altura: number;
    textoDireita: number;
    topoHeader: number;
    topoPalavra?: number;
  }) => {
    x0: number;
    x1: number;
    y0: number;
    y1: number;
  };
  limitarRotuloNaTela?: (e: {
    x: number;
    larguraTela: number;
    margemDireita?: number;
    larguraMinima?: number;
  }) => {
    x: number;
    larguraMaxima: number;
  };
};

type ModuloBase = Required<Omit<Modulo, 'limitarRotuloNaTela'>> & Pick<Modulo, 'limitarRotuloNaTela'>;

async function carregar(): Promise<ModuloBase> {
  let mod: Modulo;
  try {
    mod = (await import('../../src/scripts/quarto-3d')) as Modulo;
  } catch (e) {
    throw new Error(`src/scripts/quarto-3d.ts ainda não existe ou não carrega: ${(e as Error).message}`);
  }
  expect(mod.celularFraco, 'export celularFraco ausente').toBeTypeOf('function');
  expect(mod.decidirModo, 'export decidirModo ausente').toBeTypeOf('function');
  expect(mod.etapaDoProgresso, 'export etapaDoProgresso ausente').toBeTypeOf('function');
  expect(mod.areaLivreQuarto, 'export areaLivreQuarto ausente').toBeTypeOf('function');
  return mod as ModuloBase;
}

describe('T082 — decidirModo (3D só quando tudo permite)', () => {
  it('WebGL + movimento normal + aparelho bom -> 3d', async () => {
    const { decidirModo } = await carregar();
    expect(decidirModo({ temWebGL: true, reduzMovimento: false, celularFraco: false })).toBe('3d');
  });

  it('sem WebGL -> estatico', async () => {
    const { decidirModo } = await carregar();
    expect(decidirModo({ temWebGL: false, reduzMovimento: false, celularFraco: false })).toBe('estatico');
  });

  it('com "reduzir movimento" -> estatico (mesmo com WebGL e aparelho bom)', async () => {
    const { decidirModo } = await carregar();
    expect(decidirModo({ temWebGL: true, reduzMovimento: true, celularFraco: false })).toBe('estatico');
  });

  it('celular fraco -> estatico (mesmo com WebGL)', async () => {
    const { decidirModo } = await carregar();
    expect(decidirModo({ temWebGL: true, reduzMovimento: false, celularFraco: true })).toBe('estatico');
  });

  it('todas as combinações: só uma resulta em 3d', async () => {
    const { decidirModo } = await carregar();
    const bool = [true, false];
    const em3d: string[] = [];
    for (const temWebGL of bool)
      for (const reduzMovimento of bool)
        for (const fraco of bool) {
          const modo = decidirModo({ temWebGL, reduzMovimento, celularFraco: fraco });
          expect(['3d', 'estatico']).toContain(modo);
          if (modo === '3d') em3d.push(JSON.stringify({ temWebGL, reduzMovimento, fraco }));
        }
    expect(em3d).toEqual([JSON.stringify({ temWebGL: true, reduzMovimento: false, fraco: false })]);
  });
});

describe('T082 — celularFraco (deviceMemory / hardwareConcurrency / saveData)', () => {
  it('memória baixa (1 ou 2 GB) é fraco; memória alta não', async () => {
    const { celularFraco } = await carregar();
    expect(celularFraco({ deviceMemory: 1 })).toBe(true);
    expect(celularFraco({ deviceMemory: 2 })).toBe(true);
    expect(celularFraco({ deviceMemory: 8 })).toBe(false);
  });

  it('poucos núcleos (1 ou 2) é fraco; muitos não', async () => {
    const { celularFraco } = await carregar();
    expect(celularFraco({ hardwareConcurrency: 1 })).toBe(true);
    expect(celularFraco({ hardwareConcurrency: 2 })).toBe(true);
    expect(celularFraco({ hardwareConcurrency: 8 })).toBe(false);
  });

  it('economia de dados (saveData) é fraco', async () => {
    const { celularFraco } = await carregar();
    expect(celularFraco({ saveData: true })).toBe(true);
    expect(celularFraco({ saveData: false })).toBe(false);
  });

  it('sem nenhuma informação (Safari/Firefox) não conta como fraco', async () => {
    const { celularFraco } = await carregar();
    expect(celularFraco({})).toBe(false);
    expect(celularFraco({ deviceMemory: undefined, hardwareConcurrency: undefined, saveData: undefined })).toBe(false);
  });

  it('um único sinal ruim basta, mesmo com os outros bons', async () => {
    const { celularFraco } = await carregar();
    expect(celularFraco({ deviceMemory: 8, hardwareConcurrency: 8, saveData: true })).toBe(true);
    expect(celularFraco({ deviceMemory: 1, hardwareConcurrency: 8, saveData: false })).toBe(true);
    expect(celularFraco({ deviceMemory: 8, hardwareConcurrency: 2 })).toBe(true);
    expect(celularFraco({ deviceMemory: 8, hardwareConcurrency: 8, saveData: false })).toBe(false);
  });
});

describe('T082 — etapaDoProgresso (progresso 0..1 -> etapa)', () => {
  it('0 -> primeira etapa; 1 -> última (total-1, nunca total)', async () => {
    const { etapaDoProgresso } = await carregar();
    expect(etapaDoProgresso(0, 6)).toBe(0);
    expect(etapaDoProgresso(1, 6)).toBe(5);
  });

  it('divide em faixas iguais (total 6)', async () => {
    const { etapaDoProgresso } = await carregar();
    expect(etapaDoProgresso(0.16, 6)).toBe(0);
    expect(etapaDoProgresso(0.17, 6)).toBe(1);
    expect(etapaDoProgresso(0.32, 6)).toBe(1);
    expect(etapaDoProgresso(0.34, 6)).toBe(2);
    expect(etapaDoProgresso(0.5, 6)).toBe(3);
    expect(etapaDoProgresso(0.67, 6)).toBe(4);
    expect(etapaDoProgresso(0.84, 6)).toBe(5);
    expect(etapaDoProgresso(0.99, 6)).toBe(5);
  });

  it('limita progresso fora de 0..1 e trata NaN', async () => {
    const { etapaDoProgresso } = await carregar();
    expect(etapaDoProgresso(-4, 6)).toBe(0);
    expect(etapaDoProgresso(7, 6)).toBe(5);
    expect(etapaDoProgresso(Number.NaN, 6)).toBe(0);
  });

  it('total inválido -> 0; total 1 -> sempre 0', async () => {
    const { etapaDoProgresso } = await carregar();
    expect(etapaDoProgresso(0.5, 0)).toBe(0);
    expect(etapaDoProgresso(0.5, -3)).toBe(0);
    expect(etapaDoProgresso(0.99, 1)).toBe(0);
  });

  it('é monótona, inteira e sempre dentro de 0..total-1', async () => {
    const { etapaDoProgresso } = await carregar();
    let anterior = 0;
    for (let i = 0; i <= 200; i++) {
      const e = etapaDoProgresso(i / 200, 6);
      expect(Number.isInteger(e)).toBe(true);
      expect(e).toBeGreaterThanOrEqual(anterior);
      expect(e).toBeLessThanOrEqual(5);
      anterior = e;
    }
    expect(anterior).toBe(5);
  });
});

describe('T082 — quarto-3d.ts: three só por import() dinâmico', () => {
  function fonte(): string {
    expect(existsSync(ARQUIVO), 'src/scripts/quarto-3d.ts ausente').toBe(true);
    return readFileSync(ARQUIVO, 'utf8');
  }

  it('carrega o three com import(\'three\')', () => {
    expect(fonte()).toMatch(/import\(\s*['"]three['"]\s*\)/);
  });

  it('não há import estático de three (só `import type` é permitido)', () => {
    const f = fonte();
    expect(f, 'import estático de "three" vai para o JS inicial').not.toMatch(
      /^\s*import\s+(?!type\b)[^;(]*?from\s*['"]three(?:\/[^'"]*)?['"]/m,
    );
    expect(f, 'import de efeito colateral de "three"').not.toMatch(/^\s*import\s*['"]three/m);
    expect(f, 'require de "three"').not.toMatch(/require\(\s*['"]three/);
  });

  it('o módulo carrega em Node sem DOM (nada de window/document no topo)', async () => {
    await expect(carregar()).resolves.toBeDefined();
  });
});

describe('T087 — areaLivreQuarto (reserva a coluna do texto de 1024 a 1920 px)', () => {
  it.each([
    [1024, 768, 369, 72],
    [1280, 800, 435, 72],
    [1440, 900, 440, 72],
    [1920, 1080, 440, 72],
  ])('em %ix%i, a área livre começa à direita da coluna do texto (%i px) com folga e cabe na tela', async (largura, altura, textoDireita, topoHeader) => {
    const { areaLivreQuarto } = await carregar();
    const a = areaLivreQuarto({ largura, altura, textoDireita, topoHeader });
    expect(a.x0, 'área 3D não pode invadir a coluna do texto').toBeGreaterThanOrEqual(textoDireita + 20);
    expect(a.x1).toBeLessThan(largura);
    expect(a.x1 - a.x0, 'deve sobrar espaço real para a cena 3D').toBeGreaterThan(largura * 0.45);
    expect(a.y0).toBeGreaterThanOrEqual(topoHeader);
    expect(a.y1).toBeLessThan(altura);
    expect(a.y1 - a.y0).toBeGreaterThan(altura * 0.55);
  });

  it('no celular (< 768 px), usa a largura da tela com margens laterais', async () => {
    const { areaLivreQuarto } = await carregar();
    const a = areaLivreQuarto({ largura: 360, altura: 800, textoDireita: 344, topoHeader: 72 });
    expect(a.x0).toBeGreaterThanOrEqual(8);
    expect(a.x0).toBeLessThan(40);
    expect(a.x1).toBeGreaterThan(320);
    expect(a.x1).toBeLessThanOrEqual(360);
  });
});

describe('T088 — areaLivreQuarto com topoPalavra (reserva a faixa da palavra no topo)', () => {
  it('no desktop, quando topoPalavra > topoHeader, y0 reserva a faixa da palavra sem sobreposição', async () => {
    const { areaLivreQuarto } = await carregar();
    const sem = areaLivreQuarto({ largura: 1440, altura: 900, textoDireita: 440, topoHeader: 72 });
    const com = areaLivreQuarto({ largura: 1440, altura: 900, textoDireita: 440, topoHeader: 72, topoPalavra: 220 });
    expect(com.y0, 'y0 deve começar abaixo da palavra no topo').toBeGreaterThanOrEqual(220);
    expect(com.y0).toBeGreaterThan(sem.y0);
    expect(com.y1).toBeLessThan(900);
    expect(com.y1 - com.y0, 'deve sobrar altura útil para o quarto 3D').toBeGreaterThan(400);
  });

  it('no celular (< 768 px), quando topoPalavra > topoHeader, y0 também reserva a faixa da palavra', async () => {
    const { areaLivreQuarto } = await carregar();
    const com = areaLivreQuarto({ largura: 360, altura: 800, textoDireita: 344, topoHeader: 72, topoPalavra: 170 });
    expect(com.y0, 'no celular y0 também deve começar abaixo da palavra').toBeGreaterThanOrEqual(170);
    expect(com.y1).toBeLessThan(800);
    expect(com.y1 - com.y0).toBeGreaterThan(300);
  });

  it('quando topoPalavra é menor ou igual a topoHeader, mantém a reserva baseada no topoHeader', async () => {
    const { areaLivreQuarto } = await carregar();
    const sem = areaLivreQuarto({ largura: 1280, altura: 800, textoDireita: 435, topoHeader: 72 });
    const menor = areaLivreQuarto({ largura: 1280, altura: 800, textoDireita: 435, topoHeader: 72, topoPalavra: 50 });
    expect(menor.y0).toBe(sem.y0);
  });
});

describe('T088 — limitarRotuloNaTela (evita corte dos rótulos das camadas na borda direita)', () => {
  async function carregarLimitar() {
    const mod = await carregar();
    expect(mod.limitarRotuloNaTela, 'export limitarRotuloNaTela ausente em src/scripts/quarto-3d.ts').toBeTypeOf('function');
    return mod.limitarRotuloNaTela!;
  }

  it('em 360 px com folga suficiente à direita, mantém x e limita larguraMaxima até a margem direita padrão (12 px)', async () => {
    const limitarRotuloNaTela = await carregarLimitar();
    const res = limitarRotuloNaTela({ x: 180, larguraTela: 360 });
    expect(res.x).toBe(180);
    expect(res.x + res.larguraMaxima).toBeLessThanOrEqual(360 - 12);
    expect(res.larguraMaxima).toBeGreaterThanOrEqual(100);
    expect(res.larguraMaxima).toBe(360 - 12 - 180);
  });

  it('quando x está muito perto da borda direita (ex. x = 310 em 360 px), recua x para garantir larguraMinima (100 px)', async () => {
    const limitarRotuloNaTela = await carregarLimitar();
    const res = limitarRotuloNaTela({ x: 310, larguraTela: 360 });
    expect(res.x).toBeLessThan(310);
    expect(res.x).toBeGreaterThanOrEqual(8);
    expect(res.larguraMaxima).toBeGreaterThanOrEqual(100);
    expect(res.x + res.larguraMaxima).toBeLessThanOrEqual(360 - 12);
  });

  it('nunca deixa x menor que 8 px mesmo se x de entrada for negativo ou tela muito estreita', async () => {
    const limitarRotuloNaTela = await carregarLimitar();
    const neg = limitarRotuloNaTela({ x: -20, larguraTela: 360 });
    expect(neg.x).toBeGreaterThanOrEqual(8);
    expect(neg.x + neg.larguraMaxima).toBeLessThanOrEqual(360 - 12);

    const estreita = limitarRotuloNaTela({ x: 90, larguraTela: 110, margemDireita: 12, larguraMinima: 150 });
    expect(estreita.x).toBeGreaterThanOrEqual(8);
    expect(estreita.x + estreita.larguraMaxima).toBeLessThanOrEqual(110 - 12);
    expect(estreita.larguraMaxima).toBeGreaterThan(0);
  });

  it('respeita margemDireita e larguraMinima customizados', async () => {
    const limitarRotuloNaTela = await carregarLimitar();
    const res = limitarRotuloNaTela({ x: 280, larguraTela: 360, margemDireita: 20, larguraMinima: 140 });
    expect(res.x).toBe(200);
    expect(res.larguraMaxima).toBe(140);
    expect(res.x + res.larguraMaxima).toBeLessThanOrEqual(360 - 20);
  });
});

describe('T082 — package.json: three com versão fixa', () => {
  it('three em dependencies sem ^ ou ~', () => {
    const pkg = JSON.parse(readFileSync(resolve(ROOT, 'package.json'), 'utf8')) as {
      dependencies?: Record<string, string>;
    };
    expect(pkg.dependencies?.three, 'three ausente de dependencies').toBeDefined();
    expect(pkg.dependencies!.three).toMatch(/^\d+\.\d+\.\d+$/);
  });
});
