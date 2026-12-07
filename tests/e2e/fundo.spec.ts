import { expect, test, type Page } from '@playwright/test';

// T043 — Transições de fundo entre seções (SPEC CA12, CA13; design §2.2). Projetos desktop e celular.
// Contrato:
//   - com JS e sem reduced-motion: <html data-fundo-ativo>; o palco [data-anim="fundo"] aparece e as seções
//     ficam transparentes; as camadas (pessego, creme, marrom) mudam SÓ de opacidade pela rolagem;
//   - a transição de cada seção termina quando o topo dela chega à metade da tela (Lojas tem texto branco);
//   - reduced-motion e sem JS: sem data-fundo-ativo, palco display none, cada seção com sua cor sólida.

const PESSEGO = 'rgb(252, 227, 203)';
const CREME = 'rgb(247, 240, 230)';
const MARROM = 'rgb(58, 35, 24)';
const TRANSPARENTE = 'rgba(0, 0, 0, 0)';

const PALCO = '[data-anim="fundo"]';
const camada = (cor: string): string => `${PALCO} [data-fundo-camada="${cor}"]`;

async function opacidade(page: Page, cor: string): Promise<number> {
  return page.locator(camada(cor)).evaluate((el) => Number(getComputedStyle(el).opacity));
}

async function topoDaSecao(page: Page, sel: string): Promise<number> {
  return page.evaluate((s) => document.querySelector(s)!.getBoundingClientRect().top, sel);
}

/** Rola até o topo de `sel` ficar em `fracao` da altura da viewport (corrige após pin-spacer/layout). */
async function rolarSecaoPara(page: Page, sel: string, fracao: number): Promise<void> {
  for (let i = 0; i < 4; i++) {
    await page.evaluate(
      ({ s, f }) => {
        const alvo = document.querySelector(s)!.getBoundingClientRect().top - f * window.innerHeight;
        window.scrollTo({ top: Math.max(0, window.scrollY + alvo), behavior: 'instant' as ScrollBehavior });
      },
      { s: sel, f: fracao },
    );
    await page.waitForTimeout(120);
    const topo = await topoDaSecao(page, sel);
    const altura = await page.evaluate(() => window.innerHeight);
    if (Math.abs(topo - fracao * altura) < 40) return;
  }
}

async function irAoTopo(page: Page): Promise<void> {
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior }));
}

async function fundoDasSecoes(page: Page): Promise<Record<string, string>> {
  return page.evaluate(() =>
    Object.fromEntries(Array.from(document.querySelectorAll('main section[data-fundo]')).map((s) => [s.id, getComputedStyle(s).backgroundColor])),
  );
}

