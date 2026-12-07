import { expect, test, type Page } from '@playwright/test';

// T043 — Transições de fundo entre seções (SPEC CA12, CA13; design §2.2). Projetos desktop e celular.
// Contrato:
//   - com JS e sem reduced-motion: <html data-fundo-ativo>; o palco [data-anim="fundo"] aparece e as seções
//     ficam transparentes; as camadas (pessego, creme, marrom) mudam SÓ de opacidade pela rolagem;
//   - o palco só alterna entre fundos CLAROS (pêssego e creme); a camada marrom, se existir, fica sempre em 0;
//   - #lojas mantém o próprio marrom sólido (mesmo com o palco ativo) e entra subindo como cortina;
//   - reduced-motion e sem JS: sem data-fundo-ativo, palco display none, cada seção com sua cor sólida.

const PESSEGO = 'rgb(252, 227, 203)';
const CREME = 'rgb(247, 240, 230)';
const MARROM = 'rgb(58, 35, 24)';
const TRANSPARENTE = 'rgba(0, 0, 0, 0)';

const PALCO = '[data-anim="fundo"]';
const camada = (cor: string): string => `${PALCO} [data-fundo-camada="${cor}"]`;

/** Opacidade da camada; uma camada que não existe (ex.: marrom removida) conta como 0. */
async function opacidade(page: Page, cor: string): Promise<number> {
  const loc = page.locator(camada(cor));
  if ((await loc.count()) === 0) return 0;
  return loc.evaluate((el) => Number(getComputedStyle(el).opacity));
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

  test('o motion liga o fundo: data-fundo-ativo, palco visível, seções claras transparentes e #lojas marrom sólido', async ({ page }) => {
    await expect(page.locator('html')).toHaveAttribute('data-fundo-ativo', /.*/);
    await expect(page.locator(PALCO)).toHaveCSS('display', /^(?!none$).+/);
    const fundos = await fundoDasSecoes(page);
    expect(Object.keys(fundos).length).toBeGreaterThanOrEqual(6);
    for (const [id, cor] of Object.entries(fundos)) expect(cor, `#${id}`).toBe(id === 'lojas' ? MARROM : TRANSPARENTE);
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

  test('CONTRASTE: de #pagamento até #lojas, o palco nunca fica marrom (nem parcialmente) atrás de seção clara', async ({ page }) => {
    await expect(page.locator('html')).toHaveAttribute('data-fundo-ativo', /.*/);
    const falhas: string[] = [];
    // topo de #lojas de 110% a -10% da tela, em passos de 5%
    for (let f = 1.1; f >= -0.1; f -= 0.05) {
      await rolarSecaoPara(page, '#lojas', f);
      const e = await page.evaluate(() => {
        const vh = window.innerHeight;
        const lojas = document.querySelector('#lojas')!;
        const titulos = Array.from(document.querySelectorAll('#pagamento h2, #pagamento h3')).map((t) => t.getBoundingClientRect());
        return {
          topoLojas: lojas.getBoundingClientRect().top,
          vh,
          bgLojas: getComputedStyle(lojas).backgroundColor,
          tituloNaTela: titulos.some((r) => r.bottom > 0 && r.top < vh),
        };
      });
      const m = await opacidade(page, 'marrom');
      const rotulo = `topo#lojas=${Math.round(e.topoLojas)}/${e.vh}`;
      if (e.bgLojas !== MARROM) falhas.push(`${rotulo}: #lojas com fundo ${e.bgLojas}, esperado o marrom sólido`);
      // há seção clara visível (Lojas ainda não cobre a tela): o palco não pode ter marrom
      if (e.topoLojas > 1 && m > 0.001) falhas.push(`${rotulo}: camada marrom do palco em ${m} com seção clara visível`);
      if (e.tituloNaTela && m > 0.001) falhas.push(`${rotulo}: título da Pagamento na tela com camada marrom em ${m}`);
    }
    expect(falhas, falhas.join(' | ')).toEqual([]);
  });

  test('#lojas tem o marrom sólido do token também com o palco ativo (sem degradê)', async ({ page }) => {
    await expect(page.locator('html')).toHaveAttribute('data-fundo-ativo', /.*/);
    const cor = await page.evaluate(() => {
      const s = getComputedStyle(document.querySelector('#lojas')!);
      return { bg: s.backgroundColor, img: s.backgroundImage };
    });
    expect(cor.bg).toBe(MARROM);
    expect(cor.img).toBe('none');
  });

  test('Lojas como cortina: ao entrar, o marrom cobre a tela de baixo para cima (topo de #lojas desce até 0)', async ({ page }) => {
    await expect(page.locator('html')).toHaveAttribute('data-fundo-ativo', /.*/);
    await rolarSecaoPara(page, '#lojas', 0.5);
    const r = await page.evaluate(() => {
      const l = document.querySelector('#lojas')!.getBoundingClientRect();
      const x = Math.floor(window.innerWidth / 2);
      const noMeioBaixo = document.elementsFromPoint(x, Math.floor(window.innerHeight * 0.9)).some((e) => e.closest('#lojas'));
      return { topo: l.top, vh: window.innerHeight, noMeioBaixo };
    });
    expect(r.topo).toBeGreaterThan(0);
    expect(r.noMeioBaixo, 'abaixo do topo de #lojas deve haver conteúdo da seção marrom').toBe(true);
  });

  test('a troca pêssego ↔ creme continua: Destaques (pêssego) zera o creme e Parceiros (creme) o leva a 1, sempre sem marrom', async ({ page }) => {
    await expect(page.locator('html')).toHaveAttribute('data-fundo-ativo', /.*/);
    await rolarSecaoPara(page, '#destaques', 0.2);
    await expect.poll(() => opacidade(page, 'creme'), { timeout: 8000, intervals: [100, 200, 400] }).toBeLessThan(0.01);
    expect(await opacidade(page, 'marrom')).toBeLessThan(0.01);
    await rolarSecaoPara(page, '#parceiros', 0.2);
    await expect.poll(() => opacidade(page, 'creme'), { timeout: 8000, intervals: [100, 200, 400] }).toBeGreaterThan(0.99);
    expect(await opacidade(page, 'marrom')).toBeLessThan(0.01);
  });

  test('a transição é reversível: ao voltar ao topo, o creme volta a ≈ 0 e o pêssego a 1', async ({ page }) => {
    await expect(page.locator('html')).toHaveAttribute('data-fundo-ativo', /.*/);
    await rolarSecaoPara(page, '#sobre', 0.2);
    await expect.poll(() => opacidade(page, 'creme'), { timeout: 8000 }).toBeGreaterThanOrEqual(0.99);
    await irAoTopo(page);
    await expect.poll(() => opacidade(page, 'creme'), { timeout: 8000, intervals: [100, 200, 400] }).toBeLessThan(0.01);
    await expect.poll(() => opacidade(page, 'pessego')).toBeGreaterThan(0.99);
    expect(await opacidade(page, 'marrom')).toBeLessThan(0.01);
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
