import { describe, expect, it } from 'vitest';

// T021 — Seletor de loja (SPEC CA03, specs/design.md §5.1).
// Lógica pura do seletor: monta as opções (uma por loja, na ordem do campo `ordem`) com o link
// wa.me de cada loja, ou `null` quando a loja ainda não tem WhatsApp válido (DA-5 aberta).
//
// Números FICTÍCIOS (só existem neste teste). As lojas reais ainda estão com whatsapp `PENDENTE`.
// Import dinâmico: enquanto src/scripts/store-selector.ts não existir, cada teste falha com
// "Failed to load url" / "Cannot find module", em vez de derrubar o arquivo inteiro.

type LojaSeletor = { id: string; nome: string; cidade: string; whatsapp: string; ordem: number };
type Contexto = { produto?: string };
type Opcao = { id: string; nome: string; cidade: string; href: string | null };

type StoreSelectorModule = {
  opcoesSeletor: (lojas: LojaSeletor[], contexto?: Contexto) => Opcao[];
};

type WhatsAppModule = {
  buildWhatsAppUrl: (loja: LojaSeletor, contexto?: Contexto) => string;
};

async function carregarSeletor(): Promise<StoreSelectorModule> {
  const mod = (await import('../../src/scripts/store-selector.ts')) as Partial<StoreSelectorModule>;
  expect(typeof mod.opcoesSeletor, 'export `opcoesSeletor` ausente').toBe('function');
  return mod as StoreSelectorModule;
}

async function carregarWhatsApp(): Promise<WhatsAppModule> {
  return (await import('../../src/scripts/whatsapp.ts')) as WhatsAppModule;
}

const LOJA_1: LojaSeletor = {
  id: 'loja-teste-1',
  nome: 'Loja Teste Um',
  cidade: 'Cidade Fictícia Um',
  whatsapp: '5514999990001',
  ordem: 1,
};
const LOJA_2_PENDENTE: LojaSeletor = {
  id: 'loja-teste-2',
  nome: 'Loja Teste Dois',
  cidade: 'Cidade Fictícia Dois',
  whatsapp: 'PENDENTE: WhatsApp da loja de teste (DA-5)',
  ordem: 2,
};
const LOJA_3: LojaSeletor = {
  id: 'loja-teste-3',
  nome: 'Loja Teste Três',
  cidade: 'Cidade Fictícia Três',
  whatsapp: '551433330003',
  ordem: 3,
};

// Fora de ordem de propósito.
const LOJAS_EMBARALHADAS = [LOJA_3, LOJA_1, LOJA_2_PENDENTE];

function textoDoHref(href: string): string {
  const m = /^https:\/\/wa\.me\/\d+\?text=([^?#\s]*)$/.exec(href);
  expect(m, `href fora do formato wa.me: ${href}`).not.toBeNull();
  return decodeURIComponent(m![1]);
}

describe('src/scripts/store-selector.ts — opcoesSeletor (CA03)', () => {
  it('devolve uma opção por loja, ordenada pelo campo `ordem`', async () => {
    const { opcoesSeletor } = await carregarSeletor();
    const opcoes = opcoesSeletor(LOJAS_EMBARALHADAS);
    expect(opcoes.map((o) => o.id)).toEqual(['loja-teste-1', 'loja-teste-2', 'loja-teste-3']);
  });

  it('não altera o array recebido', async () => {
    const { opcoesSeletor } = await carregarSeletor();
    const entrada = [...LOJAS_EMBARALHADAS];
    opcoesSeletor(entrada);
    expect(entrada.map((l) => l.id)).toEqual(['loja-teste-3', 'loja-teste-1', 'loja-teste-2']);
  });

  it('cada opção traz id, nome e cidade da própria loja', async () => {
    const { opcoesSeletor } = await carregarSeletor();
    const opcoes = opcoesSeletor(LOJAS_EMBARALHADAS);
    for (const loja of [LOJA_1, LOJA_2_PENDENTE, LOJA_3]) {
      const opcao = opcoes.find((o) => o.id === loja.id);
      expect(opcao, `opção de ${loja.id} ausente`).toBeDefined();
      expect(opcao).toMatchObject({ id: loja.id, nome: loja.nome, cidade: loja.cidade });
    }
  });

  it('loja com WhatsApp válido: href é exatamente buildWhatsAppUrl(loja) — da loja certa', async () => {
    const { opcoesSeletor } = await carregarSeletor();
    const { buildWhatsAppUrl } = await carregarWhatsApp();
    const opcoes = opcoesSeletor(LOJAS_EMBARALHADAS);
    const um = opcoes.find((o) => o.id === LOJA_1.id)!;
    const tres = opcoes.find((o) => o.id === LOJA_3.id)!;
    expect(um.href).toBe(buildWhatsAppUrl(LOJA_1));
    expect(tres.href).toBe(buildWhatsAppUrl(LOJA_3));
    expect(um.href).toMatch(/^https:\/\/wa\.me\/5514999990001\?text=/);
    expect(tres.href).toMatch(/^https:\/\/wa\.me\/551433330003\?text=/);
  });

  it('loja com WhatsApp PENDENTE: href é null (sem link quebrado) e não lança', async () => {
    const { opcoesSeletor } = await carregarSeletor();
    let opcoes: Opcao[] = [];
    expect(() => {
      opcoes = opcoesSeletor(LOJAS_EMBARALHADAS);
    }).not.toThrow();
    const dois = opcoes.find((o) => o.id === LOJA_2_PENDENTE.id)!;
    expect(dois.href).toBeNull();
  });

  it('todas as lojas PENDENTE (situação atual): todas aparecem, todas com href null', async () => {
    const { opcoesSeletor } = await carregarSeletor();
    const pendentes = LOJAS_EMBARALHADAS.map((l) => ({ ...l, whatsapp: 'PENDENTE: WhatsApp (DA-5)' }));
    const opcoes = opcoesSeletor(pendentes);
    expect(opcoes).toHaveLength(3);
    expect(opcoes.every((o) => o.href === null)).toBe(true);
  });

  it('com contexto.produto: href = buildWhatsAppUrl(loja, contexto) e o texto cita o produto', async () => {
    const { opcoesSeletor } = await carregarSeletor();
    const { buildWhatsAppUrl } = await carregarWhatsApp();
    const contexto = { produto: 'Produto Teste & Ç?' };
    const opcoes = opcoesSeletor(LOJAS_EMBARALHADAS, contexto);
    const um = opcoes.find((o) => o.id === LOJA_1.id)!;
    expect(um.href).toBe(buildWhatsAppUrl(LOJA_1, contexto));
    expect(textoDoHref(um.href!)).toContain('Produto Teste & Ç?');
    expect(opcoes.find((o) => o.id === LOJA_2_PENDENTE.id)!.href).toBeNull();
  });

  it('sem contexto: href igual ao de buildWhatsAppUrl(loja) sem produto', async () => {
    const { opcoesSeletor } = await carregarSeletor();
    const { buildWhatsAppUrl } = await carregarWhatsApp();
    const [primeira] = opcoesSeletor([LOJA_1]);
    expect(primeira.href).toBe(buildWhatsAppUrl(LOJA_1));
    expect(textoDoHref(primeira.href!)).not.toMatch(/undefined|null/);
  });

  it('lista vazia devolve lista vazia', async () => {
    const { opcoesSeletor } = await carregarSeletor();
    expect(opcoesSeletor([])).toEqual([]);
  });
});
