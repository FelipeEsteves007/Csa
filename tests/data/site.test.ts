import { describe, expect, it } from 'vitest';

// T012 — textos de SEO são conteúdo da empresa e vivem em src/data/site.ts (export `seo`).
// Import dinâmico: enquanto o arquivo não existir, o teste falha com mensagem clara.

const CIDADES = ['Cerqueira César', 'Itaí', 'Avaré'];

async function carregarSeo(): Promise<{ titulo?: unknown; descricao?: unknown } | undefined> {
  const mod = (await import('../../src/data/site.ts')) as { seo?: { titulo?: unknown; descricao?: unknown } };
  return mod.seo;
}

describe('src/data/site.ts — seo', () => {
  it('exporta seo.titulo e seo.descricao como textos não vazios, sem PENDENTE', async () => {
    const seo = await carregarSeo();
    expect(seo, 'export `seo` ausente').toBeDefined();
    for (const campo of ['titulo', 'descricao'] as const) {
      const valor = seo?.[campo];
      expect(typeof valor, campo).toBe('string');
      expect((valor as string).trim(), campo).not.toBe('');
      expect(valor as string, campo).not.toMatch(/PENDENTE/i);
    }
  });

  it('seo.titulo cita o nome da empresa e as três cidades', async () => {
    const titulo = String((await carregarSeo())?.titulo ?? '').normalize('NFC');
    expect(titulo).toContain('Casa Móveis e Colchões');
    for (const c of CIDADES) expect(titulo, c).toContain(c);
  });

  it('seo.descricao cita as três cidades', async () => {
    const descricao = String((await carregarSeo())?.descricao ?? '').normalize('NFC');
    for (const c of CIDADES) expect(descricao, c).toContain(c);
  });
});

// T014 — demais exports de src/data/site.ts (specs/design.md §4.5).
// Valores desconhecidos podem ser `PENDENTE: ...` (DA-7, DA-11); por isso os testes
// não exigem texto final, só forma, CA08 e ausência de preço (Constitution / CA06).

type SiteModulo = {
  seo?: unknown;
  sobre?: unknown;
  pagamento?: unknown;
  servicos?: unknown;
  whatsappMensagem?: unknown;
  linktree?: unknown;
  flags?: unknown;
};

async function carregarSite(): Promise<SiteModulo> {
  return (await import('../../src/data/site.ts')) as SiteModulo;
}

