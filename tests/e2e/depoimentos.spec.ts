import { expect, test } from '@playwright/test';
import * as site from '../../src/data/site';

// DA-1 — Seção Depoimentos (avaliações reais do Google, 5 estrelas, botão "Ver avaliações no Google"
// e efeito 3D de inclinação no mouse `[data-tilt]`, igual aos Destaques).

function ehCelular(): boolean {
  return test.info().project.name === 'celular';
}

test.describe('DA-1 — Depoimentos do Google na página', () => {
  test('exibe os cards de avaliações reais com 5 estrelas e os links "Ver avaliações no Google"', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    const secao = page.locator('#depoimentos');
    await expect(secao).toBeVisible();
    await secao.scrollIntoViewIfNeeded();

    const cards = secao.locator('figure[data-depoimento]');
    await expect(cards).toHaveCount(6);

    // Cada card tem 5 estrelas acessíveis e texto real sem PENDENTE ou preço.
    const estrelas = secao.locator('[data-nota="5"]');
    await expect(estrelas).toHaveCount(6);
    await expect(secao).not.toContainText(/PENDENTE|R\$|parcelamento/i);

    // Links "Ver avaliações no Google" das lojas com Maps real (Cerqueira César, Itaí e Avaré).
    const blocoGoogle = secao.locator('[data-depoimentos-google]');
    await expect(blocoGoogle).toBeVisible();
    await expect(blocoGoogle).toContainText(site.depoimentosSecao.verNoGoogle);

    const links = blocoGoogle.locator('a');
    await expect(links).toHaveCount(3);
    for (let i = 0; i < 3; i++) {
      const a = links.nth(i);
      await expect(a).toHaveAttribute('target', '_blank');
      await expect(a).toHaveAttribute('rel', /noopener/);
      await expect(a).toHaveAttribute('href', /^https:\/\/maps\.app\.goo\.gl\//);
    }

    // Cabeçalhos de Depoimentos e Parceiros centralizados, sem subtítulo sobreposto ou jogado pro lado.
    for (const [sec, tit, sub] of [
      ['#depoimentos', '.depoimentos__titulo', '.depoimentos__subtitulo'],
      ['#parceiros', '.parceiros__titulo', '.parceiros__subtitulo'],
    ] as const) {
      const med = await page.evaluate(
        ({ sec, tit, sub }) => {
          const s = document.querySelector<HTMLElement>(sec)!;
          const h = s.querySelector<HTMLElement>(tit)!;
          const p = s.querySelector<HTMLElement>(sub)!;
          const rh = h.getBoundingClientRect();
          const rp = p.getBoundingClientRect();
          const rs = s.getBoundingClientRect();
          return {
            alinhamento: getComputedStyle(p).textAlign,
            abaixo: rp.top >= rh.bottom - 1,
            centroDiff: Math.abs((rp.left + rp.width / 2) - (rs.left + rs.width / 2)),
          };
        },
        { sec, tit, sub },
      );
      expect(med.alinhamento, `${sec} subtítulo centralizado`).toBe('center');
      expect(med.abaixo, `${sec} subtítulo abaixo do título`).toBe(true);
      expect(med.centroDiff, `${sec} subtítulo centralizado na seção`).toBeLessThanOrEqual(4);
    }
  });

  test('desktop: mover o mouse inclina o card de avaliação em 3D e sair zera o transform', async ({ page }) => {
    test.skip(ehCelular(), 'só desktop com hover');
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.goto('/', { waitUntil: 'load' });

    const card = page.locator('#depoimentos figure[data-tilt]').first();
    await card.scrollIntoViewIfNeeded();
    await expect(card).toBeVisible();
    // Aguarda a animação de entrada (stagger, 0,7s + clearProps) concluir antes de testar o tilt.
    await expect
      .poll(() =>
        card.evaluate((el) => ({
          op: getComputedStyle(el).opacity,
          tr: (el as HTMLElement).style.transform,
        })),
      )
      .toEqual({ op: '1', tr: '' });

    const box = await card.boundingBox();
    expect(box).not.toBeNull();

    await page.mouse.move(box!.x + box!.width * 0.85, box!.y + box!.height * 0.15);
    await expect
      .poll(() => card.evaluate((el) => (el as HTMLElement).style.transform))
      .toContain('rotateY(');

    await page.mouse.move(5, 5);
    await expect
      .poll(() => card.evaluate((el) => (el as HTMLElement).style.transform))
      .toBe('');
  });

  test('celular: não aplica rotação 3D ao tocar', async ({ page }) => {
    test.skip(!ehCelular(), 'só celular');
    await page.goto('/', { waitUntil: 'load' });
    const card = page.locator('#depoimentos figure[data-tilt]').first();
    await card.scrollIntoViewIfNeeded();
    await card.tap();
    await page.waitForTimeout(150);
    expect(await card.evaluate((el) => (el as HTMLElement).style.transform)).toBe('');
  });
});

test.describe('DA-1 — [data-tilt] em Depoimentos desligado com prefers-reduced-motion', () => {
  test.use({ reducedMotion: 'reduce', viewport: { width: 1280, height: 800 } });

  test('não aplica rotação 3D nos cards de avaliação', async ({ page }) => {
    test.skip(ehCelular(), 'só desktop');
    await page.goto('/', { waitUntil: 'load' });
    const card = page.locator('#depoimentos figure[data-tilt]').first();
    await card.scrollIntoViewIfNeeded();
    const box = await card.boundingBox();
    expect(box).not.toBeNull();
    await page.mouse.move(box!.x + box!.width * 0.85, box!.y + box!.height * 0.15);
    await page.waitForTimeout(150);
    expect(await card.evaluate((el) => (el as HTMLElement).style.transform)).toBe('');
  });
});
