import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// T036 — Seção Depoimentos (tasks.md T036; SPEC CA01; specs/design.md §2.2 item 06 e §4.4; DA-1 aberta).
// Componente de seção testado com o Container API; `astro:content` é substituído por fixtures
// FICTÍCIAS em memória (nunca em src/content).
//
// CONTRATO para o Dev (src/components/sections/Depoimentos.astro):
//   - Sem props. Lê `getCollection('depoimentos')` (de `astro:content`). Nome da loja: pela coleção
//     `lojas`, via `getCollection('lojas')` OU `getEntry('lojas', lojaId)` (o mock aceita as duas).
//   - Coleção vazia => saída SEM conteúdo (string vazia ou só espaços): nem <section>, nem <h2>.
//   - Com itens: um único <section id="depoimentos" data-anim="..."> com um único <h2> = depoimentosSecao.titulo.
//     Cada depoimento = um elemento [data-depoimento] (figure) contendo <blockquote> com o texto,
//     e <figcaption> com autor, cidade (se houver), rótulo da origem (depoimentosSecao.origens[origem])
//     e nome da loja (se lojaId). Cartões sem `hidden`/display:none no HTML estático (sem JS = visível).
//   - ORDEM: por `id` crescente (localeCompare 'pt'), independente da ordem em que a coleção devolve.
//   - Sem preço (R$), sem <form>, sem PENDENTE, sem cor inline (cores só por tokens).
//   - Chaves em src/data/site.ts: `depoimentosSecao = { titulo, subtitulo?, origens: { google, instagram, loja } }`.

const estado = vi.hoisted(() => ({
  depoimentos: [] as Array<{ id: string; collection: 'depoimentos'; data: Record<string, unknown> }>,
}));

vi.mock('astro:content', async (original) => {
  const lojas = [
    {
      id: 'itai',
      collection: 'lojas',
      data: {
        id: 'itai',
        nome: 'Loja Fictícia Itaí',
        cidade: 'Itaí',
        mapa: { linkComoChegar: 'PENDENTE: link do Google Maps' },
        ordem: 2,
      },
    },
    {
      id: 'avare',
      collection: 'lojas',
      data: {
        id: 'avare',
        nome: 'Loja Fictícia Avaré',
        cidade: 'Avaré',
        mapa: { linkComoChegar: 'https://maps.app.goo.gl/exemploAvare' },
        ordem: 3,
      },
    },
    {
      id: 'cerqueira-cesar',
      collection: 'lojas',
      data: {
        id: 'cerqueira-cesar',
        nome: 'Loja Fictícia CC',
        cidade: 'Cerqueira César',
        mapa: { linkComoChegar: 'https://maps.app.goo.gl/exemploCC' },
        ordem: 1,
      },
    },
  ];
  const pega = (c: string) => (c === 'lojas' ? lojas : c === 'depoimentos' ? estado.depoimentos : []);
  return {
    ...(await original<object>()),
    getCollection: async (c: string, f?: (e: unknown) => unknown) => (f ? pega(c).filter(f) : [...pega(c)]),
    getEntry: async (a: string | { collection: string; id: string }, b?: string) => {
      const [c, id] = typeof a === 'string' ? [a, b] : [a.collection, a.id];
      return pega(c).find((e) => e.id === id);
    },
  };
});

function dep(id: string, campos: Record<string, unknown>) {
  return {
    id,
    collection: 'depoimentos' as const,
    data: { id, autor: `Autor ${id}`, texto: `Texto fictício ${id}`, origem: 'google', ...campos },
  };
}

const site = (await import('../../../src/data/site')) as {
  depoimentosSecao?: { titulo?: string; origens?: Record<string, string> };
};

async function renderizar(): Promise<string> {
  const mod = (await import('../../../src/components/sections/Depoimentos.astro')) as { default?: unknown };
  expect(mod.default, 'Depoimentos.astro sem export default').toBeTruthy();
  const container = await AstroContainer.create();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return container.renderToString(mod.default as any);
}

const semScripts = (h: string) =>
  h.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');
const txt = (h: string) => semScripts(h).replace(/<[^>]*>/g, ' ').replace(/&amp;/g, '&').replace(/\s+/g, ' ');

