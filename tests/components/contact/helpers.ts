// Utilitários dos testes de componentes de contato (T022). Não é um arquivo de teste.
// Renderiza `.astro` com o Container API (precisa do getViteConfig em vitest.config.ts) e
// extrai links/botões do HTML sem depender de biblioteca de DOM.
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { expect } from 'vitest';

export type Elemento = {
  tag: 'a' | 'button';
  attrs: Record<string, string | true>;
  texto: string;
};

/** Entrada de coleção no formato que `getCollection`/`getEntry` devolvem. */
export type EntradaLoja = { id: string; collection: 'lojas'; data: Record<string, unknown> & { id: string } };

/** Lojas FICTÍCIAS, no formato do schema (src/content.config.ts). Só existem nos testes. */
export function lojaFicticia(id: string, campos: Record<string, unknown>): EntradaLoja {
  return {
    id,
    collection: 'lojas',
    data: {
      id,
      cidade: 'Cidade Fictícia',
      nome: 'Loja Teste',
      endereco: 'PENDENTE: endereço fictício de teste',
      horario: ['PENDENTE: horário fictício de teste'],
      whatsapp: 'PENDENTE: WhatsApp fictício de teste',
      instagram: 'PENDENTE: Instagram fictício de teste',
      fotoFachada: { src: '/fachada-teste.jpg', width: 10, height: 10, format: 'jpg' },
      mapa: { linkComoChegar: 'PENDENTE: mapa fictício de teste' },
      ordem: 1,
      ...campos,
    },
  };
}

/**
 * Substitutos de `getCollection`/`getEntry` sobre uma lista fixa de lojas. Aceitam as duas
 * assinaturas de `getEntry` (`(colecao, id)` e `({ collection, id })`) e devolvem `undefined`
 * para id inexistente, como o Astro.
 */
export function colecaoFalsa(lojas: EntradaLoja[]) {
  const getCollection = async (colecao: string, filtro?: (e: EntradaLoja) => unknown) => {
    if (colecao !== 'lojas') return [];
    return filtro ? lojas.filter(filtro) : [...lojas];
  };
  const getEntry = async (a: string | { collection: string; id: string }, b?: string) => {
    const [colecao, id] = typeof a === 'string' ? [a, b] : [a.collection, a.id];
    if (colecao !== 'lojas') return undefined;
    return lojas.find((l) => l.id === id);
  };
  return { getCollection, getEntry };
}

const IMPORTS = {
  WhatsAppButton: () => import('../../../src/components/contact/WhatsAppButton.astro'),
  InstagramButton: () => import('../../../src/components/contact/InstagramButton.astro'),
} as const;

/** Renderiza o componente com as props dadas. Import dinâmico: falha por teste se o arquivo não existir. */
export async function renderizar(
  componente: keyof typeof IMPORTS,
  props: Record<string, unknown>,
): Promise<string> {
  const mod = (await IMPORTS[componente]()) as { default?: unknown };
  expect(mod.default, `${componente}.astro sem export default`).toBeTruthy();
  const container = await AstroContainer.create();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return container.renderToString(mod.default as any, { props });
}

function lerAtributos(trecho: string): Record<string, string | true> {
  const attrs: Record<string, string | true> = {};
  const re = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g;
  for (const m of trecho.matchAll(re)) {
    const valor = m[2] ?? m[3] ?? m[4];
    attrs[m[1].toLowerCase()] = valor === undefined ? true : decodificar(valor);
  }
  return attrs;
}

function decodificar(s: string): string {
  return s
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&#x27;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&amp;/g, '&');
}

/** Todos os <a> e <button> do HTML (fora de <script>/<style>), com atributos e texto visível. */
export function elementos(html: string): Elemento[] {
  const limpo = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');
  const re = /<(a|button)\b([^>]*)>([\s\S]*?)<\/\1>/gi;
  return [...limpo.matchAll(re)].map((m) => ({
    tag: m[1].toLowerCase() as 'a' | 'button',
    attrs: lerAtributos(m[2]),
    texto: decodificar(m[3].replace(/<[^>]*>/g, ' ')).replace(/\s+/g, ' ').trim(),
  }));
}

/** Exatamente um elemento interativo (a ou button) renderizado. */
export function unicoElemento(html: string): Elemento {
  const lista = elementos(html);
  expect(lista, `esperado exatamente 1 <a>/<button>, veio:\n${html}`).toHaveLength(1);
  return lista[0];
}

/** Nome acessível simplificado: aria-label, senão texto visível. */
export function nomeAcessivel(el: Elemento): string {
  const label = el.attrs['aria-label'];
  return (typeof label === 'string' && label.trim() ? label : el.texto).trim();
}

export function tokens(valor: string | true | undefined): string[] {
  return typeof valor === 'string' ? valor.split(/\s+/).filter(Boolean) : [];
}
