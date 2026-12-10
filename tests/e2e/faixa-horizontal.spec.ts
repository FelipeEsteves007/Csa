import { expect, test, type Page } from '@playwright/test';

// T042 — Faixa horizontal dos destaques (SPEC CA12, CA14, CA15; design §2.2 item 03 e §3).
// Contrato:
//   - desktop (completo): #destaques declara data-anim="horizontal"; ao rolar, a seção fica presa (pin) e a faixa
//     [data-destaques-faixa] se desloca para a esquerda; no fim o último card está inteiro na viewport;
//     depois a página segue para #depoimentos (Parceiros saiu por enquanto). Nunca há rolagem horizontal da página.
//   - celular, reduced-motion e sem JS: sem pin, sem deslocamento horizontal, cards todos visíveis.
// O deslocamento é medido pela posição real (getBoundingClientRect) do 1º/último card, não por quem recebe o transform.

const SECAO = '#destaques';
const FAIXA = '[data-destaques-faixa]';
const CARD = `${FAIXA} > li[data-produto-id]`;

function ehCelular(): boolean {
  return test.info().project.name === 'celular';
}

async function irAoTopoDaSecao(page: Page): Promise<number> {
  return page.evaluate((sel) => {
    const y = document.querySelector(sel)!.getBoundingClientRect().top + window.scrollY;
    window.scrollTo({ top: y, behavior: 'instant' as ScrollBehavior });
    return y;
  }, SECAO);
}

async function rolarPara(page: Page, y: number): Promise<void> {
  await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' as ScrollBehavior }), y);
}

/** Posição horizontal do primeiro card e borda direita do último, mais a viewport. */
async function medidas(page: Page) {
  return page.evaluate(
    ({ card }) => {
      const cs = Array.from(document.querySelectorAll(card));
      const primeiro = cs[0]?.getBoundingClientRect();
      const ultimo = cs[cs.length - 1]?.getBoundingClientRect();
      return {
        n: cs.length,
        esquerdaPrimeiro: primeiro ? primeiro.left : NaN,
        direitaUltimo: ultimo ? ultimo.right : NaN,
        esquerdaUltimo: ultimo ? ultimo.left : NaN,
        largura: window.innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        scrollY: window.scrollY,
        topoSecao: document.querySelector('#destaques')!.getBoundingClientRect().top,
        pinSpacers: document.querySelectorAll('.pin-spacer').length,
      };
    },
    { card: CARD },
  );
}

async function temPinSpacerEmVoltaDeDestaques(page: Page): Promise<boolean> {
  return page.evaluate(
    (sel) => {
      const secao = document.querySelector(sel)!;
      return !!secao.closest('.pin-spacer') || !!secao.querySelector('.pin-spacer') || !!secao.parentElement?.closest('.pin-spacer');
    },
    SECAO,
  );
}

async function nenhumTransformHorizontal(page: Page): Promise<boolean> {
  return page.evaluate(
    ({ secao, faixa }) => {
      const els = [document.querySelector(faixa), ...Array.from(document.querySelectorAll(`${faixa} > li`))];
      let pai: Element | null = document.querySelector(faixa)?.parentElement ?? null;
      while (pai && pai !== document.querySelector(secao)?.parentElement) {
        els.push(pai);
        pai = pai.parentElement;
      }
      return els.every((el) => {
        if (!el) return false;
        const t = getComputedStyle(el).transform;
        if (t === 'none') return true;
        const v = (t.match(/matrix(?:3d)?\(([^)]+)\)/)?.[1] ?? '').split(',').map(Number);
        const tx = v.length === 6 ? v[4] : v.length === 16 ? v[12] : 0;
        return Math.abs(tx) < 0.5;
      });
    },
    { secao: SECAO, faixa: FAIXA },
  );
}

async function todosCardsVisiveisEmGrade(page: Page): Promise<void> {
  const total = await page.locator(CARD).count();
  expect(total).toBeGreaterThanOrEqual(4);
  for (let i = 0; i < total; i++) {
    const card = page.locator(CARD).nth(i);
    await card.scrollIntoViewIfNeeded();
    await expect(card).toBeVisible();
    await expect(card).toBeInViewport();
    const r = await card.evaluate((el) => {
      const b = el.getBoundingClientRect();
      return { esquerda: b.left, direita: b.right, largura: window.innerWidth, opacity: Number(getComputedStyle(el).opacity) };
    });
    expect(r.esquerda, `card ${i} fora pela esquerda`).toBeGreaterThanOrEqual(-1);
    expect(r.direita, `card ${i} fora pela direita`).toBeLessThanOrEqual(r.largura + 1);
    expect(r.opacity).toBeGreaterThan(0.99);
  }
}

