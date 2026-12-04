import { readdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import * as site from '../../src/data/site';

// T033 — Destaques (SPEC CA01, CA05, CA03; specs/design.md §2.2 item 03).
// Roda em desktop e Pixel 7, sobre o build. Contrato: tests/pages/destaques.test.ts.

const SECAO = '#destaques';
const TOTAL = readdirSync(new URL('../../src/content/produtos', import.meta.url)).filter((f) => f.endsWith('.json')).length;
const titulo = (site as { destaquesSecao?: { titulo: string } }).destaquesSecao?.titulo ?? '';

test.describe('T033 — destaques', () => {
  test('o link "Destaques" do menu leva à seção com título e um card por produto, com imagem carregada', async ({ page }) => {
    expect(titulo, 'export `destaquesSecao` ausente em site.ts').not.toBe('');
    await page.goto('/', { waitUntil: 'load' });
    const toggle = page.locator('[data-menu-toggle]');
    if (await toggle.isVisible()) await toggle.click();
    await page.locator('[data-header] a[href="#destaques"]').click();

    const secao = page.locator(SECAO);
    await expect(secao).toBeInViewport();
    await expect(secao.getByRole('heading', { level: 2, name: titulo })).toBeVisible();

    const cards = secao.locator('li[data-produto-id]');
    await expect(cards).toHaveCount(TOTAL);
    for (let i = 0; i < TOTAL; i++) {
      const img = cards.nth(i).locator('img');
      await img.scrollIntoViewIfNeeded();
      await expect(img).toBeVisible();
      await expect
        .poll(() => img.evaluate((el) => (el as HTMLImageElement).complete && (el as HTMLImageElement).naturalWidth > 0))
        .toBe(true);
    }
  });

  test('os cards são só para ver: sem botão de WhatsApp nem link wa.me (DA-7)', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    const secao = page.locator(SECAO);
    await expect(secao.locator('[data-abre-seletor]')).toHaveCount(0);
    await expect(secao.locator('a[href*="wa.me"]')).toHaveCount(0);
    await expect(secao.locator('button')).toHaveCount(0);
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
    expect(m.existe, '#destaques ausente').toBe(true);
    expect(m.direita).toBeLessThanOrEqual(m.client);
    expect(m.scroll, `rolagem horizontal: ${m.scroll} > ${m.client}`).toBeLessThanOrEqual(m.client);
  });
});