/** Trechos HTML de cada [data-depoimento], na ordem do documento. */
function cards(h: string): string[] {
  const limpo = semScripts(h);
  const partes = limpo.split(/(?=<figure\b[^>]*\bdata-depoimento\b)/i).slice(1);
  return partes.map((p) => p.split(/<\/figure>/i)[0]);
}

describe('Depoimentos.astro — coleção vazia (DA-1: seção oculta)', () => {
  beforeEach(() => {
    estado.depoimentos = [];
  });

  it('não renderiza nada: nem <section>, nem <h2>', async () => {
    const html = await renderizar();
    expect(semScripts(html).trim()).toBe('');
    expect(html).not.toMatch(/<section|<h2|id="depoimentos"/i);
  });
});

describe('Depoimentos.astro — com depoimentos', () => {
  beforeEach(() => {
    // Fora de ordem de propósito (ordem esperada: a-google, b-instagram, c-loja).
    estado.depoimentos = [
      dep('c-loja', { autor: 'Cliente Três', texto: 'Texto três', origem: 'loja', lojaId: 'avare' }),
      dep('a-google', { autor: 'Cliente Um', texto: 'Texto um', origem: 'google', cidade: 'Cidade Fictícia Um', nota: 5 }),
      dep('b-instagram', { autor: 'Cliente Dois', texto: 'Texto dois', origem: 'instagram', lojaId: 'itai' }),
    ];
  });

  it('um <section id="depoimentos"> e um único <h2> (data-anim="reveal-lines") igual a depoimentosSecao.titulo', async () => {
    expect(site.depoimentosSecao?.titulo, 'depoimentosSecao.titulo ausente em site.ts').toBeTruthy();
    const html = semScripts(await renderizar());
    expect(html.match(/<section\b/gi) ?? []).toHaveLength(1);
    const abertura = html.match(/<section\b[^>]*>/i)![0];
    expect(abertura).toMatch(/\bid="depoimentos"/);
    const h2 = [...html.matchAll(/<h2\b([^>]*)>([\s\S]*?)<\/h2>/gi)];
    expect(h2).toHaveLength(1);
    expect(h2[0][1], 'título com data-anim="reveal-lines" (mesmo padrão das outras seções)').toMatch(
      /\bdata-anim="reveal-lines"/,
    );
    expect(txt(h2[0][2]).trim()).toBe(site.depoimentosSecao!.titulo);
  });

  it('um contêiner data-anim="stagger" (grade) envolve todos os [data-depoimento]', async () => {
    const html = semScripts(await renderizar());
    const abertura = html.match(/<(?!section\b)([a-z0-9]+)\b[^>]*\bdata-anim="stagger"[^>]*>/i);
    expect(abertura, 'nenhum elemento (fora a <section>) com data-anim="stagger"').not.toBeNull();
    const tag = abertura![1].toLowerCase();
    const inicio = abertura!.index! + abertura![0].length;
    // Acha o fechamento correspondente do contêiner (contando aninhamento da mesma tag).
    const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'gi');
    re.lastIndex = inicio;
    let prof = 1;
    let fim = -1;
    for (let m = re.exec(html); m; m = re.exec(html)) {
      prof += m[1] ? -1 : 1;
      if (prof === 0) {
        fim = m.index;
        break;
      }
    }
    expect(fim, 'contêiner stagger sem fechamento').toBeGreaterThan(-1);
    const dentro = html.slice(inicio, fim);
    expect(dentro.match(/<figure\b[^>]*\bdata-depoimento\b/gi) ?? []).toHaveLength(3);
    expect(html.match(/<figure\b[^>]*\bdata-depoimento\b/gi) ?? []).toHaveLength(3);
    // O stagger não está na própria <section>.
    expect(html.match(/<section\b[^>]*>/i)![0]).not.toMatch(/data-anim="stagger"/);
  });

  it('um card [data-depoimento] por depoimento, com data-tilt, <blockquote> e <figcaption>', async () => {
    const lista = cards(await renderizar());
    expect(lista).toHaveLength(3);
    for (const c of lista) {
      expect(c).toMatch(/\bdata-tilt\b/i);
      expect(c).toMatch(/<blockquote\b/i);
      expect(c).toMatch(/<figcaption\b/i);
    }
  });

  it('ordem estável por id crescente, não pela ordem da coleção', async () => {
    const lista = cards(await renderizar());
    expect(lista.map((c) => c.match(/Cliente (Um|Dois|Três)/)?.[1])).toEqual(['Um', 'Dois', 'Três']);
  });

  it('mostra autor e texto de cada depoimento (o texto dentro do blockquote)', async () => {
    const lista = cards(await renderizar());
    const bloco = (c: string) => txt(c.match(/<blockquote\b[\s\S]*?<\/blockquote>/i)![0]);
    expect(bloco(lista[0])).toContain('Texto um');
    expect(bloco(lista[1])).toContain('Texto dois');
    expect(bloco(lista[2])).toContain('Texto três');
    const legenda = (c: string) => txt(c.match(/<figcaption\b[\s\S]*?<\/figcaption>/i)![0]);
    expect(legenda(lista[0])).toContain('Cliente Um');
    expect(legenda(lista[1])).toContain('Cliente Dois');
  });

  it('mostra a cidade só quando existe', async () => {
    const lista = cards(await renderizar());
    expect(txt(lista[0])).toContain('Cidade Fictícia Um');
    expect(txt(lista[1])).not.toContain('Cidade Fictícia Um');
    expect(txt(lista[1])).not.toMatch(/undefined|null/);
  });

  it('mostra o rótulo legível da origem (google, instagram, loja), vindo de site.ts', async () => {
    const o = site.depoimentosSecao?.origens;
    expect(o, 'depoimentosSecao.origens ausente em site.ts').toBeDefined();
    const lista = cards(await renderizar());
    expect(txt(lista[0])).toContain(o!.google);
    expect(txt(lista[1])).toContain(o!.instagram);
    expect(txt(lista[2])).toContain(o!.loja);
    // Não vaza o valor cru do enum como único indicador.
    expect(semScripts(lista[0])).not.toMatch(/>\s*google\s*</);
  });

  it('mostra o nome da loja quando há lojaId e não inventa quando não há', async () => {
    const lista = cards(await renderizar());
    expect(txt(lista[0])).not.toContain('Loja Fictícia');
    expect(txt(lista[1])).toContain('Loja Fictícia Itaí');
    expect(txt(lista[2])).toContain('Loja Fictícia Avaré');
  });

  it('DA-1: mostra estrelas só quando há nota e renderiza links "Ver avaliações no Google" das lojas com link real', async () => {
    const html = semScripts(await renderizar());
    const lista = cards(html);
    expect(lista[0]).toMatch(/\bdata-nota="5"/);
    expect(lista[0]).toMatch(/\brole="img"/);
    expect(lista[1]).not.toMatch(/\bdata-nota=/);
    expect(lista[2]).not.toMatch(/\bdata-nota=/);

    // Links do Google: na ordem das lojas (CC, Avaré), pulando Itaí (PENDENTE).
    const links = [...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)];
    expect(links).toHaveLength(2);
    expect(links[0][1]).toContain('https://maps.app.goo.gl/exemploCC');
    expect(links[0][1]).toMatch(/target="_blank"/);
    expect(links[0][1]).toMatch(/rel="[^"]*noopener/);
    expect(links[0][1]).toContain('Cerqueira César');
    expect(links[1][1]).toContain('https://maps.app.goo.gl/exemploAvare');
    expect(links[1][1]).toContain('Avaré');
    expect(html).not.toContain('PENDENTE');
  });

  it('visível sem JS, sem preço, sem formulário, sem PENDENTE', async () => {
    const html = semScripts(await renderizar());
    expect(html).not.toMatch(/(?<!aria-)\bhidden\b|display\s*:\s*none|visibility\s*:\s*hidden|opacity\s*:\s*0\b/i);
    expect(html).not.toMatch(/R\$|<form\b|PENDENTE/i);
    expect(html, 'cores só por tokens (nada de cor inline)').not.toMatch(/(?:style|fill|stroke)="[^"]*#[0-9a-f]{3,8}/i);
  });
});
