import { describe, expect, it } from 'vitest';

// T022 — Link do Instagram da loja (SPEC CA04: cada botão de Instagram abre o perfil correto
// da respectiva loja). Lógica pura, no mesmo estilo de src/scripts/whatsapp.ts (T020).
//
// Handles abaixo são FICTÍCIOS (só existem neste teste). Formato aceito = o do schema de lojas
// (src/content.config.ts): `^[A-Za-z0-9._]{1,30}$`, sem "@".
//
// Import dinâmico: enquanto src/scripts/instagram.ts não existir, cada teste falha com
// "Failed to load url" / "Cannot find module", em vez de derrubar o arquivo inteiro.

type Loja = { instagram: string; nome: string; cidade: string };

type InstagramModule = {
  buildInstagramUrl: (loja: Loja) => string;
  hasInstagram: (loja: { instagram: string }) => boolean;
};

async function carregarInstagram(): Promise<InstagramModule> {
  const mod = (await import('../../src/scripts/instagram.ts')) as Partial<InstagramModule>;
  expect(typeof mod.buildInstagramUrl, 'export `buildInstagramUrl` ausente').toBe('function');
  expect(typeof mod.hasInstagram, 'export `hasInstagram` ausente').toBe('function');
  return mod as InstagramModule;
}

const LOJA_A: Loja = { instagram: 'loja.teste_a', nome: 'Loja Teste A', cidade: 'Cidade Fictícia A' };
const LOJA_B: Loja = { instagram: 'lojatesteb', nome: 'Loja Teste B', cidade: 'Outra Cidade' };

const HANDLES_INVALIDOS: Array<[string, string]> = [
  ['PENDENTE', 'PENDENTE: confirmar o perfil da loja (DA-2)'],
  ['com @', '@loja.teste_a'],
  ['URL completa', 'https://www.instagram.com/loja.teste_a/'],
  ['com barra', 'loja/teste'],
  ['com espaço', 'loja teste'],
  ['espaço nas pontas', ' lojateste '],
  ['vazio', ''],
  ['acentuado', 'lojaçã'],
  ['com ? (injeção de query)', 'loja?x=1'],
  ['longo demais (31 caracteres)', 'a'.repeat(31)],
];

describe('src/scripts/instagram.ts — buildInstagramUrl (CA04)', () => {
  it('retorna exatamente https://www.instagram.com/<handle>/', async () => {
    const { buildInstagramUrl } = await carregarInstagram();
    expect(buildInstagramUrl(LOJA_A)).toBe('https://www.instagram.com/loja.teste_a/');
  });

  it('loja certa: lojas diferentes geram perfis diferentes', async () => {
    const { buildInstagramUrl } = await carregarInstagram();
    expect(buildInstagramUrl(LOJA_B)).toBe('https://www.instagram.com/lojatesteb/');
    expect(buildInstagramUrl(LOJA_A)).not.toBe(buildInstagramUrl(LOJA_B));
  });

  it('aceita o limite de 30 caracteres', async () => {
    const { buildInstagramUrl } = await carregarInstagram();
    const handle = 'a'.repeat(30);
    expect(buildInstagramUrl({ ...LOJA_A, instagram: handle })).toBe(`https://www.instagram.com/${handle}/`);
  });

  it.each(HANDLES_INVALIDOS)('handle inválido (%s) lança erro — nunca gera link quebrado', async (_rotulo, instagram) => {
    const { buildInstagramUrl } = await carregarInstagram();
    expect(() => buildInstagramUrl({ ...LOJA_A, instagram })).toThrow();
  });
});

describe('src/scripts/instagram.ts — hasInstagram', () => {
  it('true para handle válido', async () => {
    const { hasInstagram } = await carregarInstagram();
    expect(hasInstagram(LOJA_A)).toBe(true);
    expect(hasInstagram(LOJA_B)).toBe(true);
  });

  it.each(HANDLES_INVALIDOS)('false para handle inválido (%s)', async (_rotulo, instagram) => {
    const { hasInstagram } = await carregarInstagram();
    expect(hasInstagram({ instagram })).toBe(false);
  });
});