test.describe('T043 — com animação (desktop e celular)', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('html')).toHaveAttribute('data-motion', /completo|movel/);
  });

  test('o motion liga o fundo: data-fundo-ativo, palco visível e seções transparentes', async ({ page }) => {
    await expect(page.locator('html')).toHaveAttribute('data-fundo-ativo', /.*/);
    await expect(page.locator(PALCO)).toHaveCSS('display', /^(?!none$).+/);
    const fundos = await fundoDasSecoes(page);
    expect(Object.keys(fundos).length).toBeGreaterThanOrEqual(6);
    for (const [id, cor] of Object.entries(fundos)) expect(cor, `#${id}`).toBe(TRANSPARENTE);
  });

  test('no topo: pêssego ≈ 1; creme e marrom ≈ 0', async ({ page }) => {
    await expect(page.locator('html')).toHaveAttribute('data-fundo-ativo', /.*/);
    await irAoTopo(page);
    await expect.poll(() => opacidade(page, 'pessego')).toBeGreaterThan(0.99);
    await expect.poll(() => opacidade(page, 'creme')).toBeLessThan(0.01);
    await expect.poll(() => opacidade(page, 'marrom')).toBeLessThan(0.01);
  });

  test('com a Sobre ocupando o meio da tela, a camada creme chega a ≈ 1 (marrom segue ≈ 0)', async ({ page }) => {
    await expect(page.locator('html')).toHaveAttribute('data-fundo-ativo', /.*/);
    await rolarSecaoPara(page, '#sobre', 0.2);
    const r = await page.evaluate(() => {
      const b = document.querySelector('#sobre')!.getBoundingClientRect();
      return { topo: b.top, base: b.bottom, altura: window.innerHeight };
    });
    expect(r.topo).toBeLessThanOrEqual(r.altura * 0.3);
    expect(r.base).toBeGreaterThan(0);
    await expect.poll(() => opacidade(page, 'creme'), { timeout: 8000, intervals: [100, 200, 400] }).toBeGreaterThan(0.99);
    expect(await opacidade(page, 'marrom')).toBeLessThan(0.01);
  });

  test('CONTRASTE: com o topo de #lojas em ≤ 50% da tela, a camada marrom já está ≥ 0,99', async ({ page }) => {
    await expect(page.locator('html')).toHaveAttribute('data-fundo-ativo', /.*/);
    await rolarSecaoPara(page, '#lojas', 0.5);
    const r = await page.evaluate(() => ({ topo: document.querySelector('#lojas')!.getBoundingClientRect().top, altura: window.innerHeight }));
    expect(r.topo, 'topo de #lojas deveria estar em ≤ 50% da viewport').toBeLessThanOrEqual(r.altura * 0.5 + 40);
    await expect.poll(() => opacidade(page, 'marrom'), { timeout: 8000, intervals: [100, 200, 400] }).toBeGreaterThanOrEqual(0.99);
  });

  test('a transição é reversível: ao voltar ao topo, o marrom volta a ≈ 0', async ({ page }) => {
    await expect(page.locator('html')).toHaveAttribute('data-fundo-ativo', /.*/);
    await rolarSecaoPara(page, '#lojas', 0.4);
    await expect.poll(() => opacidade(page, 'marrom'), { timeout: 8000 }).toBeGreaterThanOrEqual(0.99);
    await irAoTopo(page);
    await expect.poll(() => opacidade(page, 'marrom'), { timeout: 8000, intervals: [100, 200, 400] }).toBeLessThan(0.01);
    await expect.poll(() => opacidade(page, 'pessego')).toBeGreaterThan(0.99);
  });

  test('a transição só mexe em opacidade: o palco não gera rolagem horizontal', async ({ page }) => {
    await expect(page.locator('html')).toHaveAttribute('data-fundo-ativo', /.*/);
    await rolarSecaoPara(page, '#lojas', 0.4);
    const m = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, w: window.innerWidth, x: window.scrollX }));
    expect(m.sw).toBeLessThanOrEqual(m.w);
    expect(m.x).toBe(0);
  });
});

async function verificarFundoEstatico(page: Page): Promise<void> {
  await expect(page.locator('html')).not.toHaveAttribute('data-fundo-ativo', /.*/);
  await expect(page.locator(PALCO)).toHaveCSS('display', 'none');
  const fundos = await fundoDasSecoes(page);
  expect(fundos.lojas, '#lojas').toBe(MARROM);
  expect(fundos.sobre, '#sobre').toBe(CREME);
  expect(fundos.inicio, '#inicio').toBe(PESSEGO);
  expect(fundos.destaques, '#destaques').toBe(PESSEGO);
  expect(fundos.parceiros, '#parceiros').toBe(CREME);
  expect(fundos.pagamento, '#pagamento').toBe(PESSEGO);
}

test.describe('T043 — prefers-reduced-motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('sem data-fundo-ativo, palco escondido e cada seção com sua cor sólida', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduzido');
    await verificarFundoEstatico(page);
  });
});

test.describe('T043 — sem JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('sem data-fundo-ativo, palco escondido e cada seção com sua cor sólida', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('html')).not.toHaveAttribute('data-motion', /.*/);
    await verificarFundoEstatico(page);
  });
});
