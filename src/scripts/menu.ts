// T030 — Menu compacto do header (specs/design.md §1.2 e §2.2).
// Sem JS a lista fica sempre visível; este script liga o modo compacto (`data-menu-js` no header),
// que o CSS só aplica abaixo de 48rem. Aberto/fechado = `aria-expanded` do botão + `data-menu-aberto`.

/**
 * Liga o botão `[data-menu-toggle]` do header: alterna, fecha com Esc (foco volta ao botão), ao clicar num link,
 * ao clicar fora do header e quando a janela passa de 48rem (T040).
 */
export function iniciarMenu(header: HTMLElement): void {
  const botao = header.querySelector<HTMLButtonElement>('[data-menu-toggle]');
  const idLista = botao?.getAttribute('aria-controls');
  const lista = idLista ? document.getElementById(idLista) : null;
  if (!botao || !lista) return;

  const aberto = (): boolean => botao.getAttribute('aria-expanded') === 'true';

  const definir = (abrir: boolean): void => {
    botao.setAttribute('aria-expanded', String(abrir));
    header.toggleAttribute('data-menu-aberto', abrir);
  };

  header.setAttribute('data-menu-js', '');
  definir(false);

  botao.addEventListener('click', () => definir(!aberto()));

  lista.addEventListener('click', (evento) => {
    if (evento.target instanceof Element && evento.target.closest('a')) definir(false);
  });

  document.addEventListener('keydown', (evento) => {
    if (evento.key !== 'Escape' || !aberto()) return;
    definir(false);
    botao.focus();
  });

  document.addEventListener('click', (evento) => {
    if (!aberto()) return;
    if (evento.target instanceof Node && header.contains(evento.target)) return;
    definir(false);
  });

  const largo = window.matchMedia('(min-width: 48rem)');
  largo.addEventListener('change', () => {
    if (largo.matches) definir(false);
  });
}
