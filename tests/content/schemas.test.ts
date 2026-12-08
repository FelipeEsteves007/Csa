import { beforeAll, describe, expect, it, vi } from 'vitest';
import { z } from 'astro/zod';

// T013 — schemas de conteúdo (design.md §4) · CA06 (crítico): produto com preço é rejeitado.
//
// Contrato com src/content.config.ts:
//   export const collections = { lojas, produtos, parceiros, depoimentos }
//   export function lojaSchema(image), produtoSchema(image), parceiroSchema(image)
//   export const depoimentoSchema
// Todos .strict(). Dado desconhecido = string "PENDENTE: <o que falta>" (Constitution, Art. VI).
//
// `astro:content` é módulo virtual (só existe dentro do Vite do Astro): mockado aqui.
// `astro/loaders` também é mockado para registrar as chamadas a glob() sem tocar no disco.
// Todos os dados abaixo são FICTÍCIOS (números 5500..., handles "exemplo").

const globCalls: unknown[] = [];

vi.mock('astro:content', () => ({
  defineCollection: (c: unknown) => c,
  z: undefined, // forçar o uso de `astro/zod` (o `z` de astro:content está depreciado)
}));

vi.mock('astro/loaders', () => ({
  glob: (opts: unknown) => {
    globCalls.push(opts);
    return { name: 'glob-mock', opts };
  },
}));

type SchemaFactory = (image: () => z.ZodTypeAny) => z.ZodTypeAny;
type Mod = {
  collections?: Record<string, { loader?: unknown; schema?: unknown }>;
  lojaSchema?: SchemaFactory;
  produtoSchema?: SchemaFactory;
  parceiroSchema?: SchemaFactory;
  depoimentoSchema?: z.ZodTypeAny;
};

// Stub do helper `image()` do Astro: no teste, uma imagem é só um caminho (string).
const imageStub = () => z.string();

let mod: Mod;
let loja: z.ZodTypeAny;
let produto: z.ZodTypeAny;
let parceiro: z.ZodTypeAny;
let depoimento: z.ZodTypeAny;

beforeAll(async () => {
  mod = (await import('../../src/content.config.ts')) as Mod;
  expect(typeof mod.lojaSchema, 'export `lojaSchema(image)` ausente').toBe('function');
  expect(typeof mod.produtoSchema, 'export `produtoSchema(image)` ausente').toBe('function');
  expect(typeof mod.parceiroSchema, 'export `parceiroSchema(image)` ausente').toBe('function');
  expect(mod.depoimentoSchema, 'export `depoimentoSchema` ausente').toBeDefined();
  loja = mod.lojaSchema!(imageStub);
  produto = mod.produtoSchema!(imageStub);
  parceiro = mod.parceiroSchema!(imageStub);
  depoimento = mod.depoimentoSchema!;
});

const ok = (s: z.ZodTypeAny, v: unknown) => s.safeParse(v).success;

// ---------- fixtures fictícias ----------
const lojaValida = () => ({
  id: 'avare',
  cidade: 'Cidade Exemplo',
  nome: 'Loja Exemplo',
  endereco: 'Rua Exemplo, 123 - Centro',
  horario: ['Seg–Sex 8h–18h', 'Sáb 8h–12h'],
  whatsapp: '5500900000000',
  instagram: 'exemplo.loja',
  fotoFachada: 'fachada-exemplo.jpg',
  mapa: { linkComoChegar: 'https://maps.example.com/rota' },
  ordem: 1,
});

const produtoValido = () => ({
  id: 'colchao-exemplo',
  nome: 'Colchão Exemplo',
  categoria: 'Colchões',
  imagem: 'colchao-exemplo.jpg',
  ordem: 1,
});

const parceiroValido = () => ({
  id: 'marca-exemplo',
  nome: 'Marca Exemplo',
  logo: 'logo-exemplo.png',
  produtos: ['colchao-exemplo'],
  ordem: 1,
});

const depoimentoValido = () => ({
  id: 'dep-exemplo',
  autor: 'Pessoa Exemplo',
  texto: 'Texto fictício de teste.',
  origem: 'google',
});

// ---------- CA06 (crítico) ----------
describe('CA06 — produto não aceita preço', () => {
  it('produto válido passa no schema', () => {
    expect(produto.safeParse(produtoValido()).success).toBe(true);
  });

  for (const campo of ['preco', 'valor', 'price']) {
    it(`produto com "${campo}" é rejeitado`, () => {
      expect(ok(produto, { ...produtoValido(), [campo]: 1999.9 })).toBe(false);
      expect(ok(produto, { ...produtoValido(), [campo]: 'R$ 1.999,90' })).toBe(false);
    });
  }
});

