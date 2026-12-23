import { BoxGeometry, Material, PMREMGenerator, type WebGLRenderer } from 'three';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ATRIBUTOS_GL,
  aguardarSondagemGl,
  esperarGpuComFolga,
  prepararContextoGl,
  respostaDaSondaGl,
  temWebGL2,
} from '../../src/scripts/quarto-3d';

// T084 — sonda do renderizador (Worker do <head>) e contexto WebGL 2 no main thread. Janela e contexto falsos, sem DOM.
// Contrato: `null` na sonda = inconclusivo (Safari iOS 16.4–16.x: Worker com OffscreenCanvas só 2D), decide o main
// thread; só um nome de renderizador real decide. Renderizador por software = imagem estática.

const PLACA = 'ANGLE (Intel UHD 630)';

/** Janela falsa: timers do Vitest (fake) e uma fila de quadros controlada pelo teste. */
function janelaFalsa(sonda?: Promise<string | null>) {
  const quadros: FrameRequestCallback[] = [];
  const janela = {
    __cmSondaGl: sonda,
    setTimeout: (f: () => void, ms?: number) => setTimeout(f, ms),
    clearTimeout: (id: ReturnType<typeof setTimeout>) => clearTimeout(id),
    requestAnimationFrame: (f: FrameRequestCallback) => quadros.push(f),
  };
  return {
    janela: janela as unknown as Window,
    pendentes: () => quadros.length,
    quadro: (t: number) => quadros.shift()?.(t),
  };
}

function contextoFalso(opcoes: { nome?: string; perdido?: boolean; semExtensao?: boolean; cercaPresa?: boolean } = {}) {
  const { nome = PLACA, perdido = false, semExtensao = false, cercaPresa = false } = opcoes;
  const RENDERER = 0x1f01;
  const UNMASKED = 0x9246;
  const loseContext = vi.fn();
  const gl = {
    RENDERER,
    SYNC_GPU_COMMANDS_COMPLETE: 0x9117,
    TIMEOUT_EXPIRED: 0x911b,
    fenceSync: vi.fn(() => ({})),
    flush: vi.fn(),
    clientWaitSync: vi.fn(() => (cercaPresa ? 0x911b : 0x911a)),
    deleteSync: vi.fn(),
    isContextLost: vi.fn(() => perdido),
    getExtension: vi.fn((n: string) => {
      if (n === 'WEBGL_debug_renderer_info') return semExtensao ? null : { UNMASKED_RENDERER_WEBGL: UNMASKED };
      return n === 'WEBGL_lose_context' ? { loseContext } : null;
    }),
    getParameter: vi.fn((p: number) => (p === (semExtensao ? RENDERER : UNMASKED) ? nome : null)),
  };
  return { gl, loseContext };
}

function canvasFalso(gl: unknown) {
  const getContext = vi.fn(() => gl);
  return { canvas: { getContext } as unknown as HTMLCanvasElement, getContext };
}

const nunca = (): Promise<string | null> => new Promise(() => {});

/** Observa uma promessa sem esperar por ela. */
function observar<T>(p: Promise<T>) {
  const estado: { pronta: boolean; valor?: T } = { pronta: false };
  void p.then((valor) => Object.assign(estado, { pronta: true, valor }));
  return estado;
}

beforeEach(() => {
  vi.useFakeTimers();
});
afterEach(() => {
  vi.useRealTimers();
});

describe('T084 — respostaDaSondaGl (o que o Worker respondeu)', () => {
  it.each([PLACA, 'Apple GPU', 'Adreno (TM) 610'])('placa real "%s" -> true', async (nome) => {
    await expect(respostaDaSondaGl(janelaFalsa(Promise.resolve(nome)).janela)).resolves.toBe(true);
  });

  it.each([
    'ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero)), SwiftShader driver)',
    'llvmpipe (LLVM 15.0.7, 256 bits)',
    'softpipe',
    'Microsoft Basic Render Driver',
  ])('software "%s" -> false', async (nome) => {
    await expect(respostaDaSondaGl(janelaFalsa(Promise.resolve(nome)).janela)).resolves.toBe(false);
  });

  it('null (Worker não conseguiu concluir) -> undefined, nunca "sem WebGL"', async () => {
    await expect(respostaDaSondaGl(janelaFalsa(Promise.resolve(null)).janela)).resolves.toBeUndefined();
  });

  it('sem sonda no <head> ou sonda rejeitada -> undefined', async () => {
    await expect(respostaDaSondaGl(janelaFalsa().janela)).resolves.toBeUndefined();
    await expect(respostaDaSondaGl(janelaFalsa(Promise.reject(new Error('worker'))).janela)).resolves.toBeUndefined();
  });
});

