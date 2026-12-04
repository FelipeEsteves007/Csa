import { describe, expect, it } from 'vitest';

// T020 — Utilitário de link do WhatsApp (SPEC CA03).
// CA03: ao escolher uma loja, abre `https://wa.me/<whatsapp daquela loja>?text=<mensagem codificada>`,
// com o número da loja escolhida (só dígitos, com 55) e a mensagem de `site.whatsappMensagem`.
//
// Números abaixo são FICTÍCIOS (só existem neste teste).
// DA-7 (decidida): a mensagem é FIXA, "Olá! Vim pelo site.", igual para qualquer loja, sem citar
// loja nem produto. Não existe mais contexto de produto (produtos são só para ver).
//
// Import dinâmico: enquanto src/scripts/whatsapp.ts não existir, cada teste falha com
// "Failed to load url" / "Cannot find module", em vez de derrubar o arquivo inteiro.

type Loja = { whatsapp: string; nome: string; cidade: string };

type WhatsAppModule = {
  buildWhatsAppUrl: (loja: Loja) => string;
  hasWhatsApp: (loja: { whatsapp: string }) => boolean;
};

// Cast para não depender da assinatura (a loja pode ou não ser passada).
type MensagemFn = (loja?: { nome: string; cidade: string }) => string;

const MENSAGEM_FIXA = 'Olá! Vim pelo site.';

async function carregarWhatsApp(): Promise<WhatsAppModule> {
  const mod = (await import('../../src/scripts/whatsapp.ts')) as Partial<WhatsAppModule>;
  expect(typeof mod.buildWhatsAppUrl, 'export `buildWhatsAppUrl` ausente').toBe('function');
  expect(typeof mod.hasWhatsApp, 'export `hasWhatsApp` ausente').toBe('function');
  return mod as WhatsAppModule;
}

async function carregarMensagem(): Promise<MensagemFn> {
  const mod = (await import('../../src/data/site.ts')) as { whatsappMensagem?: unknown };
  expect(typeof mod.whatsappMensagem, 'export `whatsappMensagem` ausente').toBe('function');
  return mod.whatsappMensagem as MensagemFn;
}

// Fixtures fictícias (nomes claramente de teste).
const LOJA_A: Loja = { whatsapp: '5514999990001', nome: 'Loja Teste A', cidade: 'Cidade Fictícia Á' };
const LOJA_B: Loja = { whatsapp: '5514999990002', nome: 'Loja Teste B', cidade: 'Outra Cidade' };
const LOJA_FIXO: Loja = { whatsapp: '551433330000', nome: 'Loja Teste Fixo', cidade: 'São Teste' }; // 55 + DDD + 8 dígitos
const LOJA_PENDENTE: Loja = {
  whatsapp: 'PENDENTE: número de WhatsApp da loja (DA-5)',
  nome: 'Loja Teste Pendente',
  cidade: 'Cidade Pendente',
};

const NUMEROS_INVALIDOS: Array<[string, string]> = [
  ['PENDENTE', 'PENDENTE: número de WhatsApp da loja (DA-5)'],
  ['com +', '+5514999990001'],
  ['com espaços', '55 14 99999 0001'],
  ['com hífen', '5514-99999-0001'],
  ['com parênteses', '55(14)999990001'],
  ['formatado completo', '+55 (14) 99999-0001'],
  ['vazio', ''],
  ['só espaços', '   '],
  ['espaço nas pontas', ' 5514999990001 '],
  ['letras', 'abcdefghijklm'],
  ['dígitos com letra', '551499999000a'],
  ['sem 55 (só DDD + número)', '14999990001'],
  ['outro código de país', '0114999990001'],
  ['curto demais (55 + 9 dígitos)', '55149999000'],
  ['longo demais (55 + 12 dígitos)', '55149999900011'],
];

