import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { rotulos } from '../../src/data/site';
import { elementos, nomeAcessivel, type Elemento } from '../components/contact/helpers';

// T023 — Botão flutuante de WhatsApp (SPEC M02; specs/design.md §2 e §5.1; tasks.md T023).
// Teste sobre o HTML publicado (dist/index.html — o build roda antes dos testes).
//
// Contrato (src/components/layout/WhatsAppFab.astro, incluído em src/pages/index.astro):
//   - exatamente UM elemento com o atributo `data-whatsapp-fab` (identificador estável do FAB);
//   - é <button type="button" data-abre-seletor>: SEMPRE abre o seletor de loja (T021), porque
//     há três lojas — nunca é link wa.me direto, nem quando os números chegarem (DA-5);
//   - nome acessível (aria-label ou texto) contém `rotulos.whatsapp` de src/data/site.ts;
//   - sem href, sem wa.me, sem preço.
// Comportamento visual (fixo no canto, toque ≥ 44px, foco, não cobrir conteúdo): tests/e2e/whatsapp-fab.spec.ts.

const html = readFileSync(fileURLToPath(new URL('../../dist/index.html', import.meta.url)), 'utf8');

const ATRIBUTO_FAB = 'data-whatsapp-fab';

function fabs(): Elemento[] {
  return elementos(html).filter((el) => ATRIBUTO_FAB in el.attrs);
}

/** Trecho bruto do HTML do FAB (da tag de abertura até </button>), para checagens de conteúdo. */
function trechoFab(): string {
  const m = html.match(new RegExp(`<(button|a)\\b[^>]*\\b${ATRIBUTO_FAB}\\b[^>]*>[\\s\\S]*?<\\/\\1>`, 'i'));
  expect(m, `nenhum elemento com ${ATRIBUTO_FAB} em dist/index.html`).not.toBeNull();
  return m![0];
}

describe('T023 — botão flutuante de WhatsApp no HTML publicado', () => {
  it(`existe exatamente um FAB (atributo ${ATRIBUTO_FAB})`, () => {
    expect(fabs(), `esperado 1 <button ${ATRIBUTO_FAB}> na página`).toHaveLength(1);
  });

  it('é <button type="button"> com data-abre-seletor (abre o seletor de loja, T021)', () => {
    const [fab] = fabs();
    expect(fab, 'FAB ausente').toBeDefined();
    expect(fab.tag, 'FAB é <button>, não link').toBe('button');
    expect(fab.attrs.type).toBe('button');
    expect(fab.attrs, 'precisa de data-abre-seletor').toHaveProperty('data-abre-seletor');
    expect(fab.attrs, 'FAB não leva produto (é o contato geral)').not.toHaveProperty('data-produto');
  });

  it('nome acessível contém o rótulo de src/data/site.ts (rotulos.whatsapp)', () => {
    const [fab] = fabs();
    expect(fab, 'FAB ausente').toBeDefined();
    expect(rotulos.whatsapp).toMatch(/WhatsApp/);
    expect(nomeAcessivel(fab)).toContain(rotulos.whatsapp);
    expect(fab.attrs['aria-hidden'], 'FAB não pode ficar escondido de leitores de tela').not.toBe('true');
  });

  it('sem href, sem wa.me e sem preço dentro do FAB', () => {
    const [fab] = fabs();
    expect(fab, 'FAB ausente').toBeDefined();
    expect(fab.attrs).not.toHaveProperty('href');
    const trecho = trechoFab();
    expect(trecho).not.toMatch(/wa\.me/i);
    expect(trecho).not.toMatch(/R\$\s?\d/);
    expect(trecho).not.toMatch(/PENDENTE/);
  });

  it('o FAB não fica dentro do seletor (<dialog id="seletor-loja">)', () => {
    const dialog = html.match(/<dialog\b[^>]*id="seletor-loja"[^>]*>[\s\S]*?<\/dialog>/i);
    expect(dialog, 'seletor da T021 ausente do HTML').not.toBeNull();
    expect(dialog![0]).not.toContain(ATRIBUTO_FAB);
  });
});