describe('T084 — prepararContextoGl (teste no main thread)', () => {
  it('placa real -> devolve o contexto, pedido como webgl2 com ATRIBUTOS_GL', async () => {
    const { gl, loseContext } = contextoFalso();
    const { canvas, getContext } = canvasFalso(gl);
    await expect(prepararContextoGl(canvas, janelaFalsa().janela)).resolves.toBe(gl);
    expect(getContext).toHaveBeenCalledWith('webgl2', ATRIBUTOS_GL);
    expect(gl.deleteSync).toHaveBeenCalledOnce();
    expect(loseContext).not.toHaveBeenCalled();
  });

  it('sem WEBGL_debug_renderer_info usa gl.RENDERER', async () => {
    const { gl } = contextoFalso({ semExtensao: true });
    await expect(prepararContextoGl(canvasFalso(gl).canvas, janelaFalsa().janela)).resolves.toBe(gl);
    expect(gl.getParameter).toHaveBeenCalledWith(gl.RENDERER);
  });

  it.each(['Google SwiftShader', 'llvmpipe (LLVM 15.0.7, 256 bits)'])('software "%s" -> null e solta o contexto', async (nome) => {
    const { gl, loseContext } = contextoFalso({ nome });
    const { janela } = janelaFalsa();
    await expect(prepararContextoGl(canvasFalso(gl).canvas, janela)).resolves.toBeNull();
    expect(loseContext).toHaveBeenCalledOnce();
    await expect(aguardarSondagemGl(janela, 10)).resolves.toBe(false);
  });

  it('contexto perdido -> null, sem perguntar o nome', async () => {
    const { gl } = contextoFalso({ perdido: true });
    await expect(prepararContextoGl(canvasFalso(gl).canvas, janelaFalsa().janela)).resolves.toBeNull();
    expect(gl.getParameter).not.toHaveBeenCalled();
  });

  it('getContext devolve null ou lança -> null', async () => {
    await expect(prepararContextoGl(canvasFalso(null).canvas, janelaFalsa().janela)).resolves.toBeNull();
    const canvas = {
      getContext: () => {
        throw new Error('bloqueado');
      },
    } as unknown as HTMLCanvasElement;
    await expect(prepararContextoGl(canvas, janelaFalsa().janela)).resolves.toBeNull();
  });

  it('fence que nunca sinaliza não trava: segue em menos de 7 s', async () => {
    const { gl } = contextoFalso({ cercaPresa: true });
    const estado = observar(prepararContextoGl(canvasFalso(gl).canvas, janelaFalsa().janela));
    await vi.advanceTimersByTimeAsync(1000);
    expect(estado.pronta, 'não deve ler o nome antes de a GPU responder').toBe(false);
    await vi.advanceTimersByTimeAsync(6000);
    expect(estado.pronta).toBe(true);
    expect(estado.valor).toBe(gl);
  });
});