test.describe('T042 — desktop com animação completa: faixa presa e deslocada', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test.beforeEach(async ({ page }) => {
    test.skip(ehCelular(), 'só desktop');
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'completo');
  });

  test('a seção declara data-anim="horizontal" e há pin-spacer em volta dela', async ({ page }) => {
    await expect(page.locator(`${SECAO}[data-anim="horizontal"], ${SECAO} [data-anim="horizontal"]`)).toHaveCount(1);
    await expect.poll(() => temPinSpacerEmVoltaDeDestaques(page), { timeout: 5000, message: 'esperado .pin-spacer em volta de #destaques' }).toBe(true);
  });

  test('rolar a seção desloca a faixa para a esquerda, de forma crescente, e prende a seção', async ({ page }) => {
    const inicio = await irAoTopoDaSecao(page);
    await expect.poll(async () => Math.abs((await medidas(page)).topoSecao), { timeout: 5000 }).toBeLessThan(80);
    const m0 = await medidas(page);
    expect(m0.n).toBeGreaterThanOrEqual(4);

    const passos = [300, 600, 900];
    let anterior = m0.esquerdaPrimeiro;
    let deslocou = false;
    for (const d of passos) {
      await rolarPara(page, inicio + d);
      await expect
        .poll(async () => (await medidas(page)).esquerdaPrimeiro, { timeout: 5000, message: `faixa deveria andar a esquerda após ${d}px` })
        .toBeLessThan(anterior - 20);
      const m = await medidas(page);
      // pin: a seção continua no topo da viewport enquanto a faixa anda
      expect(Math.abs(m.topoSecao), `seção deveria estar presa (rolou ${d}px)`).toBeLessThan(80);
      anterior = m.esquerdaPrimeiro;
      deslocou = true;
    }
    expect(deslocou).toBe(true);
  });

  test('no fim da rolagem da seção o último card está inteiro na viewport; depois segue para #depoimentos', async ({ page }) => {
    const inicio = await irAoTopoDaSecao(page);
    await expect.poll(() => temPinSpacerEmVoltaDeDestaques(page), { timeout: 5000, message: 'pin ausente' }).toBe(true);
    // Rola em passos até a seção soltar (topo da seção passar a ficar acima da viewport) ou #depoimentos aparecer.
    let alcancouFim = false;
    let ultimoInteiro = false;
    for (let i = 1; i <= 40 && !alcancouFim; i++) {
      await rolarPara(page, inicio + i * 150);
      await page.waitForTimeout(50);
      const m = await medidas(page);
      if (m.direitaUltimo <= m.largura + 1 && m.esquerdaUltimo >= -1) ultimoInteiro = true;
      const parceiros = await page.evaluate(() => document.querySelector('#depoimentos')?.getBoundingClientRect().top ?? 1e9);
      if (parceiros < 400) alcancouFim = true;
    }
    expect(ultimoInteiro, 'o último card deveria ficar inteiro dentro da viewport durante o pin').toBe(true);
    expect(alcancouFim, 'a página deveria seguir para #depoimentos depois do pin').toBe(true);
  });

  test('todos os cards ficam visíveis (inteiros na viewport) em algum ponto do trajeto', async ({ page }) => {
    const inicio = await irAoTopoDaSecao(page);
    await expect.poll(() => temPinSpacerEmVoltaDeDestaques(page), { timeout: 5000, message: 'pin ausente' }).toBe(true);
    const total = await page.locator(CARD).count();
    const vistos = new Set<number>();
    for (let i = 0; i <= 40; i++) {
      await rolarPara(page, inicio + i * 120);
      await page.waitForTimeout(40);
      const dentro = await page.evaluate(
        (card) =>
          Array.from(document.querySelectorAll(card)).map((el, idx) => {
            const b = el.getBoundingClientRect();
            return b.left >= -1 && b.right <= window.innerWidth + 1 && b.width > 0 ? idx : -1;
          }),
        CARD,
      );
      dentro.filter((x) => x >= 0).forEach((x) => vistos.add(x));
    }
    expect([...vistos].sort(), `cards vistos inteiros: ${[...vistos]}`).toEqual(Array.from({ length: total }, (_, i) => i));
  });

  test('CA14: nenhuma rolagem horizontal da página durante todo o trajeto da seção', async ({ page }) => {
    const inicio = await irAoTopoDaSecao(page);
    const altura = await page.evaluate(() => window.innerHeight);
    for (let y = inicio - altura; y <= inicio + altura * 6; y += 200) {
      await rolarPara(page, Math.max(0, y));
      const m = await medidas(page);
      expect(m.scrollWidth, `scrollWidth ${m.scrollWidth} > ${m.largura} em y=${y}`).toBeLessThanOrEqual(m.largura);
    }
    expect(await page.evaluate(() => window.scrollX)).toBe(0);
  });

  for (const origem of ['#lojas', '#depoimentos'] as const) {
    test(`âncora "Destaques" vinda de baixo (${origem}) leva ao início da seção, com a faixa no começo`, async ({ page }) => {
      if (origem === '#lojas') {
        await page.evaluate(() => {
          const y = document.querySelector('#lojas')!.getBoundingClientRect().top + window.scrollY;
          window.scrollTo({ top: y, behavior: 'instant' as ScrollBehavior });
        });
      } else {
        // logo após a trava: #depoimentos no topo da viewport
        await page.evaluate(() => {
          const y = document.querySelector('#depoimentos')!.getBoundingClientRect().top + window.scrollY;
          window.scrollTo({ top: y, behavior: 'instant' as ScrollBehavior });
        });
      }
      await page.waitForTimeout(300);
      await page.locator('[data-header] a[href="#destaques"]').click();
      await expect
        .poll(
          async () =>
            page.evaluate(() => {
              const cards = Array.from(document.querySelectorAll('[data-destaques-faixa] > li[data-produto-id]'));
              const primeiro = cards[0]?.getBoundingClientRect();
              const ultimo = cards[cards.length - 1]?.getBoundingClientRect();
              const h2 = document.querySelector('#destaques h2')?.getBoundingClientRect();
              return (
                Math.abs(document.querySelector('#destaques')!.getBoundingClientRect().top) < 120 &&
                !!h2 && h2.top >= 0 && h2.bottom <= window.innerHeight &&
                !!primeiro && primeiro.left >= -1 &&
                !!ultimo && ultimo.right > window.innerWidth &&
                document.documentElement.scrollWidth <= window.innerWidth
              );
            }),
          { timeout: 10_000, intervals: [100, 200, 400], message: 'esperado: início da seção, título visível, faixa no começo, sem rolagem horizontal' },
        )
        .toBe(true);
      await expect(page.locator(`${SECAO} h2`)).toBeVisible();
    });
  }

  test('o link "Destaques" do menu leva ao início da seção, com o título visível e pin ativo', async ({ page }) => {
    await page.locator('[data-header] a[href="#destaques"]').click();
    await expect.poll(async () => Math.abs((await medidas(page)).topoSecao), { timeout: 8000 }).toBeLessThan(120);
    await expect(page.locator(`${SECAO} h2`)).toBeInViewport();
    await expect(page.locator(`${SECAO} h2`)).toBeVisible();
    expect(await temPinSpacerEmVoltaDeDestaques(page), 'pin deveria estar ativo').toBe(true);
    const m = await medidas(page);
    expect(m.esquerdaPrimeiro, 'no início, o primeiro card ainda está na tela').toBeGreaterThanOrEqual(-1);
    expect(m.scrollWidth).toBeLessThanOrEqual(m.largura);
  });
});

