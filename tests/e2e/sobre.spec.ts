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

  test('texto marrom (--cm-marrom)', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    const marrom = await corDoToken(page, '--cm-marrom', 'color');
    await expect(page.locator(SOBRE)).toHaveCSS('color', marrom);
  });

  // T043: com motion ativo a seção é transparente e o creme vem da camada do palco de fundo.
  test('com animação: seção transparente e camada creme (--cm-creme) com opacidade ≈ 1 quando a Sobre ocupa a tela', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('html')).toHaveAttribute('data-motion', /completo|movel/);
    await expect(page.locator('html')).toHaveAttribute('data-fundo-ativo', /.*/);
    const creme = await corDoToken(page, '--cm-creme', 'backgroundColor');
    await expect(page.locator(SOBRE)).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    for (let i = 0; i < 3; i++) {
      await page.evaluate((s) => {
        const topo = document.querySelector(s)!.getBoundingClientRect().top - 0.2 * window.innerHeight;
        window.scrollTo({ top: Math.max(0, window.scrollY + topo), behavior: 'instant' as ScrollBehavior });
      }, SOBRE);
      await page.waitForTimeout(150);
    }
    const camada = page.locator('[data-anim="fundo"] [data-fundo-camada="creme"]');
    await expect(camada).toHaveCSS('background-color', creme);
    await expect
      .poll(() => camada.evaluate((el) => Number(getComputedStyle(el).opacity)), { timeout: 8000, intervals: [100, 200, 400] })
      .toBeGreaterThan(0.99);
  });

  test.describe('reduced-motion', () => {
    test.use({ reducedMotion: 'reduce' });

    test('fundo creme sólido na própria seção', async ({ page }) => {
      await page.goto('/', { waitUntil: 'load' });
      const creme = await corDoToken(page, '--cm-creme', 'backgroundColor');
      await expect(page.locator(SOBRE)).toHaveCSS('background-color', creme);
    });
  });

  test.describe('fundo sem JavaScript', () => {
    test.use({ javaScriptEnabled: false });

    test('fundo creme sólido na própria seção', async ({ page }) => {
      await page.goto('/', { waitUntil: 'load' });
      // sem JS não dá para criar o span de medição: valor do token em tokens.css (--cm-creme: #F7F0E6)
      await expect(page.locator(SOBRE)).toHaveCSS('background-color', 'rgb(247, 240, 230)');
    });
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
