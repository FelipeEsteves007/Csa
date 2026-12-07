import { expect, test, type Page } from '@playwright/test';

// T041 — Revelação de títulos por linha e entradas em cascata (SPEC CA12 e CA15; design §2.2).
// Roda nos projetos desktop e celular. Não testa estado "antes de rolar" (frágil): só o estado final.
//   - reduced-motion e sem JS: tudo visível e parado, logo ao carregar e após rolar;
//   - com animação: após rolar até cada elemento, títulos (reveal-lines) e filhos de stagger terminam
//     com opacity 1 e transform identidade (usa polling, sem sleep fixo);
//   - o texto dos títulos não muda e o nome acessível do heading é o texto original (mesmo dividido em linhas).

const REVEAL = '[data-anim="reveal-lines"]';
const STAGGER = '[data-anim="stagger"]';

type Problema = string;

/** Verifica, dentro do navegador, elementos de revelação (e descendentes) e filhos de stagger. */
async function problemasDeVisibilidade(page: Page): Promise<Problema[]> {
  return page.evaluate(
    ({ reveal, stagger }) => {
      const ruins: string[] = [];
      const checar = (el: Element, nome: string): void => {
        const cs = getComputedStyle(el);
        if (cs.visibility === 'hidden') ruins.push(`${nome}: visibility hidden`);
        if (Number(cs.opacity) < 0.999) ruins.push(`${nome}: opacity ${cs.opacity}`);
        if (cs.transform !== 'none') {
          const m = cs.transform.match(/matrix(?:3d)?\(([^)]+)\)/);
          const v = m ? m[1].split(',').map(Number) : [];
          const is2d = v.length === 6;
          const a = is2d ? v[0] : v[0];
          const d = is2d ? v[3] : v[5];
          const tx = is2d ? v[4] : v[12];
          const ty = is2d ? v[5] : v[13];
          if (Math.abs(tx) > 0.5 || Math.abs(ty) > 0.5 || Math.abs(a - 1) > 0.01 || Math.abs(d - 1) > 0.01) {
            ruins.push(`${nome}: transform ${cs.transform}`);
          }
        }
      };
      const rotulo = (el: Element): string => `${el.tagName.toLowerCase()}.${(el.className || '').toString().split(' ')[0] || '?'}`;
      document.querySelectorAll(reveal).forEach((el) => {
        checar(el, rotulo(el));
        el.querySelectorAll('*').forEach((f) => checar(f, `${rotulo(el)} > ${rotulo(f)}`));
      });
      document.querySelectorAll(stagger).forEach((el) => {
        checar(el, rotulo(el));
        Array.from(el.children).forEach((f) => checar(f, `${rotulo(el)} > ${rotulo(f)}`));
      });
      return ruins;
    },
    { reveal: REVEAL, stagger: STAGGER },
  );
}

async function rolarAteOFim(page: Page): Promise<void> {
  const altura = await page.evaluate(() => document.documentElement.scrollHeight);
  const passo = await page.evaluate(() => window.innerHeight);
  for (let y = 0; y <= altura; y += passo) {
    await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' as ScrollBehavior }), y);
    await page.waitForTimeout(60);
  }
  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' as ScrollBehavior }));
}

/** Rola cada alvo (títulos e contêineres de cascata) até o centro da viewport, um por vez. */
async function visitarCadaAlvo(page: Page): Promise<number> {
  const total = await page.locator(`${REVEAL}, ${STAGGER}`).count();
  for (let i = 0; i < total; i++) {
    await page.locator(`${REVEAL}, ${STAGGER}`).nth(i).evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior }));
    await page.waitForTimeout(50);
  }
  return total;
}

test.describe('T041 — prefers-reduced-motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('títulos e cards visíveis e parados ao carregar e após rolar até o fim', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduzido');
    expect(await page.locator(REVEAL).count(), 'nenhum reveal-lines').toBeGreaterThan(0);
    expect(await page.locator(`${STAGGER} > *`).count(), 'nenhum filho de stagger').toBeGreaterThan(0);
    expect(await problemasDeVisibilidade(page)).toEqual([]);
    await rolarAteOFim(page);
    await page.waitForTimeout(300);
    expect(await problemasDeVisibilidade(page)).toEqual([]);
  });
});

test.describe('T041 — sem JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('títulos e cards visíveis e parados', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('html')).not.toHaveAttribute('data-motion', /.*/);
    expect(await page.locator(REVEAL).count()).toBeGreaterThan(0);
    expect(await problemasDeVisibilidade(page)).toEqual([]);
  });
});

test.describe('T041 — com animação (desktop e celular)', () => {
  test('após rolar até cada alvo, títulos e filhos de stagger terminam visíveis', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('html')).toHaveAttribute('data-motion', /completo|movel/);
    const total = await visitarCadaAlvo(page);
    expect(total, 'nenhum alvo de animação').toBeGreaterThan(0);
    await expect
      .poll(() => problemasDeVisibilidade(page), { timeout: 10_000, intervals: [100, 200, 400], message: 'títulos/cards deveriam terminar visíveis' })
      .toEqual([]);
  });

  test('cada título/cascata fica visível logo após rolar até ele', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('html')).toHaveAttribute('data-motion', /completo|movel/);
    const total = await page.locator(`${REVEAL}, ${STAGGER}`).count();
    for (let i = 0; i < total; i++) {
      const alvo = page.locator(`${REVEAL}, ${STAGGER}`).nth(i);
      await alvo.evaluate((el) => el.scrollIntoView({ block: 'center', behavior: 'instant' as ScrollBehavior }));
      await expect
        .poll(
          async () =>
            alvo.evaluate((el) => {
              const itens = el.matches('[data-anim="stagger"]') ? Array.from(el.children) : [el, ...Array.from(el.querySelectorAll('*'))];
              return itens.every((f) => Number(getComputedStyle(f).opacity) > 0.999);
            }),
          { timeout: 6000, intervals: [100, 200, 400], message: `alvo #${i} não terminou visível` },
        )
        .toBe(true);
    }
  });

  test('o texto e o nome acessível dos títulos continuam iguais ao original', async ({ page, browser, baseURL }) => {
    // Texto original: página sem JS (HTML estático).
    const semJs = await browser.newContext({ javaScriptEnabled: false, baseURL });
    const paginaOriginal = await semJs.newPage();
    await paginaOriginal.goto('/', { waitUntil: 'load' });
    const originais = await paginaOriginal.locator(REVEAL).evaluateAll((els) =>
      els.map((el) => ({ tag: el.tagName.toLowerCase(), texto: (el.textContent ?? '').replace(/\s+/g, ' ').trim() })),
    );
    await semJs.close();
    expect(originais.length).toBeGreaterThan(0);

    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('html')).toHaveAttribute('data-motion', /completo|movel/);
    await visitarCadaAlvo(page);
    await expect.poll(() => problemasDeVisibilidade(page), { timeout: 10_000 }).toEqual([]);

    const atuais = await page.locator(REVEAL).evaluateAll((els) =>
      els.map((el) => ({ tag: el.tagName.toLowerCase(), texto: (el.textContent ?? '').replace(/\s+/g, ' ').trim() })),
    );
    expect(atuais).toEqual(originais);

    // Nome acessível dos headings: o texto original, achado pelo papel (heading).
    for (const { texto } of originais.filter((o) => o.tag === 'h1' || o.tag === 'h2')) {
      await expect(page.getByRole('heading', { name: texto, exact: true }), `heading "${texto}"`).not.toHaveCount(0);
    }
  });
});