// ---------- strict em todas as coleções ----------
describe('modo estrito: campo não declarado é rejeitado', () => {
  it('loja', () => expect(ok(loja, { ...lojaValida(), extra: 'x' })).toBe(false));
  it('produto', () => expect(ok(produto, { ...produtoValido(), extra: 'x' })).toBe(false));
  it('parceiro', () => expect(ok(parceiro, { ...parceiroValido(), extra: 'x' })).toBe(false));
  it('depoimento', () => expect(ok(depoimento, { ...depoimentoValido(), extra: 'x' })).toBe(false));
  it('loja.mapa também é estrito', () =>
    expect(ok(loja, { ...lojaValida(), mapa: { linkComoChegar: 'https://maps.example.com/rota', extra: 'x' } })).toBe(
      false,
    ));
});

// ---------- Loja ----------
describe('schema de loja', () => {
  it('loja válida passa', () => {
    expect(loja.safeParse(lojaValida()).success).toBe(true);
  });

  it('id aceita só cerqueira-cesar | itai | avare', () => {
    for (const id of ['cerqueira-cesar', 'itai', 'avare']) expect(ok(loja, { ...lojaValida(), id }), id).toBe(true);
    for (const id of ['botucatu', 'Avare', 'avaré', '']) expect(ok(loja, { ...lojaValida(), id }), id).toBe(false);
  });

  it('whatsapp aceita 55+DDD+número só com dígitos (12–13 dígitos)', () => {
    expect(ok(loja, { ...lojaValida(), whatsapp: '5500900000000' })).toBe(true); // 13
    expect(ok(loja, { ...lojaValida(), whatsapp: '550030000000' })).toBe(true); // 12 (fixo)
  });

  it('whatsapp aceita marcador PENDENTE:', () => {
    expect(ok(loja, { ...lojaValida(), whatsapp: 'PENDENTE: WhatsApp da loja' })).toBe(true);
  });

  it('whatsapp rejeita formatação, tamanho errado, sem 55 e vazio', () => {
    for (const w of [
      '+55 (00) 90000-0000',
      '+5500900000000',
      '55 00 900000000',
      '00900000000', // sem 55
      '4400900000000', // não começa com 55
      '55009000000000', // 14 dígitos
      '55009000000', // 11 dígitos
      '',
      'pendente',
    ]) {
      expect(ok(loja, { ...lojaValida(), whatsapp: w }), JSON.stringify(w)).toBe(false);
    }
  });

  it('instagram aceita handle sem @ ou PENDENTE:', () => {
    for (const h of ['exemplo', 'exemplo.loja', 'exemplo_loja2'])
      expect(ok(loja, { ...lojaValida(), instagram: h }), h).toBe(true);
    expect(ok(loja, { ...lojaValida(), instagram: 'PENDENTE: Instagram da loja' })).toBe(true);
  });

  it('instagram rejeita @, URL e vazio', () => {
    for (const h of ['@exemplo', 'https://instagram.com/exemplo', 'exemplo loja', ''])
      expect(ok(loja, { ...lojaValida(), instagram: h }), h).toBe(false);
  });

  it('endereco e horario aceitam PENDENTE:', () => {
    expect(
      ok(loja, { ...lojaValida(), endereco: 'PENDENTE: endereço da loja', horario: ['PENDENTE: horário da loja'] }),
    ).toBe(true);
  });

  it('horario é lista de textos', () => {
    expect(ok(loja, { ...lojaValida(), horario: 'Seg–Sex 8h–18h' })).toBe(false);
    expect(ok(loja, { ...lojaValida(), horario: [1] })).toBe(false);
  });

  it('mapa: linkComoChegar obrigatório, embedUrl opcional', () => {
    expect(
      ok(loja, {
        ...lojaValida(),
        mapa: { linkComoChegar: 'https://maps.example.com/rota', embedUrl: 'https://maps.example.com/embed' },
      }),
    ).toBe(true);
    expect(ok(loja, { ...lojaValida(), mapa: { embedUrl: 'https://maps.example.com/embed' } })).toBe(false);
    const { mapa: _m, ...semMapa } = lojaValida();
    expect(ok(loja, semMapa)).toBe(false);
  });

  it('ordem é número', () => {
    expect(ok(loja, { ...lojaValida(), ordem: '1' })).toBe(false);
  });

  it('campos obrigatórios ausentes são rejeitados', () => {
    for (const campo of ['id', 'cidade', 'nome', 'endereco', 'horario', 'whatsapp', 'instagram', 'fotoFachada', 'ordem']) {
      const l: Record<string, unknown> = lojaValida();
      delete l[campo];
      expect(ok(loja, l), campo).toBe(false);
    }
  });
});

