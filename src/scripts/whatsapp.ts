// T020 — Link do WhatsApp da loja escolhida (SPEC CA03). Lógica pura, sem DOM.
import { whatsappMensagem, type ContextoMensagem, type LojaMensagem } from '../data/site';

/** Formato aceito: 55 + DDD + número (12–13 dígitos), só dígitos. Usado também pelo schema de lojas. */
export const WHATSAPP_REGEX = /^55\d{10,11}$/;

export type LojaWhatsApp = LojaMensagem & { whatsapp: string };

/** true quando o número está no formato válido (false para `PENDENTE: ...` e números formatados). */
export function hasWhatsApp(loja: { whatsapp: string }): boolean {
  return WHATSAPP_REGEX.test(loja.whatsapp);
}

/** `https://wa.me/<digitos>?text=<mensagem codificada>`. Lança se o número for inválido. */
export function buildWhatsAppUrl(loja: LojaWhatsApp, contexto?: ContextoMensagem): string {
  if (!hasWhatsApp(loja)) {
    throw new Error(
      `WhatsApp inválido para "${loja.nome}": "${loja.whatsapp}". Use só dígitos no formato 55 + DDD + número (12–13 dígitos).`,
    );
  }
  return `https://wa.me/${loja.whatsapp}?text=${encodeURIComponent(whatsappMensagem(loja, contexto))}`;
}