describe('T084 — sonda inconclusiva ou muda: quem decide é o main thread', () => {
  it.each([
    ['null', () => Promise.resolve(null)],
    ['nunca responde', nunca],
  ])('sonda %s + main thread com WebGL 2 real -> 3D', async (_rotulo, sonda) => {
    const { janela } = janelaFalsa(sonda());
    const espera = observar(aguardarSondagemGl(janela, 6000));
    await vi.advanceTimersByTimeAsync(0);
    expect(espera.pronta, 'a sonda sozinha não pode decidir').toBe(false);

    const { gl } = contextoFalso();
    await expect(prepararContextoGl(canvasFalso(gl).canvas, janela)).resolves.toBe(gl);
    await vi.advanceTimersByTimeAsync(0);
    expect(espera).toEqual({ pronta: true, valor: true });
  });

  it('sonda null + main thread sem WebGL 2 -> estático', async () => {
    const { janela } = janelaFalsa(Promise.resolve(null));
    await expect(prepararContextoGl(canvasFalso(null).canvas, janela)).resolves.toBeNull();
    await expect(aguardarSondagemGl(janela, 10)).resolves.toBe(false);
  });

  it('sonda que nunca responde e ninguém prepara contexto: aguardarSondagemGl solta no limite', async () => {
    const espera = observar(aguardarSondagemGl(janelaFalsa(nunca()).janela, 6000));
    await vi.advanceTimersByTimeAsync(5999);
    expect(espera.pronta).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(espera).toEqual({ pronta: true, valor: undefined });
  });

  it('nome de software já decide "não", sem esperar contexto', async () => {
    const { janela } = janelaFalsa(Promise.resolve('Google SwiftShader'));
    await expect(aguardarSondagemGl(janela, 6000)).resolves.toBe(false);
  });

  it('nome de placa sozinho não confirma: o "sim" espera o contexto de verdade', async () => {
    const espera = observar(aguardarSondagemGl(janelaFalsa(Promise.resolve(PLACA)).janela, 100));
    await vi.advanceTimersByTimeAsync(100);
    expect(espera).toEqual({ pronta: true, valor: undefined });
  });
});

describe('T084 — esperarGpuComFolga', () => {
  it('resolve após 4 intervalos seguidos de até 40 ms; um quadro lento zera a contagem', async () => {
    const f = janelaFalsa();
    const estado = observar(esperarGpuComFolga(f.janela));
    for (const t of [0, 16, 32, 48, 200, 216, 232, 248]) f.quadro(t);
    await vi.advanceTimersByTimeAsync(0);
    expect(estado.pronta).toBe(false);
    f.quadro(264);
    await vi.advanceTimersByTimeAsync(0);
    expect(estado.pronta).toBe(true);
    expect(f.pendentes(), 'não continua pedindo quadros').toBe(0);
    expect(vi.getTimerCount(), 'o timer do limite é cancelado').toBe(0);
  });

  it.each([
    ['sem quadros (aba oculta)', false],
    ['só com quadros lentos', true],
  ])('%s: segue no limite de 2,5 s', async (_rotulo, comQuadros) => {
    const f = janelaFalsa();
    const estado = observar(esperarGpuComFolga(f.janela));
    if (comQuadros) for (let i = 0; i < 10; i++) f.quadro(i * 100);
    await vi.advanceTimersByTimeAsync(2499);
    expect(estado.pronta).toBe(false);
    await vi.advanceTimersByTimeAsync(1);
    expect(estado.pronta).toBe(true);
  });
});

describe('T084 — temWebGL2', () => {
  it('olha só a existência de WebGL2RenderingContext na janela', () => {
    expect(temWebGL2({ WebGL2RenderingContext: class {} } as unknown as Window)).toBe(true);
    expect(temWebGL2({} as Window)).toBe(false);
  });
});

// preaquecerPmrem (quarto-3d-cena.ts) usa campos internos do three e desiste em silêncio se eles sumirem.
// Aqui a mesma sequência roda no PMREMGenerator de verdade (não precisa de WebGL: mipmaps vazios não desenham).
describe('T084 — campos internos do PMREMGenerator usados por preaquecerPmrem', () => {
  it('_setSize, _getSourceTarget e _applyPMREM criam os materiais sem desenhar', () => {
    const p = new PMREMGenerator({} as WebGLRenderer) as unknown as {
      _setSize: (n: number) => void;
      _getSourceTarget: (profundidade: boolean) => unknown;
      _applyPMREM: (alvo: { texture: { mipmaps: unknown[] } }) => void;
      _ggxMaterial: unknown;
      _integrationMaterial: unknown;
      _boxMesh: { geometry: unknown };
    };
    expect(p._setSize).toBeTypeOf('function');
    expect(p._getSourceTarget).toBeTypeOf('function');
    expect(p._applyPMREM).toBeTypeOf('function');
    p._setSize(256);
    p._getSourceTarget(true);
    p._applyPMREM({ texture: { mipmaps: [] } });
    expect(p._ggxMaterial).toBeInstanceOf(Material);
    expect(p._integrationMaterial).toBeInstanceOf(Material);
    expect(p._boxMesh.geometry).toBeInstanceOf(BoxGeometry);
  });
});