// ---------- Produto ----------
describe('schema de produto', () => {
  it('aceita descricaoCurta e parceiroId opcionais', () => {
    expect(ok(produto, { ...produtoValido(), descricaoCurta: 'Descrição fictícia', parceiroId: 'marca-exemplo' })).toBe(
      true,
    );
  });

  it('categoria é string não vazia (lista aberta — DA-10)', () => {
    expect(ok(produto, { ...produtoValido(), categoria: 'Categoria Nova' })).toBe(true);
    expect(ok(produto, { ...produtoValido(), categoria: '' })).toBe(false);
    expect(ok(produto, { ...produtoValido(), categoria: 3 })).toBe(false);
  });

  it('campos obrigatórios ausentes são rejeitados', () => {
    for (const campo of ['id', 'nome', 'categoria', 'imagem', 'ordem']) {
      const p: Record<string, unknown> = produtoValido();
      delete p[campo];
      expect(ok(produto, p), campo).toBe(false);
    }
  });

  it('ordem é número', () => {
    expect(ok(produto, { ...produtoValido(), ordem: '1' })).toBe(false);
  });
});

// ---------- Parceiro ----------
describe('schema de parceiro', () => {
  it('parceiro válido passa', () => {
    expect(parceiro.safeParse(parceiroValido()).success).toBe(true);
  });

  it('produtos exige ≥ 1 id (DA-10)', () => {
    expect(ok(parceiro, { ...parceiroValido(), produtos: [] })).toBe(false);
    expect(ok(parceiro, { ...parceiroValido(), produtos: ['a', 'b'] })).toBe(true);
  });

  it('campos obrigatórios ausentes são rejeitados', () => {
    for (const campo of ['id', 'nome', 'logo', 'produtos', 'ordem']) {
      const p: Record<string, unknown> = parceiroValido();
      delete p[campo];
      expect(ok(parceiro, p), campo).toBe(false);
    }
  });
});

// ---------- Depoimento ----------
describe('schema de depoimento', () => {
  it('depoimento válido passa, com cidade e lojaId opcionais', () => {
    expect(depoimento.safeParse(depoimentoValido()).success).toBe(true);
    expect(ok(depoimento, { ...depoimentoValido(), cidade: 'Cidade Exemplo', lojaId: 'itai' })).toBe(true);
  });

  it('origem só google | instagram | loja', () => {
    for (const origem of ['google', 'instagram', 'loja'])
      expect(ok(depoimento, { ...depoimentoValido(), origem }), origem).toBe(true);
    for (const origem of ['facebook', '', 'Google'])
      expect(ok(depoimento, { ...depoimentoValido(), origem }), origem).toBe(false);
    const { origem: _o, ...semOrigem } = depoimentoValido();
    expect(ok(depoimento, semOrigem)).toBe(false); // Art. VI: origem identificada
  });

  it('lojaId restrito aos 3 ids', () => {
    for (const lojaId of ['cerqueira-cesar', 'itai', 'avare'])
      expect(ok(depoimento, { ...depoimentoValido(), lojaId }), lojaId).toBe(true);
    expect(ok(depoimento, { ...depoimentoValido(), lojaId: 'botucatu' })).toBe(false);
  });

  it('nota é opcional e aceita inteiro de 1 a 5 (DA-1)', () => {
    for (const nota of [1, 2, 3, 4, 5])
      expect(ok(depoimento, { ...depoimentoValido(), nota }), String(nota)).toBe(true);
    for (const nota of [0, 6, -1, 4.5, '5'])
      expect(ok(depoimento, { ...depoimentoValido(), nota }), String(nota)).toBe(false);
  });
});

// ---------- collections ----------
describe('collections', () => {
  it('exporta exatamente lojas, produtos, parceiros, depoimentos', () => {
    expect(mod.collections, 'export `collections` ausente').toBeDefined();
    expect(Object.keys(mod.collections!).sort()).toEqual(['depoimentos', 'lojas', 'parceiros', 'produtos']);
  });

  it('cada coleção usa glob() lendo JSON de src/content/<nome>/', () => {
    for (const nome of ['lojas', 'produtos', 'parceiros', 'depoimentos']) {
      const c = mod.collections![nome];
      expect(c?.loader, `${nome}: loader ausente`).toMatchObject({ name: 'glob-mock' });
      const opts = JSON.stringify((c!.loader as { opts: unknown }).opts);
      expect(opts, nome).toContain('.json');
      expect(opts, nome).toMatch(new RegExp(`src/content/${nome}`));
    }
    expect(globCalls.length).toBe(4);
  });

  it('cada coleção tem schema', () => {
    for (const nome of ['lojas', 'produtos', 'parceiros', 'depoimentos'])
      expect(mod.collections![nome]?.schema, nome).toBeDefined();
  });
});
