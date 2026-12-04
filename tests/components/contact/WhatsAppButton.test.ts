import { describe, expect, it, vi } from 'vitest';
import { buildWhatsAppUrl } from '../../../src/scripts/whatsapp';
import { lojaFicticia, nomeAcessivel, renderizar, tokens, unicoElemento } from './helpers';

// T022 — Botão "Chamar no WhatsApp" (SPEC CA03; tasks.md T022).
// Contrato: src/components/contact/WhatsAppButton.astro, props { lojaId?, produto?, rotulo?, class? }.
//   - sem lojaId                      → <button type="button" data-abre-seletor> (abre o seletor da T021)
//   - lojaId com WhatsApp válido      → <a href="https://wa.me/..." target="_blank" rel="noopener noreferrer">
//   - lojaId com WhatsApp PENDENTE    → cai no seletor (nunca link quebrado, nunca erro no build)
//   - lojaId inexistente              → erro no build (bug de código, falha alta)
//
// As lojas aqui são FICTÍCIAS: `astro:content` é substituído só neste arquivo, para cobrir o caso
// "WhatsApp válido" que os dados reais ainda não têm (DA-5). O componente pode usar getCollection
// ou getEntry. O comportamento com os dados reais está em contact-buttons-dados-reais.test.ts.

vi.mock('astro:content', async (original) => {
  const { colecaoFalsa: falsa, lojaFicticia: loja } = await import('./helpers');
  return {
    ...(await original<object>()),
    ...falsa([
      loja('loja-teste-a', { nome: 'Loja Teste A', cidade: 'Cidade Fictícia Á', whatsapp: '5514999990001', ordem: 1 }),
      loja('loja-teste-b', { nome: 'Loja Teste B', cidade: 'Outra Cidade', whatsapp: '551433330000', ordem: 2 }),
      loja('loja-teste-pendente', {
        nome: 'Loja Teste Pendente',
        cidade: 'Cidade Pendente',
        whatsapp: 'PENDENTE: WhatsApp fictício de teste (DA-5)',
        ordem: 3,
      }),
    ]),
  };
});

// Mesmos dados do mock, para calcular o href esperado com a função real da T020.
const LOJA_A = lojaFicticia('loja-teste-a', { nome: 'Loja Teste A', cidade: 'Cidade Fictícia Á', whatsapp: '5514999990001' }).data as unknown as {
  nome: string;
  cidade: string;
  whatsapp: string;
};
const LOJA_B = lojaFicticia('loja-teste-b', { nome: 'Loja Teste B', cidade: 'Outra Cidade', whatsapp: '551433330000' }).data as unknown as {
  nome: string;
  cidade: string;
  whatsapp: string;
};

const ROTULO_PADRAO = 'Chamar no WhatsApp';

function esperaSeletor(html: string, produto?: string) {
  const el = unicoElemento(html);
  expect(el.tag, 'sem loja definida deve ser <button>, não link').toBe('button');
  expect(el.attrs.type).toBe('button');
  expect(el.attrs, 'precisa de data-abre-seletor para abrir o seletor (T021)').toHaveProperty('data-abre-seletor');
  expect(el.attrs).not.toHaveProperty('href');
  expect(html, 'nenhum link wa.me quando o destino é o seletor').not.toMatch(/wa\.me/);
  if (produto === undefined) {
    expect(el.attrs).not.toHaveProperty('data-produto');
  } else {
    expect(el.attrs['data-produto']).toBe(produto);
  }
  return el;
}

describe('WhatsAppButton.astro — sem lojaId abre o seletor (CA03)', () => {
  it('renderiza <button type="button" data-abre-seletor> sem href wa.me', async () => {
    esperaSeletor(await renderizar('WhatsAppButton', {}));
  });

  it('com produto, leva data-produto (o seletor reescreve a mensagem)', async () => {
    esperaSeletor(await renderizar('WhatsAppButton', { produto: 'Colchão Teste & Box Ç' }), 'Colchão Teste & Box Ç');
  });

  it('rótulo padrão "Chamar no WhatsApp" e nome acessível presente', async () => {
    const el = esperaSeletor(await renderizar('WhatsAppButton', {}));
    expect(el.texto).toContain(ROTULO_PADRAO);
    expect(nomeAcessivel(el)).toMatch(/whatsapp/i);
  });

  it('rotulo substitui o texto padrão', async () => {
    const el = esperaSeletor(await renderizar('WhatsAppButton', { rotulo: 'Quero este produto' }));
    expect(el.texto).toContain('Quero este produto');
    expect(el.texto).not.toContain(ROTULO_PADRAO);
  });

  it('sem ariaLabel não renderiza aria-label; com ariaLabel renderiza (botão e link)', async () => {
    expect(esperaSeletor(await renderizar('WhatsAppButton', {})).attrs).not.toHaveProperty('aria-label');
    const rotulo = 'Chamar no WhatsApp sobre Cama Teste & Ç';
    const botao = unicoElemento(await renderizar('WhatsAppButton', { ariaLabel: rotulo }));
    expect(botao.attrs['aria-label']).toBe(rotulo);
    expect(botao.texto, 'texto visível continua o rótulo').toContain(ROTULO_PADRAO);
    const link = unicoElemento(await renderizar('WhatsAppButton', { lojaId: 'loja-teste-a', ariaLabel: rotulo }));
    expect(link.tag).toBe('a');
    expect(link.attrs['aria-label']).toBe(rotulo);
  });

  it('class é aplicada ao botão', async () => {
    const el = esperaSeletor(await renderizar('WhatsAppButton', { class: 'classe-teste-x' }));
    expect(tokens(el.attrs.class)).toContain('classe-teste-x');
  });
});

