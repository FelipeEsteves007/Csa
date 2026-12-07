// T080 — Botão magnético (DA-22; efeito de specs/referencia/main.js `[data-magnetic]`, sem GSAP).
// O botão segue levemente o ponteiro e o círculo de preenchimento nasce de onde o mouse entrou.
// Só com ponteiro fino e hover (mouse) e sem "reduzir movimento"; mexe apenas em `transform`
// (a transição é do CSS do BotaoPilula). Sem JS o botão é um link comum.

/** Fração do deslocamento do ponteiro (a partir do centro) aplicada ao botão e ao rótulo. */
export const FORCA_MAGNETICA = { x: 0.25, y: 0.35, rotulo: 0.08 } as const;

export type Deslocamento = { botao: { x: number; y: number }; rotulo: number };

/** Deslocamento do botão e do rótulo para o ponteiro em (x, y) relativo ao canto do botão. */
export function calcularDeslocamento(x: number, y: number, largura: number, altura: number): Deslocamento {
  const dx = x - largura / 2;
  const dy = y - altura / 2;
  return {
    botao: { x: dx * FORCA_MAGNETICA.x, y: dy * FORCA_MAGNETICA.y },
    rotulo: dx * FORCA_MAGNETICA.rotulo,
  };
}

/** Magnetismo só faz sentido com mouse (ponteiro fino com hover) e sem "reduzir movimento". */
export function magnetismoPermitido(janela: Pick<Window, 'matchMedia'>): boolean {
  return (
    janela.matchMedia('(hover: hover) and (pointer: fine)').matches &&
    !janela.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

const INICIADO = 'magneticoIniciado';

/** Liga o efeito em todo `[data-magnetico]` do documento (idempotente). */
export function iniciarBotoesMagneticos(doc: Document): void {
  const janela = doc.defaultView;
  if (!janela || !magnetismoPermitido(janela)) return;

  for (const botao of doc.querySelectorAll<HTMLElement>('[data-magnetico]')) {
    if (botao.dataset[INICIADO]) continue;
    botao.dataset[INICIADO] = '1';
    const rotulo = botao.querySelector<HTMLElement>('[data-magnetico-rotulo]');

    const origem = (e: PointerEvent) => {
      const r = botao.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top, largura: r.width, altura: r.height };
    };

    botao.addEventListener('pointerenter', (e) => {
      const { x, y } = origem(e);
      botao.style.setProperty('--mx', `${x}px`);
      botao.style.setProperty('--my', `${y}px`);
    });

    botao.addEventListener('pointermove', (e) => {
      if (e.pointerType !== 'mouse') return;
      const { x, y, largura, altura } = origem(e);
      // A posição usada é a do botão já deslocado; subtrai o deslocamento atual para não "fugir".
      const atual = new DOMMatrixReadOnly(janela.getComputedStyle(botao).transform);
      const d = calcularDeslocamento(x + atual.m41, y + atual.m42, largura, altura);
      botao.style.transform = `translate(${d.botao.x}px, ${d.botao.y}px)`;
      if (rotulo) rotulo.style.transform = `translateX(${d.rotulo}px)`;
    });

    botao.addEventListener('pointerleave', () => {
      botao.style.transform = '';
      if (rotulo) rotulo.style.transform = '';
    });
  }
}
