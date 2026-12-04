import { expect, test, type Page } from '@playwright/test';
import * as site from '../../src/data/site';

// T032 — Sobre (tasks.md T032; SPEC CA01, CA14; specs/design.md §1.2 e §2.2 item 02).
// Roda nos dois projetos do playwright.config.ts (desktop e celular/Pixel 7), sobre o build (dist/).
// Contrato: ver tests/pages/sobre.test.ts — <section id="sobre" aria-labelledby="sobre-titulo">,
// <h2 id="sobre-titulo">{sobreSecao.titulo}</h2>, texto `sobre` e foto da fachada; fundo --cm-creme, texto marrom.

const textos = (site as { sobreSecao?: { titulo: string } }).sobreSecao;

const SOBRE = '#sobre';
const TOGGLE = '[data-menu-toggle]';

function tituloSecao(): string {
  expect(textos, 'export `sobreSecao` ausente em src/data/site.ts').toBeDefined();
  return textos!.titulo;
}

async function corDoToken(page: Page, token: string, propriedade: 'color' | 'backgroundColor'): Promise<string> {
  return page.evaluate(
    ({ t, p }) => {
      const el = document.createElement('span');
      el.style[p] = `var(${t})`;
      document.body.append(el);
      const cor = getComputedStyle(el)[p];
      el.remove();
      return cor;
    },
    { t: token, p: propriedade },
  );
}

test.describe('T032 — sobre', () => {
  test('o link "Sobre" do menu leva à seção, que fica visível com título, texto e foto', async ({ page }) => {
    const titulo = tituloSecao();
    await page.goto('/', { waitUntil: 'load' });
    // No celular o menu é compacto: abre antes de clicar no link.
    const toggle = page.locator(TOGGLE);
    if (await toggle.isVisible()) await toggle.click();
    await page.locator('[data-header] a[href="#sobre"]').click();

    const secao = page.locator(SOBRE);
    await expect(secao).toBeInViewport();
    await expect(page.getByRole('region', { name: titulo }).and(secao)).toHaveCount(1);
    await expect(secao.getByRole('heading', { level: 2, name: titulo })).toBeVisible();
    await expect(secao).toContainText(site.sobre);

    const foto = secao.locator('img');
    await foto.scrollIntoViewIfNeeded();
    await expect(foto).toBeVisible();
    await expect
      .poll(() => foto.evaluate((img) => (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth > 0))
      .toBe(true);
  });

  test('fundo creme (--cm-creme) com texto marrom (--cm-marrom)', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    const creme = await corDoToken(page, '--cm-creme', 'backgroundColor');
    const marrom = await corDoToken(page, '--cm-marrom', 'color');
    await expect(page.locator(SOBRE)).toHaveCSS('background-color', creme);
    await expect(page.locator(SOBRE)).toHaveCSS('color', marrom);
  });

  test('sem rolagem horizontal causada pela seção', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    await page.locator(SOBRE).scrollIntoViewIfNeeded();
    const m = await page.evaluate((sel) => {
      const r = document.querySelector(sel)?.getBoundingClientRect();
      return {
        existe: !!r,
        direita: r ? Math.round(r.right) : 0,
        scroll: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth,
      };
    }, SOBRE);
    expect(m.existe, '#sobre ausente').toBe(true);
    expect(m.direita, 'a seção passa da largura da tela').toBeLessThanOrEqual(m.client);
    expect(m.scroll, `rolagem horizontal: ${m.scroll} > ${m.client}`).toBeLessThanOrEqual(m.client);
  });

  test.describe('sem JavaScript', () => {
    test.use({ javaScriptEnabled: false });

    test('título e texto continuam visíveis', async ({ page }) => {
      const titulo = tituloSecao();
      await page.goto('/', { waitUntil: 'load' });
      const secao = page.locator(SOBRE);
      await secao.scrollIntoViewIfNeeded();
      await expect(secao.getByRole('heading', { level: 2, name: titulo })).toBeVisible();
      await expect(secao.getByText(site.sobre)).toBeVisible();
    });
  });
});
