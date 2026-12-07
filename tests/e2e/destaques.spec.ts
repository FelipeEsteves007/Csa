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
    // T080: abaixo de 900px o nav some (só logo + "Fale com a loja"); no celular, rola até a seção.
    const link = page.locator('[data-header] nav a[href="#destaques"]');
    if (await link.isVisible()) await link.click();
    else await page.locator('#destaques').scrollIntoViewIfNeeded();

    const secao = page.locator(SECAO);
    await expect(secao).toBeInViewport();
    await expect(secao.getByRole('heading', { level: 2, name: titulo })).toBeVisible();

    const cards = secao.locator('li[data-produto-id]');
    await expect(cards).toHaveCount(TOTAL);
    // Desktop com faixa horizontal presa (data-motion="completo"): os cards da direita só entram na viewport
    // ao rolar pela trava; as imagens são lazy, então o visitante só as "alcança" rolando até o card.
    const faixaAtiva = (await page.locator('html').getAttribute('data-motion')) === 'completo';
    if (faixaAtiva) {
      // espera a rolagem da âncora assentar (Lenis) antes de avançar pela trava
      await expect.poll(() => page.evaluate((s) => Math.abs(document.querySelector(s)!.getBoundingClientRect().top), SECAO), { timeout: 8000 }).toBeLessThan(120);
    }
    const cardNaViewport = (i: number) =>
      cards.nth(i).evaluate((el) => {
        const b = el.getBoundingClientRect();
        return b.width > 0 && b.left >= -1 && b.right <= window.innerWidth + 1;
      });
    for (let i = 0; i < TOTAL; i++) {
      if (faixaAtiva) {
        for (let passo = 0; passo < 80 && !(await cardNaViewport(i)); passo++) {
          await page.evaluate(() => window.scrollBy({ top: 120, behavior: 'instant' as ScrollBehavior }));
          await page.waitForTimeout(50);
        }
        expect(await cardNaViewport(i), `card ${i} não entrou na viewport ao rolar pela trava`).toBe(true);
      }
      const img = cards.nth(i).locator('img');
      if (!faixaAtiva) await img.scrollIntoViewIfNeeded();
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
