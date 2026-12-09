import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { experimental_AstroContainer as AstroContainer } from 'astro/container';
import { describe, expect, it } from 'vitest';
import { rotulos } from '../../../src/data/site';
import { elementos, nomeAcessivel, tokens } from '../contact/helpers';

// T037 + T089 — LazyMap.astro (SPEC F04, CA10, CA11; DA-16) com os DADOS REAIS das lojas.
// Contrato (T089): <div data-mapa data-mapa-loja="<id>"> com apenas a barra de ações:
//   - (se endereço real) <button type="button" data-ver-mapa data-mapa-consulta="<endereco>"
//       data-mapa-titulo="<titulo>" data-mapa-cidade="<cidade>" data-mapa-endereco="<endereco>"
//       data-mapa-como-chegar="<link>" aria-haspopup="dialog" aria-controls="mapa-loja"> "Ver mapa";
//   - (se link real) <a data-como-chegar href target=_blank rel="noopener noreferrer"> "Como chegar";
//   - NÃO renderiza [data-mapa-quadro] dentro do card (o quadro fica no modal único <dialog id="mapa-loja">);
//   - nenhum dos dois: string vazia.
// NUNCA há iframe nem URL de embed/Google no HTML: o iframe só nasce no clique.
// Prop `loja` = entrada da coleção ({ id, data }).

type Dados = { id: string; cidade: string; endereco: string; mapa: { linkComoChegar: string } };

function entrada(id: string) {
  const data = JSON.parse(
    readFileSync(join(process.cwd(), 'src', 'content', 'lojas', `${id}.json`), 'utf8'),
  ) as Dados;
  return { id: data.id, collection: 'lojas' as const, data };
}

async function renderizar(loja: unknown): Promise<string> {
  const mod = (await import('../../../src/components/map/LazyMap.astro')) as { default?: unknown };
  expect(mod.default, 'LazyMap.astro sem export default').toBeTruthy();
  const container = await AstroContainer.create();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  return container.renderToString(mod.default as any, { props: { loja } });
}

const PROIBIDOS = [/<iframe/i, /\/maps\/embed/i, /output=embed/i, /maps\.googleapis/i, /maps\.gstatic/i];

function comMapa(id: string) {
  describe(`loja ${id} (endereço e link reais)`, () => {
    const loja = entrada(id);

    it('raiz [data-mapa] com o id da loja', async () => {
      const html = await renderizar(loja);
      expect(html).toMatch(/<div\b[^>]*\bdata-mapa\b/);
      expect(html).toMatch(new RegExp(`data-mapa-loja="${id}"`));
    });

    it('botão "Ver mapa" com a consulta = endereço e nome acessível com a cidade', async () => {
      const html = await renderizar(loja);
      const botoes = elementos(html).filter((e) => 'data-ver-mapa' in e.attrs);
      expect(botoes).toHaveLength(1);
      const b = botoes[0];
      expect(b.tag).toBe('button');
      expect(b.attrs.type).toBe('button');
      expect(b.attrs['data-mapa-consulta']).toBe(loja.data.endereco);
      expect(b.texto).toBe(rotulos.verMapa);
      expect(b.attrs['aria-label']).toBe(rotulos.verMapaDe(loja.data.cidade));
    });

    it('link "Como chegar" em nova aba, seguro, com a cidade no nome acessível', async () => {
      const html = await renderizar(loja);
      const links = elementos(html).filter((e) => 'data-como-chegar' in e.attrs);
      expect(links).toHaveLength(1);
      const a = links[0];
      expect(a.tag).toBe('a');
      expect(a.attrs.href).toBe(loja.data.mapa.linkComoChegar);
      expect(a.attrs.target).toBe('_blank');
      expect(tokens(a.attrs.rel)).toEqual(expect.arrayContaining(['noopener', 'noreferrer']));
      expect(a.texto).toContain(rotulos.comoChegar);
      expect(nomeAcessivel(a)).toContain(loja.data.cidade);
      expect(a.attrs['aria-label'] ?? a.texto).toContain(rotulos.comoChegarA(loja.data.cidade));
    });

    it('CA10: sem iframe nem URL de embed/Google carregável; sem PENDENTE', async () => {
      const html = await renderizar(loja);
      for (const re of PROIBIDOS) expect(html, String(re)).not.toMatch(re);
      expect(html).not.toMatch(/\bsrc="https?:/i);
      expect(html).not.toMatch(/PENDENTE/);
    });

    it('placeholder decorativo local: nenhuma <img> externa', async () => {
      const html = await renderizar(loja);
      expect(html).not.toMatch(/<img\b[^>]*\bsrc="https?:/i);
    });

    it('T089: botão [data-ver-mapa] aponta para dialog#mapa-loja com metadados da loja e NÃO renderiza [data-mapa-quadro] no card', async () => {
      const html = await renderizar(loja);
      expect(html, '[data-mapa-quadro] não deve ficar dentro de LazyMap.astro (fica no modal único)').not.toMatch(
        /\bdata-mapa-quadro\b/i,
      );

      const botoes = elementos(html).filter((e) => 'data-ver-mapa' in e.attrs);
      expect(botoes).toHaveLength(1);
      const b = botoes[0];
      expect(b.attrs['aria-haspopup']).toBe('dialog');
      expect(b.attrs['aria-controls']).toBe('mapa-loja');
      expect(b.attrs['data-mapa-consulta']).toBe(loja.data.endereco);
      expect(b.attrs['data-mapa-titulo']).toBe(rotulos.tituloMapa(loja.data.cidade));
      expect(b.attrs['data-mapa-cidade']).toBe(loja.data.cidade);
      expect(b.attrs['data-mapa-endereco']).toBe(loja.data.endereco);
      expect(b.attrs['data-mapa-como-chegar']).toBe(loja.data.mapa.linkComoChegar);
    });
  });
}

comMapa('cerqueira-cesar');
comMapa('itai');
comMapa('avare');

describe('casos parciais (lojas fictícias)', () => {
  const base = entrada('avare');
  const pend = 'PENDENTE: fictício';

  it('nenhum dos dois (endereço e link PENDENTE): não renderiza nada', async () => {
    const html = await renderizar({
      ...base,
      data: { ...base.data, endereco: pend, mapa: { linkComoChegar: pend } },
    });
    expect(html.trim()).toBe('');
  });

  it('só endereço: botão sim, link não', async () => {
    const html = await renderizar({
      ...base,
      data: { ...base.data, mapa: { linkComoChegar: pend } },
    });
    const els = elementos(html);
    expect(els.filter((e) => 'data-ver-mapa' in e.attrs)).toHaveLength(1);
    expect(els.filter((e) => 'data-como-chegar' in e.attrs)).toHaveLength(0);
    expect(html).not.toMatch(/PENDENTE/);
  });

  it('só link: link sim, botão não', async () => {
    const html = await renderizar({ ...base, data: { ...base.data, endereco: pend } });
    const els = elementos(html);
    expect(els.filter((e) => 'data-ver-mapa' in e.attrs)).toHaveLength(0);
    expect(els.filter((e) => 'data-como-chegar' in e.attrs)).toHaveLength(1);
    expect(html).not.toMatch(/PENDENTE/);
  });
});
