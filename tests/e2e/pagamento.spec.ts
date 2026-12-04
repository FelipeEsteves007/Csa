import { expect, test } from '@playwright/test';
import * as site from '../../src/data/site';

// T035 — Pagamento, entrega e montagem (SPEC CA08; specs/design.md §2.2 item 05). Desktop e Pixel 7, sobre o build.
// Contrato: tests/pages/pagamento.test.ts.

const SECAO = '#pagamento';
const titulo = (site as { pagamentoSecao?: { titulo: string } }).pagamentoSecao?.titulo ?? '';
const itens = [...site.pagamento, ...site.servicos];

test.describe('T035 — pagamento', () => {
  test('o link "Pagamento e entrega" do menu leva à seção com título e todos os itens visíveis', async ({ page }) => {
    expect(titulo, 'export `pagamentoSecao` ausente em site.ts').not.toBe('');
    await page.goto('/', { waitUntil: 'load' });
    const toggle = page.locator('[data-menu-toggle]');
    if (await toggle.isVisible()) await toggle.click();
    await page.locator('[data-header] a[href="#pagamento"]').click();

    const secao = page.locator(SECAO);
    await expect(secao).toBeInViewport();
    await expect(secao.getByRole('heading', { level: 2, name: titulo })).toBeVisible();
    for (const item of itens) {
      const li = secao.locator('li', { hasText: item });
      await li.first().scrollIntoViewIfNeeded();
      await expect(li.first()).toBeVisible();
    }
  });

  test('itens visíveis com JavaScript desligado', async ({ browser, baseURL }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false, baseURL });
    const page = await ctx.newPage();
    await page.goto('/', { waitUntil: 'load' });
    for (const item of itens) {
      await expect(page.locator(SECAO).locator('li', { hasText: item }).first()).toBeVisible();
    }
    await ctx.close();
  });

  test('sem rolagem horizontal causada pela seção', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    await page.locator(SECAO).scrollIntoViewIfNeeded();
    const m = await page.evaluate((sel) => {
      const r = document.querySelector(sel)?.getBoundingClientRect();
      return {
        existe: !!r,
        direita: r ? Math.round(r.right) : 0,
        scroll: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth,
      };
    }, SECAO);
    expect(m.existe, '#pagamento ausente').toBe(true);
    expect(m.direita).toBeLessThanOrEqual(m.client);
    expect(m.scroll, `rolagem horizontal: ${m.scroll} > ${m.client}`).toBeLessThanOrEqual(m.client);
  });
});