/** Minúsculas e sem acentos: "Crediário" -> "crediario". */
function normalizar(texto: string): string {
  return texto.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/** Algo com cara de preço: "R$", "reais" ou valor monetário como 1.299,90 / 99,00. */
const PRECO = /R\$|\breais\b|\d+,\d{2}\b/i;

// Lojas fictícias (só para exercitar a função; não são dados reais da empresa).
const LOJAS_FICTICIAS = [
  { id: 'loja-teste-a', nome: 'Loja Teste A', cidade: 'Cerqueira César' },
  { id: 'loja-teste-b', nome: 'Loja Teste B', cidade: 'Itaí' },
  { id: 'loja-teste-c', nome: 'Loja Teste C', cidade: 'Avaré' },
];

function listaDeTextos(valor: unknown, nome: string): string[] {
  expect(Array.isArray(valor), `\`${nome}\` deve ser um array`).toBe(true);
  const lista = valor as unknown[];
  expect(lista.length, `\`${nome}\` não pode ser vazio`).toBeGreaterThan(0);
  for (const item of lista) {
    expect(typeof item, `item de \`${nome}\``).toBe('string');
    expect((item as string).trim(), `item de \`${nome}\``).not.toBe('');
  }
  return lista as string[];
}

/** Coleta recursivamente todas as strings de um valor exportado. */
function coletarStrings(valor: unknown, saida: string[] = []): string[] {
  if (typeof valor === 'string') saida.push(valor);
  else if (Array.isArray(valor)) valor.forEach((v) => coletarStrings(v, saida));
  else if (valor && typeof valor === 'object') Object.values(valor).forEach((v) => coletarStrings(v, saida));
  return saida;
}

describe('src/data/site.ts — sobre (T014, DA-11)', () => {
  it('exporta `sobre` como texto não vazio (PENDENTE permitido)', async () => {
    const { sobre } = await carregarSite();
    expect(sobre, 'export `sobre` ausente').toBeDefined();
    expect(typeof sobre).toBe('string');
    expect((sobre as string).trim()).not.toBe('');
  });
});

describe('src/data/site.ts — pagamento (T014, CA08)', () => {
  it('exporta `pagamento` como lista de textos não vazios', async () => {
    const { pagamento } = await carregarSite();
    expect(pagamento, 'export `pagamento` ausente').toBeDefined();
    listaDeTextos(pagamento, 'pagamento');
  });

  it('pagamento menciona cartão e crediário', async () => {
    const { pagamento } = await carregarSite();
    const texto = normalizar(listaDeTextos(pagamento, 'pagamento').join(' | '));
    expect(texto, 'falta "cartão"').toContain('cartao');
    expect(texto, 'falta "crediário"').toContain('crediario');
  });
});

describe('src/data/site.ts — servicos (T014, CA08)', () => {
  it('exporta `servicos` como lista de textos não vazios', async () => {
    const { servicos } = await carregarSite();
    expect(servicos, 'export `servicos` ausente').toBeDefined();
    listaDeTextos(servicos, 'servicos');
  });

  it('servicos menciona entrega e montagem', async () => {
    const { servicos } = await carregarSite();
    const texto = normalizar(listaDeTextos(servicos, 'servicos').join(' | '));
    expect(texto, 'falta "entrega"').toContain('entrega');
    expect(texto, 'falta "montagem"').toContain('montagem');
  });
});

describe('src/data/site.ts — whatsappMensagem (T014, DA-7)', () => {
  it('exporta `whatsappMensagem` como função', async () => {
    const { whatsappMensagem } = await carregarSite();
    expect(whatsappMensagem, 'export `whatsappMensagem` ausente').toBeDefined();
    expect(typeof whatsappMensagem).toBe('function');
  });

  it('retorna texto não vazio e sem preço para cada loja', async () => {
    const { whatsappMensagem } = await carregarSite();
    expect(typeof whatsappMensagem, 'export `whatsappMensagem` ausente').toBe('function');
    const fn = whatsappMensagem as (loja: unknown) => unknown;
    for (const loja of LOJAS_FICTICIAS) {
      const msg = fn(loja);
      expect(typeof msg, loja.cidade).toBe('string');
      expect((msg as string).trim(), loja.cidade).not.toBe('');
      expect(msg as string, `${loja.cidade}: mensagem com cara de preço`).not.toMatch(PRECO);
    }
  });
});

describe('src/data/site.ts — linktree (T014, opcional)', () => {
  it('se existir, `linktree` é texto não vazio', async () => {
    const { linktree } = await carregarSite();
    if (linktree === undefined) return;
    expect(typeof linktree).toBe('string');
    expect((linktree as string).trim()).not.toBe('');
  });
});

describe('src/data/site.ts — flags (T014, DA-3, DA-4)', () => {
  it('exporta `flags` com experimentoCamadas e feedInstagram booleanas', async () => {
    const { flags } = await carregarSite();
    expect(flags, 'export `flags` ausente').toBeDefined();
    const f = flags as Record<string, unknown>;
    expect(typeof f.experimentoCamadas, 'flags.experimentoCamadas').toBe('boolean');
    expect(typeof f.feedInstagram, 'flags.feedInstagram').toBe('boolean');
  });

  it('X01 desligado (DA-4) e feed do Instagram fora (DA-3) por padrão', async () => {
    const { flags } = await carregarSite();
    const f = (flags ?? {}) as Record<string, unknown>;
    expect(f.experimentoCamadas, 'flags.experimentoCamadas deve ser false').toBe(false);
    expect(f.feedInstagram, 'flags.feedInstagram deve ser false').toBe(false);
  });
});

describe('src/data/site.ts — nenhum preço no módulo (Constitution / CA06)', () => {
  it('nenhum texto exportado tem cara de preço', async () => {
    const mod = await carregarSite();
    const textos = coletarStrings(Object.fromEntries(Object.entries(mod)));
    expect(textos.length, 'módulo sem textos exportados').toBeGreaterThan(0);
    for (const t of textos) expect(t, 'texto com cara de preço').not.toMatch(PRECO);
  });
});

// T030 — navegação do header (specs/design.md §2.2, sem o experimento X01).
// Contrato: `navegacao` é uma lista readonly de { rotulo, ancora }, nesta ordem.

const NAVEGACAO_ESPERADA = [
  { rotulo: 'Sobre', ancora: '#sobre' },
  { rotulo: 'Destaques', ancora: '#destaques' },
  { rotulo: 'Parceiros', ancora: '#parceiros' },
  { rotulo: 'Pagamento e entrega', ancora: '#pagamento' },
  { rotulo: 'Depoimentos', ancora: '#depoimentos' },
  { rotulo: 'Lojas', ancora: '#lojas' },
];

describe('src/data/site.ts — navegacao (T030)', () => {
  async function carregarNavegacao(): Promise<unknown> {
    return ((await import('../../src/data/site.ts')) as { navegacao?: unknown }).navegacao;
  }

  it('exporta `navegacao` com os itens e a ordem do design §2.2', async () => {
    const navegacao = await carregarNavegacao();
    expect(navegacao, 'export `navegacao` ausente').toBeDefined();
    expect(Array.isArray(navegacao), '`navegacao` deve ser um array').toBe(true);
    const itens = (navegacao as { rotulo: unknown; ancora: unknown }[]).map(({ rotulo, ancora }) => ({ rotulo, ancora }));
    expect(itens).toEqual(NAVEGACAO_ESPERADA);
  });

  it('âncoras começam com #, são únicas e em kebab-case', async () => {
    const navegacao = await carregarNavegacao();
    expect(Array.isArray(navegacao), 'export `navegacao` ausente ou não é array').toBe(true);
    const ancoras = (navegacao as { ancora: string }[]).map((i) => i.ancora);
    for (const a of ancoras) expect(a, a).toMatch(/^#[a-z0-9]+(?:-[a-z0-9]+)*$/);
    expect(new Set(ancoras).size, 'âncoras repetidas').toBe(ancoras.length);
  });

  it('não inclui o experimento X01 nem a âncora #inicio (essa é do logo)', async () => {
    const navegacao = await carregarNavegacao();
    expect(Array.isArray(navegacao), 'export `navegacao` ausente ou não é array').toBe(true);
    const ancoras = (navegacao as { ancora: string }[]).map((i) => i.ancora);
    expect(ancoras).not.toContain('#inicio');
    expect(ancoras.join(' ')).not.toMatch(/camadas|x01/i);
  });
});

// T031 — textos do Hero (specs/design.md §1.2 e §2.2 item 01; CA01).
// Contrato: `hero` exportado de src/data/site.ts com os campos de texto abaixo (strings não vazias).
//   titulo              — chamada principal (vira o <h1>), em marrom
//   destaque            — trecho do título em destaque (renderizado dentro do <h1>, em <em>/<span>)
//   subtitulo           — frase de apoio abaixo do título
//   verLojas            — rótulo do link secundário para #lojas ("Ver lojas")
//   rolarParaContinuar  — texto do indicador "role para continuar"
// É texto de marketing da primeira dobra: não pode ser PENDENTE nem ter preço.

const CAMPOS_HERO = ['titulo', 'destaque', 'subtitulo', 'verLojas', 'rolarParaContinuar'] as const;

describe('src/data/site.ts — hero (T031)', () => {
  async function carregarHero(): Promise<Record<string, unknown> | undefined> {
    return ((await import('../../src/data/site.ts')) as { hero?: Record<string, unknown> }).hero;
  }

  it('exporta `hero` como objeto', async () => {
    const hero = await carregarHero();
    expect(hero, 'export `hero` ausente em src/data/site.ts').toBeDefined();
    expect(typeof hero).toBe('object');
  });

  it.each(CAMPOS_HERO)('hero.%s é texto não vazio, sem PENDENTE e sem preço', async (campo) => {
    const hero = (await carregarHero()) ?? {};
    const valor = hero[campo];
    expect(typeof valor, `hero.${campo}`).toBe('string');
    expect((valor as string).trim(), `hero.${campo}`).not.toBe('');
    expect(valor as string, `hero.${campo}`).not.toMatch(/PENDENTE/i);
    expect(valor as string, `hero.${campo}: cara de preço`).not.toMatch(PRECO);
  });

  it('hero.verLojas diz "Ver lojas"', async () => {
    const hero = (await carregarHero()) ?? {};
    expect(String(hero.verLojas ?? '')).toMatch(/^ver lojas$/i);
  });

  it('hero.rolarParaContinuar fala em rolar', async () => {
    const hero = (await carregarHero()) ?? {};
    expect(normalizar(String(hero.rolarParaContinuar ?? ''))).toMatch(/\brol(e|ar)\b/);
  });

  it('título e destaque são textos diferentes (o destaque não repete o título inteiro)', async () => {
    const hero = (await carregarHero()) ?? {};
    expect(typeof hero.titulo).toBe('string');
    expect(String(hero.destaque).trim()).not.toBe(String(hero.titulo).trim());
  });
});

// T034 — textos da seção Parceiros vivem em site.ts (export `parceirosSecao`).
describe('src/data/site.ts — parceirosSecao', () => {
  it('exporta titulo, subtitulo e nomeProvisorio como textos não vazios, sem PENDENTE', async () => {
    const mod = (await import('../../src/data/site.ts')) as { parceirosSecao?: Record<string, unknown> };
    expect(mod.parceirosSecao, 'export `parceirosSecao` ausente').toBeDefined();
    for (const campo of ['titulo', 'subtitulo', 'nomeProvisorio']) {
      const valor = mod.parceirosSecao?.[campo];
      expect(typeof valor, campo).toBe('string');
      expect((valor as string).trim(), campo).not.toBe('');
      expect(valor as string, campo).not.toMatch(/PENDENTE/i);
    }
  });
});

// T035 — textos da seção Pagamento, entrega e montagem (export `pagamentoSecao`).
describe('src/data/site.ts — pagamentoSecao', () => {
  it('exporta titulo, subtitulo, tituloPagamento e tituloServicos como textos não vazios, sem PENDENTE', async () => {
    const mod = (await import('../../src/data/site.ts')) as { pagamentoSecao?: Record<string, unknown> };
    expect(mod.pagamentoSecao, 'export `pagamentoSecao` ausente').toBeDefined();
    for (const campo of ['titulo', 'subtitulo', 'tituloPagamento', 'tituloServicos']) {
      const valor = mod.pagamentoSecao?.[campo];
      expect(typeof valor, campo).toBe('string');
      expect((valor as string).trim(), campo).not.toBe('');
      expect(valor as string, campo).not.toMatch(/PENDENTE/i);
    }
  });
});
