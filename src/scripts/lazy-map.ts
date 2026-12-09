// T037 + T089 — Mapa sob demanda em modal <dialog id="mapa-loja"> (SPEC F04, CA10, CA11; DA-16: nada do Google sem clique).
// Parte pura (URL e "tem/não tem") + `iniciarMapas`, que só roda no navegador, abre o modal único e cria 1 iframe no clique.

/** true para dado vazio ou `PENDENTE: ...` (Constitution, Art. VI). */
function pendente(valor: string): boolean {
  const v = valor.trim();
  return v === '' || /^PENDENTE\b/i.test(v);
}

/** `https://www.google.com/maps?q=<consulta codificada>&output=embed`. Lança com consulta vazia ou PENDENTE. */
export function montarEmbedUrl(consulta: string): string {
  if (pendente(consulta)) {
    throw new Error(`Consulta do mapa inválida: "${consulta}". Use o endereço real da loja.`);
  }
  return `https://www.google.com/maps?q=${encodeURIComponent(consulta.trim())}&output=embed`;
}

/** A loja tem endereço real (dá para mostrar o mapa). */
export function temMapa(loja: { endereco: string }): boolean {
  return !pendente(loja.endereco);
}

/** A loja tem link real de "Como chegar". */
export function temComoChegar(loja: { mapa: { linkComoChegar: string } }): boolean {
  return !pendente(loja.mapa.linkComoChegar);
}

const gatilhosPorDialog = new WeakMap<HTMLDialogElement, HTMLElement | null>();

function localizarModal(root: ParentNode): HTMLDialogElement | null {
  const modal = root.querySelector('[data-mapa-modal]') ?? document.querySelector('[data-mapa-modal]');
  return modal instanceof HTMLDialogElement ? modal : null;
}

function ligarModal(dialog: HTMLDialogElement): void {
  if (dialog.hasAttribute('data-mapa-modal-ligado')) return;
  dialog.setAttribute('data-mapa-modal-ligado', '');

  for (const botaoFechar of dialog.querySelectorAll<HTMLElement>('[data-fecha-mapa]')) {
    botaoFechar.addEventListener('click', () => {
      dialog.close();
    });
  }

  // Clique no backdrop: o alvo é o próprio dialog e o ponto fica fora da caixa.
  dialog.addEventListener('click', (evento) => {
    if (evento.target !== dialog || typeof dialog.getBoundingClientRect !== 'function') return;
    const caixa = dialog.getBoundingClientRect();
    const fora =
      evento.clientX < caixa.left ||
      evento.clientX > caixa.right ||
      evento.clientY < caixa.top ||
      evento.clientY > caixa.bottom;
    if (fora) dialog.close();
  });

  dialog.addEventListener('close', () => {
    const gatilho = gatilhosPorDialog.get(dialog) ?? null;
    gatilhosPorDialog.set(dialog, null);
    if (gatilho && ('isConnected' in gatilho ? gatilho.isConnected : true)) {
      gatilho.focus();
    }
  });
}

/**
 * Liga cada botão `[data-ver-mapa]` dentro de `root` ao modal único `<dialog id="mapa-loja" data-mapa-modal>`.
 * Antes do clique, o modal fica fechado e sem `<iframe>` (CA10). Ao clicar, atualiza título, endereço, link
 * "Como chegar" e cria/reutiliza um único `<iframe>` dentro de `[data-mapa-quadro]`, abrindo o modal com
 * `showModal()`. Fechar por `[data-fecha-mapa]`, Esc ou backdrop devolve o foco ao botão de origem.
 * Idempotente: chamar de novo não duplica listeners nem iframes.
 */
export function iniciarMapas(root: ParentNode = document): void {
  const dialog = localizarModal(root);

  if (dialog) {
    ligarModal(dialog);

    const elTitulo = dialog.querySelector<HTMLElement>('[data-mapa-modal-titulo]');
    const elEndereco = dialog.querySelector<HTMLElement>('[data-mapa-modal-endereco]');
    const elQuadro = dialog.querySelector<HTMLElement>('[data-mapa-quadro]');
    const elComoChegar = dialog.querySelector<HTMLAnchorElement>('[data-mapa-modal-como-chegar]');

    for (const botao of root.querySelectorAll<HTMLButtonElement>('[data-ver-mapa]')) {
      if (botao.hasAttribute('data-mapa-ligado')) continue;
      botao.setAttribute('data-mapa-ligado', '');

      botao.addEventListener('click', () => {
        const consulta = botao.getAttribute('data-mapa-consulta') ?? '';
        const titulo = botao.getAttribute('data-mapa-titulo') ?? '';
        const cidade = botao.getAttribute('data-mapa-cidade') ?? '';
        const endereco = botao.getAttribute('data-mapa-endereco') ?? '';
        const comoChegarHref = (botao.getAttribute('data-mapa-como-chegar') ?? '').trim();
        const comoChegarLabel = (botao.getAttribute('data-mapa-como-chegar-label') ?? '').trim();

        const embedUrl = montarEmbedUrl(consulta);

        if (elTitulo) elTitulo.textContent = titulo || cidade;
        if (elEndereco) {
          elEndereco.textContent = endereco;
          elEndereco.hidden = endereco.trim() === '';
        }

        if (elComoChegar) {
          if (comoChegarHref) {
            elComoChegar.href = comoChegarHref;
            elComoChegar.hidden = false;
            if (comoChegarLabel) elComoChegar.setAttribute('aria-label', comoChegarLabel);
            else elComoChegar.removeAttribute('aria-label');
          } else {
            elComoChegar.hidden = true;
            elComoChegar.removeAttribute('href');
            elComoChegar.removeAttribute('aria-label');
          }
        }

        if (elQuadro) {
          // Outra loja: troca o iframe inteiro (mudar o `src` de um iframe já carregado empilha o mapa
          // anterior no histórico do navegador, e o "voltar" passaria a navegar dentro do mapa).
          let iframe = elQuadro.querySelector('iframe') as HTMLIFrameElement | null;
          if (!iframe || iframe.src !== embedUrl) {
            iframe = document.createElement('iframe') as HTMLIFrameElement;
            iframe.loading = 'lazy';
            iframe.referrerPolicy = 'no-referrer-when-downgrade';
            iframe.allowFullscreen = true;
            iframe.src = embedUrl;
            elQuadro.replaceChildren(iframe);
          }
          iframe.title = titulo || cidade;
        }

        gatilhosPorDialog.set(dialog, botao);
        if (!dialog.open) dialog.showModal();
      });
    }
  }

  // Com o JS pronto, o CSS mostra o botão "Ver mapa" (sem JS ele fica escondido).
  for (const mapa of root.querySelectorAll<HTMLElement>('[data-mapa]')) {
    mapa.setAttribute('data-mapa-pronto', '');
  }
}
