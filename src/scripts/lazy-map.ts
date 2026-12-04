// T037 — Mapa sob demanda (SPEC F04, CA10, CA11; DA-16: nada do Google sem clique do visitante).
// Parte pura (URL e "tem/não tem") + `iniciarMapas`, que só roda no navegador e cria o iframe no clique.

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

/**
 * Liga cada botão `[data-ver-mapa]` dentro de `root`. No clique, o iframe do Google Maps substitui
 * o placeholder e o botão dentro de `[data-mapa-quadro]` e recebe o foco. O título do iframe vem
 * pronto em `data-mapa-titulo` (rotulos.tituloMapa, aplicado no componente). Idempotente: chamar de
 * novo ou clicar duas vezes não cria um segundo iframe.
 */
export function iniciarMapas(root: ParentNode = document): void {
  for (const botao of root.querySelectorAll<HTMLButtonElement>('[data-ver-mapa]')) {
    const mapa = botao.closest<HTMLElement>('[data-mapa]');
    const quadro = botao.closest<HTMLElement>('[data-mapa-quadro]');
    if (!mapa || !quadro || botao.hasAttribute('data-mapa-ligado')) continue;
    botao.setAttribute('data-mapa-ligado', '');

    botao.addEventListener('click', () => {
      if (quadro.querySelector('iframe')) return;
      const consulta = botao.getAttribute('data-mapa-consulta') ?? '';
      const titulo = mapa.getAttribute('data-mapa-titulo') ?? '';

      const iframe = document.createElement('iframe');
      iframe.src = montarEmbedUrl(consulta);
      iframe.title = titulo;
      iframe.loading = 'lazy';
      iframe.referrerPolicy = 'no-referrer-when-downgrade';
      iframe.allowFullscreen = true;

      quadro.replaceChildren(iframe);
      iframe.focus();
    });
  }

  // Com o JS pronto, o CSS mostra o botão "Ver mapa" (sem JS ele fica escondido).
  for (const mapa of root.querySelectorAll<HTMLElement>('[data-mapa]')) {
    mapa.setAttribute('data-mapa-pronto', '');
  }
}
