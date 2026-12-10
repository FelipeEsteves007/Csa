import { existsSync, readdirSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import * as site from '../../src/data/site';

// T034 — Parceiros (SPEC CA07; specs/design.md §2.2). Desktop e Pixel 7, sobre o build.
// Contrato: tests/pages/parceiros.test.ts.

const SECAO = '#parceiros';
const DIR = new URL('../../src/content/parceiros', import.meta.url);
const TOTAL = existsSync(DIR) ? readdirSync(DIR).filter((f) => f.endsWith('.json')).length : 0;
const titulo = (site as { parceirosSecao?: { titulo: string } }).parceirosSecao?.titulo ?? '';

// Seção Parceiros fora da página por enquanto (pedido do usuário, 2026-12-10): estes testes voltam com ela.
test.describe.skip('T034 — parceiros', () => {
  test('a seção Parceiros (fora do menu, T080) fica visível com título, logos e produtos carregados', async ({ page }) => {
    expect(titulo, 'export `parceirosSecao` ausente em site.ts').not.toBe('');
    await page.goto('/', { waitUntil: 'load' });
    await page.locator(SECAO).scrollIntoViewIfNeeded();

    const secao = page.locator(SECAO);
    await expect(secao).toBeInViewport();
    await expect(secao.getByRole('heading', { level: 2, name: titulo })).toBeVisible();

    const itens = secao.locator('[data-parceiro]');
    await expect(itens).toHaveCount(TOTAL);
    for (let i = 0; i < TOTAL; i++) {
      const imgs = itens.nth(i).locator('img');
      expect(await imgs.count(), 'logo + ao menos 1 produto').toBeGreaterThanOrEqual(2);
      for (let j = 0; j < (await imgs.count()); j++) {
        const img = imgs.nth(j);
        await img.scrollIntoViewIfNeeded();
        await expect(img).toBeVisible();
        await expect
          .poll(() => img.evaluate((el) => (el as HTMLImageElement).complete && (el as HTMLImageElement).naturalWidth > 0))
          .toBe(true);
      }
    }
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
    expect(m.existe, '#parceiros ausente').toBe(true);
    expect(m.direita).toBeLessThanOrEqual(m.client);
    expect(m.scroll, `rolagem horizontal: ${m.scroll} > ${m.client}`).toBeLessThanOrEqual(m.client);
  });
});
