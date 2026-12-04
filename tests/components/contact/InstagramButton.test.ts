import { describe, expect, it, vi } from 'vitest';
import { elementos, nomeAcessivel, renderizar, tokens, unicoElemento } from './helpers';

// T022 — Botão de Instagram da loja (SPEC CA04: cada botão de Instagram abre o perfil correto
// da respectiva loja em nova aba; tasks.md: `instagram.com/<handle>` com rel="noopener").
// Contrato: src/components/contact/InstagramButton.astro, props { lojaId, rotulo?, class? }.
//   - handle válido     → <a href="https://www.instagram.com/<handle>/" target="_blank" rel="noopener noreferrer">
//                         com nome acessível que cita "Instagram" e a loja (nome ou cidade)
//   - handle PENDENTE   → não renderiza nada (nem link quebrado, nem texto "PENDENTE")
//   - lojaId inexistente → erro no build
//
// Lojas FICTÍCIAS (só existem neste arquivo); `astro:content` é substituído aqui. O comportamento
// com os dados reais está em contact-buttons-dados-reais.test.ts.

vi.mock('astro:content', async (original) => {
  const { colecaoFalsa: falsa, lojaFicticia: loja } = await import('./helpers');
  return {
    ...(await original<object>()),
    ...falsa([
      loja('loja-teste-a', { nome: 'Loja Teste A', cidade: 'Cidade Fictícia Á', instagram: 'loja.teste_a', ordem: 1 }),
      loja('loja-teste-b', { nome: 'Loja Teste B', cidade: 'Outra Cidade', instagram: 'lojatesteb', ordem: 2 }),
      loja('loja-teste-pendente', {
        nome: 'Loja Teste Pendente',
        cidade: 'Cidade Pendente',
        instagram: 'PENDENTE: Instagram fictício de teste (DA-2)',
        ordem: 3,
      }),
    ]),
  };
});

function esperaLinkInstagram(html: string, handle: string) {
  const el = unicoElemento(html);
  expect(el.tag, 'botão de Instagram é link <a>').toBe('a');
  expect(el.attrs.href).toBe(`https://www.instagram.com/${handle}/`);
  expect(el.attrs.target, 'abre em nova aba').toBe('_blank');
  expect(tokens(el.attrs.rel)).toEqual(expect.arrayContaining(['noopener', 'noreferrer']));
  expect(el.attrs, 'Instagram não abre o seletor de WhatsApp').not.toHaveProperty('data-abre-seletor');
  return el;
}

/** HTML sem comentários nem espaços: o que sobra quando o componente "não renderiza nada". */
function semConteudo(html: string): string {
  return html.replace(/<!--[\s\S]*?-->/g, '').trim();
}

describe('InstagramButton.astro — handle válido abre o perfil da loja (CA04)', () => {
  it('href = https://www.instagram.com/<handle>/, nova aba, rel noopener noreferrer', async () => {
    esperaLinkInstagram(await renderizar('InstagramButton', { lojaId: 'loja-teste-a' }), 'loja.teste_a');
  });

  it('loja certa: outro lojaId abre outro perfil', async () => {
    const a = esperaLinkInstagram(await renderizar('InstagramButton', { lojaId: 'loja-teste-a' }), 'loja.teste_a');
    const b = esperaLinkInstagram(await renderizar('InstagramButton', { lojaId: 'loja-teste-b' }), 'lojatesteb');
    expect(a.attrs.href).not.toBe(b.attrs.href);
  });

  it('nome acessível cita "Instagram" e a loja (nome ou cidade)', async () => {
    for (const [lojaId, nome, cidade] of [
      ['loja-teste-a', 'Loja Teste A', 'Cidade Fictícia Á'],
      ['loja-teste-b', 'Loja Teste B', 'Outra Cidade'],
    ] as const) {
      const el = unicoElemento(await renderizar('InstagramButton', { lojaId }));
      const nomeAc = nomeAcessivel(el);
      expect(nomeAc, `nome acessível de ${lojaId}`).toMatch(/instagram/i);
      expect(
        nomeAc.includes(nome) || nomeAc.includes(cidade),
        `nome acessível "${nomeAc}" deve citar "${nome}" ou "${cidade}" (são três lojas; o leitor de tela precisa saber qual)`,
      ).toBe(true);
    }
  });

  it('rotulo substitui o texto visível e continua dentro do nome acessível (WCAG 2.5.3)', async () => {
    const el = esperaLinkInstagram(
      await renderizar('InstagramButton', { lojaId: 'loja-teste-a', rotulo: 'Siga a loja' }),
      'loja.teste_a',
    );
    expect(el.texto).toContain('Siga a loja');
    expect(nomeAcessivel(el)).toContain('Siga a loja');
  });

  it('class é aplicada ao link', async () => {
    const el = unicoElemento(await renderizar('InstagramButton', { lojaId: 'loja-teste-a', class: 'classe-teste-z' }));
    expect(tokens(el.attrs.class)).toContain('classe-teste-z');
  });
});

describe('InstagramButton.astro — handle PENDENTE não renderiza nada', () => {
  it('sem link, sem botão, sem HTML', async () => {
    const html = await renderizar('InstagramButton', { lojaId: 'loja-teste-pendente' });
    expect(elementos(html)).toHaveLength(0);
    expect(semConteudo(html), `esperado HTML vazio, veio:\n${html}`).toBe('');
  });

  it('não lança erro no build e não vaza "PENDENTE" nem instagram.com', async () => {
    const html = await renderizar('InstagramButton', { lojaId: 'loja-teste-pendente', rotulo: 'Siga a loja' });
    expect(html).not.toMatch(/PENDENTE/);
    expect(html).not.toMatch(/instagram\.com/);
  });
});

describe('InstagramButton.astro — lojaId inexistente', () => {
  it('falha alto no build (erro), em vez de sumir silenciosamente', async () => {
    // Garante que o erro vem do lojaId, não do componente ausente.
    await renderizar('InstagramButton', { lojaId: 'loja-teste-a' });
    await expect(renderizar('InstagramButton', { lojaId: 'loja-que-nao-existe' })).rejects.toThrow();
  });
});
