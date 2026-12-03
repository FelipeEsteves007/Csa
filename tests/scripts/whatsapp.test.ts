import { describe, expect, it } from 'vitest';

// T020 — Utilitário de link do WhatsApp (SPEC CA03).
// CA03: ao escolher uma loja, abre `https://wa.me/<whatsapp daquela loja>?text=<mensagem codificada>`,
// com o número da loja escolhida (só dígitos, com 55) e a mensagem de `site.whatsappMensagem`.
//
// Números abaixo são FICTÍCIOS (só existem neste teste). As lojas reais ainda estão com
// whatsapp `PENDENTE` (DA-5). A mensagem é comparada com a própria `whatsappMensagem`,
// nunca com texto fixo, porque o texto muda quando a DA-7 for decidida.
//
// Import dinâmico: enquanto src/scripts/whatsapp.ts não existir, cada teste falha com
// "Failed to load url" / "Cannot find module", em vez de derrubar o arquivo inteiro.

type Loja = { whatsapp: string; nome: string; cidade: string };
type Contexto = { produto?: string };

type WhatsAppModule = {
  buildWhatsAppUrl: (loja: Loja, contexto?: Contexto) => string;
  hasWhatsApp: (loja: { whatsapp: string }) => boolean;
};

// Assinatura nova esperada em site.ts (contexto opcional). Cast para não depender da assinatura atual.
type MensagemFn = (loja: { nome: string; cidade: string }, contexto?: Contexto) => string;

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

  it('com contexto de produto, usa whatsappMensagem(loja, contexto)', async () => {
    const { buildWhatsAppUrl } = await carregarWhatsApp();
    const mensagem = await carregarMensagem();
    const contexto = { produto: 'Produto Teste X' };
    const esperado = `https://wa.me/5514999990001?text=${encodeURIComponent(mensagem(LOJA_A, contexto))}`;
    expect(buildWhatsAppUrl(LOJA_A, contexto)).toBe(esperado);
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

  it('acentos, espaços, &, ? e # saem codificados; decodificar devolve a mensagem original', async () => {
    const { buildWhatsAppUrl } = await carregarWhatsApp();
    const mensagem = await carregarMensagem();
    const loja: Loja = { whatsapp: '5514999990001', nome: 'Loja & Teste?', cidade: 'São José #1 & Ação?' };
    const contexto = { produto: 'Colchão Mola & Box? Nº #2' };
    const url = buildWhatsAppUrl(loja, contexto);

    expect(url).not.toMatch(/\s/);
    expect(url.split('?')).toHaveLength(2); // um único "?"
    expect(url).not.toContain('#');
    expect(url).not.toMatch(/[ãçõºé]/i);
    const query = url.split('?')[1];
    expect(query.split('&'), 'o "&" da mensagem não pode virar novo parâmetro').toHaveLength(1);

    const { texto } = partesDaUrl(url);
    expect(texto).toBe(mensagem(loja, contexto));
  });

  it('com contexto.produto, o texto decodificado contém o nome do produto', async () => {
    const { buildWhatsAppUrl } = await carregarWhatsApp();
    const { texto } = partesDaUrl(buildWhatsAppUrl(LOJA_A, { produto: 'Guarda-Roupa Teste Ç' }));
    expect(texto).toContain('Guarda-Roupa Teste Ç');
  });

  it('sem contexto (ou com contexto vazio), o texto não contém "undefined" nem "null"', async () => {
    const { buildWhatsAppUrl } = await carregarWhatsApp();
    for (const url of [buildWhatsAppUrl(LOJA_A), buildWhatsAppUrl(LOJA_A, {})]) {
      const { texto } = partesDaUrl(url);
      expect(texto).not.toMatch(/undefined|null/);
      expect(texto.trim()).not.toBe('');
    }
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

describe('src/data/site.ts — whatsappMensagem com contexto opcional', () => {
  it('com produto, o texto inclui o nome do produto', async () => {
    const mensagem = await carregarMensagem();
    expect(mensagem(LOJA_A, { produto: 'Sofá Teste Retrátil' })).toContain('Sofá Teste Retrátil');
  });

  it('sem produto, o comportamento atual não muda (cita a cidade, sem "undefined")', async () => {
    const mensagem = await carregarMensagem();
    const semContexto = mensagem(LOJA_A);
    expect(semContexto).toContain(LOJA_A.cidade);
    expect(semContexto).not.toMatch(/undefined|null/);
    expect(mensagem(LOJA_A, {})).toBe(semContexto);
    expect(mensagem(LOJA_A, { produto: undefined })).toBe(semContexto);
  });

  it('com produto, ainda cita a cidade da loja', async () => {
    const mensagem = await carregarMensagem();
    expect(mensagem(LOJA_A, { produto: 'Produto Teste Y' })).toContain(LOJA_A.cidade);
  });
});