describe('WhatsAppButton.astro — com lojaId de WhatsApp válido vai direto (CA03)', () => {
  function esperaLinkDireto(html: string, href: string) {
    const el = unicoElemento(html);
    expect(el.tag, 'com loja definida deve ser link <a>').toBe('a');
    expect(el.attrs.href).toBe(href);
    expect(el.attrs.target, 'abre em nova aba').toBe('_blank');
    expect(tokens(el.attrs.rel)).toEqual(expect.arrayContaining(['noopener', 'noreferrer']));
    expect(el.attrs, 'link direto não abre o seletor').not.toHaveProperty('data-abre-seletor');
    return el;
  }

  it('href = buildWhatsAppUrl(loja) — número e mensagem da loja certa', async () => {
    const html = await renderizar('WhatsAppButton', { lojaId: 'loja-teste-a' });
    esperaLinkDireto(html, buildWhatsAppUrl(LOJA_A));
  });

  it('loja certa: outro lojaId gera outro número', async () => {
    const a = unicoElemento(await renderizar('WhatsAppButton', { lojaId: 'loja-teste-a' }));
    const b = esperaLinkDireto(await renderizar('WhatsAppButton', { lojaId: 'loja-teste-b' }), buildWhatsAppUrl(LOJA_B));
    expect(a.attrs.href).not.toBe(b.attrs.href);
    expect(String(b.attrs.href)).toMatch(/^https:\/\/wa\.me\/551433330000\?text=/);
  });

  it('com produto, a mensagem cita o produto (buildWhatsAppUrl(loja, { produto }))', async () => {
    const html = await renderizar('WhatsAppButton', { lojaId: 'loja-teste-a', produto: 'Guarda-Roupa Teste & Ç?' });
    esperaLinkDireto(html, buildWhatsAppUrl(LOJA_A, { produto: 'Guarda-Roupa Teste & Ç?' }));
  });

  it('rótulo padrão, rotulo e class também valem no link', async () => {
    const padrao = unicoElemento(await renderizar('WhatsAppButton', { lojaId: 'loja-teste-a' }));
    expect(padrao.texto).toContain(ROTULO_PADRAO);
    expect(nomeAcessivel(padrao)).toMatch(/whatsapp/i);

    const custom = unicoElemento(
      await renderizar('WhatsAppButton', { lojaId: 'loja-teste-a', rotulo: 'Falar com a loja', class: 'classe-teste-y' }),
    );
    expect(custom.texto).toContain('Falar com a loja');
    expect(tokens(custom.attrs.class)).toContain('classe-teste-y');
  });
});

describe('WhatsAppButton.astro — lojaId com WhatsApp PENDENTE cai no seletor', () => {
  it('não gera link quebrado nem lança erro: vira <button data-abre-seletor>', async () => {
    esperaSeletor(await renderizar('WhatsAppButton', { lojaId: 'loja-teste-pendente' }));
  });

  it('mantém o produto no seletor', async () => {
    esperaSeletor(
      await renderizar('WhatsAppButton', { lojaId: 'loja-teste-pendente', produto: 'Sofá Teste' }),
      'Sofá Teste',
    );
  });

  it('não vaza o texto "PENDENTE" no botão', async () => {
    const html = await renderizar('WhatsAppButton', { lojaId: 'loja-teste-pendente' });
    expect(html).not.toMatch(/PENDENTE/);
  });
});

describe('WhatsAppButton.astro — lojaId inexistente', () => {
  it('falha alto no build (erro), em vez de renderizar algo silenciosamente', async () => {
    // Garante que o erro vem do lojaId, não do componente ausente.
    await renderizar('WhatsAppButton', { lojaId: 'loja-teste-a' });
    await expect(renderizar('WhatsAppButton', { lojaId: 'loja-que-nao-existe' })).rejects.toThrow();
  });
});
