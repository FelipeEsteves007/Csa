// T080 — Header vira "vidro" ao rolar (efeito de specs/referencia/main.js `is-glass`).
// Sem JS o header fica sólido (café) e legível. A troca visual é só por opacidade das camadas (CSS).

/** A partir de quantos px rolados o header fica de vidro. */
export const LIMITE_VIDRO_PX = 40;

export const CLASSE_VIDRO = 'is-glass';

export function deveSerVidro(scrollY: number): boolean {
  return scrollY > LIMITE_VIDRO_PX;
}

/** Liga a classe de vidro conforme a rolagem (evento passivo; com Lenis a rolagem continua nativa). */
export function iniciarHeaderVidro(header: HTMLElement, janela: Window = window): void {
  const atualizar = () => header.classList.toggle(CLASSE_VIDRO, deveSerVidro(janela.scrollY));
  janela.addEventListener('scroll', atualizar, { passive: true });
  atualizar();
}
