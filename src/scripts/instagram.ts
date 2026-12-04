// T022 — Link do perfil do Instagram da loja (SPEC CA04). Lógica pura, sem DOM.

/** Handle sem "@": letras, dígitos, "." e "_", até 30 caracteres. Usado também pelo schema de lojas. */
export const INSTAGRAM_REGEX = /^[A-Za-z0-9._]{1,30}$/;

export type LojaInstagram = { instagram: string; nome: string };

/** true quando o handle está no formato válido (false para `PENDENTE: ...`, "@handle", URLs etc.). */
export function hasInstagram(loja: { instagram: string }): boolean {
  return INSTAGRAM_REGEX.test(loja.instagram);
}

/** `https://www.instagram.com/<handle>/`. Lança se o handle for inválido. */
export function buildInstagramUrl(loja: LojaInstagram): string {
  if (!hasInstagram(loja)) {
    throw new Error(
      `Instagram inválido para "${loja.nome}": "${loja.instagram}". Use só o handle, sem "@" (letras, dígitos, "." e "_", até 30 caracteres).`,
    );
  }
  return `https://www.instagram.com/${loja.instagram}/`;
}
