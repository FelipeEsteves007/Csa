import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// T084 — o Worker da sonda (script inline do <head>, Base.astro) roda aqui de verdade, com globais falsos.
// Safari iOS 16.4–16.x: o Worker tem OffscreenCanvas só 2D (getContext('webgl2') = null). Isso é inconclusivo
// (`null`), não "sem WebGL": quem decide é o main thread.

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');

/** Executa o script inline do <head> e devolve o código-fonte que ele entrega ao Worker. */
function codigoDoWorker(): string {
  const astro = readFileSync(resolve(ROOT, 'src/layouts/Base.astro'), 'utf8');
  const script = [...astro.matchAll(/<script is:inline>([\s\S]*?)<\/script>/g)].map((m) => m[1]).find((s) => s.includes('__cmSondaGl'));
  expect(script, 'script inline da sonda ausente em Base.astro').toBeDefined();
  let codigo = '';
  const janela = { matchMedia: () => ({ matches: false }), addEventListener: () => {} };
  const raiz = { setAttribute: () => {}, removeAttribute: () => {} };
  class BlobFalso {
    constructor(partes: string[]) {
      codigo = partes.join('');
    }
  }
  class WorkerFalso {
    terminate(): void {}
  }
  new Function('window', 'document', 'navigator', 'Blob', 'URL', 'Worker', 'WebGL2RenderingContext', 'setTimeout', script!)(
    janela,
    { documentElement: raiz },
    {},
    BlobFalso,
    { createObjectURL: () => 'blob:falso', revokeObjectURL: () => {} },
    WorkerFalso,
    class {},
    () => 0,
  );
  expect(codigo, 'o script não criou o código do Worker').not.toBe('');
  return codigo;
}

/** Roda o código do Worker com um OffscreenCanvas falso e devolve o que ele postou. */
function respostaDoWorker(gl: unknown): unknown[] {
  const postados: unknown[] = [];
  class CanvasFalso {
    getContext(): unknown {
      return gl;
    }
  }
  new Function('OffscreenCanvas', 'postMessage', codigoDoWorker())(CanvasFalso, (m: unknown) => postados.push(m));
  return postados;
}

describe('T084 — Worker da sonda do renderizador', () => {
  it('com contexto WebGL 2 posta o nome do renderizador', () => {
    const gl = { RENDERER: 1, getExtension: () => ({ UNMASKED_RENDERER_WEBGL: 2 }), getParameter: (p: number) => (p === 2 ? 'ANGLE (Intel UHD 630)' : 'WebKit WebGL') };
    expect(respostaDoWorker(gl)).toEqual(['ANGLE (Intel UHD 630)']);
  });

  it('sem contexto WebGL 2 no Worker (Safari iOS 16) posta null: inconclusivo, não "sem WebGL"', () => {
    expect(respostaDoWorker(null)).toEqual([null]);
  });
});
