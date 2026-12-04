// T021 — Seletor de loja (SPEC CA03, CA22; specs/design.md §5.1).
import { buildWhatsAppUrl, hasWhatsApp, type LojaWhatsApp } from './whatsapp';
import type { ContextoMensagem } from '../data/site';

export type LojaSeletor = LojaWhatsApp & { id: string; ordem: number };
export type OpcaoSeletor = { id: string; nome: string; cidade: string; href: string | null };

/** Uma opção por loja, ordenada por `ordem`; href null quando a loja ainda não tem WhatsApp válido. */
export function opcoesSeletor(lojas: readonly LojaSeletor[], contexto?: ContextoMensagem): OpcaoSeletor[] {
  return [...lojas]
    .sort((a, b) => a.ordem - b.ordem)
    .map((loja) => ({
      id: loja.id,
      nome: loja.nome,
      cidade: loja.cidade,
      href: hasWhatsApp(loja) ? buildWhatsAppUrl(loja, contexto) : null,
    }));
}

const FOCAVEIS = 'a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])';

/** Liga o seletor no cliente: abre por `[data-abre-seletor]`, prende o foco e devolve ao gatilho. */
export function iniciarSeletorLoja(dialog: HTMLDialogElement): void {
  let gatilho: HTMLElement | null = null;

  const atualizarLinks = (produto: string | undefined): void => {
    dialog.querySelectorAll<HTMLAnchorElement>('a[data-loja-whatsapp]').forEach((link) => {
      const { lojaNome = '', lojaCidade = '', lojaWhatsapp = '' } = link.dataset;
      link.href = buildWhatsAppUrl(
        { nome: lojaNome, cidade: lojaCidade, whatsapp: lojaWhatsapp },
        produto ? { produto } : undefined,
      );
    });
  };

  document.addEventListener('click', (evento) => {
    const alvo = evento.target instanceof Element ? evento.target.closest<HTMLElement>('[data-abre-seletor]') : null;
    if (!alvo || dialog.open) return;
    evento.preventDefault();
    gatilho = alvo;
    atualizarLinks(alvo.dataset.produto || undefined);
    dialog.showModal();
  });

  dialog.querySelectorAll<HTMLElement>('[data-fecha-seletor]').forEach((botao) => {
    botao.addEventListener('click', () => dialog.close());
  });

  // Clique no backdrop: o alvo é o próprio dialog e o ponto fica fora da caixa.
  dialog.addEventListener('click', (evento) => {
    if (evento.target !== dialog) return;
    const caixa = dialog.getBoundingClientRect();
    const fora =
      evento.clientX < caixa.left ||
      evento.clientX > caixa.right ||
      evento.clientY < caixa.top ||
      evento.clientY > caixa.bottom;
    if (fora) dialog.close();
  });

  // Foco preso: Tab/Shift+Tab dão a volta dentro do dialog.
  dialog.addEventListener('keydown', (evento) => {
    if (evento.key !== 'Tab') return;
    const focaveis = [...dialog.querySelectorAll<HTMLElement>(FOCAVEIS)];
    if (focaveis.length === 0) return;
    const primeiro = focaveis[0];
    const ultimo = focaveis[focaveis.length - 1];
    const ativo = document.activeElement;
    const dentro = ativo instanceof HTMLElement && dialog.contains(ativo) && ativo !== dialog;
    if (evento.shiftKey && (!dentro || ativo === primeiro)) {
      evento.preventDefault();
      ultimo.focus();
    } else if (!evento.shiftKey && (!dentro || ativo === ultimo)) {
      evento.preventDefault();
      primeiro.focus();
    }
  });

  dialog.addEventListener('close', () => {
    gatilho?.focus();
    gatilho = null;
  });
}