test.describe('T042 — celular: sem pin e sem faixa horizontal (CA15)', () => {
  test('lista simples: sem pin-spacer, sem transform horizontal, todos os cards visíveis', async ({ page }) => {
    test.skip(!ehCelular(), 'só celular');
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'movel');
    await page.locator(SECAO).scrollIntoViewIfNeeded();
    expect(await temPinSpacerEmVoltaDeDestaques(page)).toBe(false);
    expect(await nenhumTransformHorizontal(page)).toBe(true);
    await todosCardsVisiveisEmGrade(page);
    const m = await medidas(page);
    expect(m.scrollWidth).toBeLessThanOrEqual(m.largura);
  });
});

test.describe('T042 — prefers-reduced-motion no desktop (CA15)', () => {
  test.use({ reducedMotion: 'reduce', viewport: { width: 1280, height: 800 } });

  test('sem pin, sem transform horizontal, cards todos visíveis e a seção com a altura natural', async ({ page }) => {
    test.skip(ehCelular(), 'só desktop');
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduzido');
    await page.locator(SECAO).scrollIntoViewIfNeeded();
    expect(await temPinSpacerEmVoltaDeDestaques(page)).toBe(false);
    await expect(page.locator('.pin-spacer')).toHaveCount(0);
    expect(await nenhumTransformHorizontal(page)).toBe(true);
    await todosCardsVisiveisEmGrade(page);
    const m = await medidas(page);
    expect(m.scrollWidth).toBeLessThanOrEqual(m.largura);
  });
});

test.describe('T042 — sem JavaScript', () => {
  test.use({ javaScriptEnabled: false, viewport: { width: 1280, height: 800 } });

  test('layout de grade atual: tudo visível, sem rolagem horizontal', async ({ page }) => {
    test.skip(ehCelular(), 'cobertura no desktop');
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('html')).not.toHaveAttribute('data-motion', /.*/);
    await expect(page.locator('.pin-spacer')).toHaveCount(0);
    expect(await nenhumTransformHorizontal(page)).toBe(true);
    await todosCardsVisiveisEmGrade(page);
    const m = await medidas(page);
    expect(m.scrollWidth).toBeLessThanOrEqual(m.largura);
  });
});
