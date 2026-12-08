// T087 — Inclinação 3D no mouse para cards [data-tilt] (Destaques e Depoimentos; DA-1, DA-22;
// efeito de specs/referencia/main.js ~l.962–971, sem GSAP).
// Só roda com `hover: hover` e sem `prefers-reduced-motion: reduce`; mexe apenas em `transform`.
// Se o card tiver uma <img> dentro (Destaques), aplica também leve zoom e paralaxe na foto;
// cards só de texto (Depoimentos) inclinam o card normalmente sem exigir imagem.

/** Intensidade da inclinação (graus) e do deslocamento da foto interna (px), como na referência. */
export const FORCA_TILT = { rotY: 12, rotX: 10, imagem: 14, z: 10, escalaImagem: 1.08 } as const;

export type Inclinacao = { rx: number; ry: number; imgX: number; imgY: number };

const limitar = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, v));

/**
 * Calcula a rotação 3D do card e o deslocamento da foto para o ponteiro em (x, y) relativo ao card.
 * Coordenadas normalizadas em [-0.5, 0.5] para nunca exagerar caso o evento chegue fora da borda.
 */
export function calcularInclinacao(x: number, y: number, largura: number, altura: number): Inclinacao {
  if (!(largura > 0) || !(altura > 0)) return { rx: 0, ry: 0, imgX: 0, imgY: 0 };
  const nx = limitar(x / largura - 0.5, -0.5, 0.5);
  const ny = limitar(y / altura - 0.5, -0.5, 0.5);
  return {
    ry: nx * FORCA_TILT.rotY,
    rx: -ny * FORCA_TILT.rotX,
    imgX: -nx * FORCA_TILT.imagem,
    imgY: -ny * FORCA_TILT.imagem,
  };
}

export function formatarTransformCard(inc: Inclinacao): string {
  return `rotateY(${inc.ry.toFixed(2)}deg) rotateX(${inc.rx.toFixed(2)}deg) translateZ(${FORCA_TILT.z}px)`;
}

export function formatarTransformImagem(inc: Inclinacao): string {
  return `scale(${FORCA_TILT.escalaImagem}) translate(${inc.imgX.toFixed(2)}px, ${inc.imgY.toFixed(2)}px)`;
}

/** Efeito só faz sentido com hover (mouse) e sem "reduzir movimento". */
export function inclinacaoPermitida(janela: Pick<Window, 'matchMedia'>): boolean {
  return (
    janela.matchMedia('(hover: hover)').matches &&
    !janela.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

const INICIADO = 'tiltIniciado';

/** Liga a inclinação 3D em todo `[data-tilt]` do documento (idempotente). */
export function iniciarTiltCards(doc: Document): void {
  const janela = doc.defaultView;
  if (!janela || !inclinacaoPermitida(janela)) return;

  for (const card of doc.querySelectorAll<HTMLElement>('[data-tilt]')) {
    if (card.dataset[INICIADO]) continue;
    card.dataset[INICIADO] = '1';
    const img = card.querySelector<HTMLElement>('img');

    card.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const r = card.getBoundingClientRect();
      const inc = calcularInclinacao(e.clientX - r.left, e.clientY - r.top, r.width, r.height);
      card.style.transform = formatarTransformCard(inc);
      if (img) img.style.transform = formatarTransformImagem(inc);
    });

    card.addEventListener('pointerleave', () => {
      card.style.transform = '';
      if (img) img.style.transform = '';
    });
  }
}