function partesDaUrl(url: string): { numero: string; texto: string } {
  const m = /^https:\/\/wa\.me\/(\d+)\?text=([^?#\s]*)$/.exec(url);
  expect(m, `URL fora do formato wa.me: ${url}`).not.toBeNull();
  return { numero: m![1], texto: decodeURIComponent(m![2]) };
}

describe('src/scripts/whatsapp.ts — buildWhatsAppUrl (CA03)', () => {
  it('retorna exatamente https://wa.me/<digitos>?text=<mensagem codificada> (celular, 13 dígitos)', async () => {
    const { buildWhatsAppUrl } = await carregarWhatsApp();
    const mensagem = await carregarMensagem();
    const esperado = `https://wa.me/5514999990001?text=${encodeURIComponent(mensagem(LOJA_A))}`;
    expect(buildWhatsAppUrl(LOJA_A)).toBe(esperado);
  });

  it('aceita fixo com 55 + DDD + 8 dígitos (12 dígitos)', async () => {
    const { buildWhatsAppUrl } = await carregarWhatsApp();
    const mensagem = await carregarMensagem();
    const esperado = `https://wa.me/551433330000?text=${encodeURIComponent(mensagem(LOJA_FIXO))}`;
    expect(buildWhatsAppUrl(LOJA_FIXO)).toBe(esperado);
  });

  it('a mensagem da URL é exatamente "Olá! Vim pelo site."', async () => {
    const { buildWhatsAppUrl } = await carregarWhatsApp();
    expect(buildWhatsAppUrl(LOJA_A)).toBe(`https://wa.me/5514999990001?text=${encodeURIComponent(MENSAGEM_FIXA)}`);
    expect(buildWhatsAppUrl(LOJA_B)).toBe(`https://wa.me/5514999990002?text=${encodeURIComponent(MENSAGEM_FIXA)}`);
  });

  it('loja certa: lojas diferentes geram números diferentes na URL', async () => {
    const { buildWhatsAppUrl } = await carregarWhatsApp();
    const a = partesDaUrl(buildWhatsAppUrl(LOJA_A));
    const b = partesDaUrl(buildWhatsAppUrl(LOJA_B));
    expect(a.numero).toBe(LOJA_A.whatsapp);
    expect(b.numero).toBe(LOJA_B.whatsapp);
    expect(a.numero).not.toBe(b.numero);
  });

  it.each(NUMEROS_INVALIDOS)('número inválido (%s) lança erro', async (_rotulo, whatsapp) => {
    const { buildWhatsAppUrl } = await carregarWhatsApp();
    expect(() => buildWhatsAppUrl({ ...LOJA_A, whatsapp })).toThrow();
  });

  it('acento, espaço e "!" saem codificados; decodificar devolve a mensagem fixa; nome/cidade da loja não entram', async () => {
    const { buildWhatsAppUrl } = await carregarWhatsApp();
    const loja: Loja = { whatsapp: '5514999990001', nome: 'Loja & Teste?', cidade: 'São José #1 & Ação?' };
    const url = buildWhatsAppUrl(loja);

    expect(url).not.toMatch(/\s/);
    expect(url.split('?')).toHaveLength(2); // um único "?"
    expect(url).not.toContain('#');
    expect(url).not.toMatch(/[ãçõºé]/i);
    expect(url.split('?')[1].split('&'), 'o texto não pode virar novos parâmetros').toHaveLength(1);

    const { texto } = partesDaUrl(url);
    expect(texto).toBe(MENSAGEM_FIXA);
    expect(texto).not.toContain(loja.cidade);
    expect(texto).not.toContain(loja.nome);
  });

  it('o texto não contém "undefined", "null" nem "PENDENTE"', async () => {
    const { buildWhatsAppUrl } = await carregarWhatsApp();
    const { texto } = partesDaUrl(buildWhatsAppUrl(LOJA_A));
    expect(texto).not.toMatch(/undefined|null|PENDENTE/);
  });
});

describe('src/scripts/whatsapp.ts — hasWhatsApp', () => {
  it('true para número válido (12 ou 13 dígitos começando com 55)', async () => {
    const { hasWhatsApp } = await carregarWhatsApp();
    expect(hasWhatsApp(LOJA_A)).toBe(true);
    expect(hasWhatsApp(LOJA_FIXO)).toBe(true);
  });

  it('false para PENDENTE (DA-5 aberta) — sem link quebrado', async () => {
    const { hasWhatsApp } = await carregarWhatsApp();
    expect(hasWhatsApp(LOJA_PENDENTE)).toBe(false);
  });

  it.each(NUMEROS_INVALIDOS)('false para número inválido (%s)', async (_rotulo, whatsapp) => {
    const { hasWhatsApp } = await carregarWhatsApp();
    expect(hasWhatsApp({ whatsapp })).toBe(false);
  });

  it('coerente com buildWhatsAppUrl: se hasWhatsApp é false, buildWhatsAppUrl lança', async () => {
    const { hasWhatsApp, buildWhatsAppUrl } = await carregarWhatsApp();
    expect(hasWhatsApp(LOJA_PENDENTE)).toBe(false);
    expect(() => buildWhatsAppUrl(LOJA_PENDENTE)).toThrow();
  });
});

describe('src/data/site.ts — whatsappMensagem fixa (DA-7)', () => {
  it('é exatamente "Olá! Vim pelo site." para qualquer loja', async () => {
    const mensagem = await carregarMensagem();
    expect(mensagem(LOJA_A)).toBe(MENSAGEM_FIXA);
    expect(mensagem(LOJA_B)).toBe(MENSAGEM_FIXA);
    expect(mensagem(LOJA_PENDENTE as unknown as { nome: string; cidade: string })).toBe(MENSAGEM_FIXA);
  });

  it('funciona sem argumento, sem citar cidade e sem "PENDENTE"', async () => {
    const mensagem = await carregarMensagem();
    expect(mensagem()).toBe(MENSAGEM_FIXA);
    expect(mensagem(LOJA_A)).not.toContain(LOJA_A.cidade);
    expect(mensagem(LOJA_A)).not.toMatch(/PENDENTE/);
  });
});
