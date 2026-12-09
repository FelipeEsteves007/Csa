import { expect, test, type Page } from '@playwright/test';

// T043 — Transições de fundo entre seções (SPEC CA12, CA13; design §2.2). Projetos desktop e celular.
// Contrato (T081, DA-22: paleta nova — antes pêssego/creme com Lojas marrom):
//   - com JS e sem reduced-motion: <html data-fundo-ativo>; o palco [data-anim="fundo"] aparece e as seções
//     claras ficam transparentes; as camadas (linho, papel) mudam SÓ de opacidade pela rolagem;
//   - o palco só alterna entre fundos CLAROS (linho e papel); não há camada escura;
//   - seção escura (só #destaques; T090, DA-13: #lojas voltou a ser clara = linho pelo palco) mantém o próprio cacau sólido
//     (mesmo com o palco ativo) e entram subindo como cortina;
//   - T083: #frete mantém o próprio laranja (fundo próprio, como as escuras);
//   - reduced-motion e sem JS: sem data-fundo-ativo, palco display none, cada seção com sua cor sólida.

const PESSEGO = 'rgb(252, 227, 203)';
const LINHO = 'rgb(239, 230, 218)';
const PAPEL = 'rgb(250, 246, 240)';
const CACAU = 'rgb(42, 26, 18)';
const LARANJA = 'rgb(232, 116, 26)';
const TRANSPARENTE = 'rgba(0, 0, 0, 0)';
const ESCURAS = ['destaques'];

const PALCO = '[data-anim="fundo"]';
const camada = (cor: string): string => `${PALCO} [data-fundo-camada="${cor}"]`;

/** Opacidade da camada; uma camada que não existe conta como 0. */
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

  test('o motion liga o fundo: data-fundo-ativo, palco visível, seções claras transparentes e as escuras em cacau sólido', async ({ page }) => {
    await expect(page.locator('html')).toHaveAttribute('data-fundo-ativo', /.*/);
    await expect(page.locator(PALCO)).toHaveCSS('display', /^(?!none$).+/);
    const fundos = await fundoDasSecoes(page);
    expect(Object.keys(fundos).length).toBeGreaterThanOrEqual(6);
    for (const [id, cor] of Object.entries(fundos)) expect(cor, `#${id}`).toBe(ESCURAS.includes(id) ? CACAU : id === 'frete' ? LARANJA : TRANSPARENTE);
  });

  test('o palco só tem camadas claras (linho, papel): nenhuma camada escura', async ({ page }) => {
    await expect(page.locator('html')).toHaveAttribute('data-fundo-ativo', /.*/);
    for (const escura of ['cacau', 'cafe', 'marrom']) await expect(page.locator(camada(escura))).toHaveCount(0);
    await expect(page.locator(camada('linho'))).toHaveCSS('background-color', LINHO);
    await expect(page.locator(camada('papel'))).toHaveCSS('background-color', PAPEL);
  });

  test('no topo: linho (base) = 1 e papel ≈ 0 (T092: a Sobre, que era papel, saiu; depois do Hero vem o Frete)', async ({ page }) => {
    await expect(page.locator('html')).toHaveAttribute('data-fundo-ativo', /.*/);
    await irAoTopo(page);
    await expect.poll(() => opacidade(page, 'linho')).toBeGreaterThan(0.99);
    await expect.poll(() => opacidade(page, 'papel'), { timeout: 8000 }).toBeLessThan(0.01);
  });

  test('com Depoimentos (papel) ocupando o meio da tela, a camada papel fica em ≈ 1', async ({ page }) => {
    await expect(page.locator('html')).toHaveAttribute('data-fundo-ativo', /.*/);
    await rolarSecaoPara(page, '#depoimentos', 0.2);
    const r = await page.evaluate(() => {
      const b = document.querySelector('#depoimentos')!.getBoundingClientRect();
      return { topo: b.top, base: b.bottom, altura: window.innerHeight };
    });
    expect(r.topo).toBeLessThanOrEqual(r.altura * 0.3);
    expect(r.base).toBeGreaterThan(0);
    await expect.poll(() => opacidade(page, 'papel'), { timeout: 8000, intervals: [100, 200, 400] }).toBeGreaterThan(0.99);
  });

  test('CONTRASTE: de #destaques até #parceiros, #destaques segue cacau sólido e #parceiros (clara) fica sobre o palco claro', async ({ page }) => {
    await expect(page.locator('html')).toHaveAttribute('data-fundo-ativo', /.*/);
    const falhas: string[] = [];
    // topo de #parceiros de 110% a -10% da tela, em passos de 5%
    for (let f = 1.1; f >= -0.1; f -= 0.05) {
      await rolarSecaoPara(page, '#parceiros', f);
      const e = await page.evaluate(() => {
        const lojas = document.querySelector('#parceiros')!;
        return {
          topoLojas: lojas.getBoundingClientRect().top,
          vh: window.innerHeight,
          bgLojas: getComputedStyle(lojas).backgroundColor,
          bgPagamento: getComputedStyle(document.querySelector('#destaques')!).backgroundColor,
        };
      });
      const rotulo = `topo#parceiros=${Math.round(e.topoLojas)}/${e.vh}`;
      if (e.bgPagamento !== CACAU) falhas.push(`${rotulo}: #destaques com fundo ${e.bgPagamento}, esperado o cacau sólido`);
      if (e.bgLojas !== TRANSPARENTE) falhas.push(`${rotulo}: #parceiros com fundo ${e.bgLojas}, esperado transparente (palco claro)`);
      const visivel = (await opacidade(page, 'linho')) + (await opacidade(page, 'papel'));
      if (visivel < 0.99) falhas.push(`${rotulo}: palco sem camada clara visível (${visivel})`);
    }
    expect(falhas, falhas.join(' | ')).toEqual([]);
  });

  test('#destaques tem o cacau sólido do token também com o palco ativo (sem degradê)', async ({ page }) => {
    await expect(page.locator('html')).toHaveAttribute('data-fundo-ativo', /.*/);
    for (const id of ESCURAS) {
      const cor = await page.evaluate((sel) => {
        const s = getComputedStyle(document.querySelector(sel)!);
        return { bg: s.backgroundColor, img: s.backgroundImage };
      }, `#${id}`);
      expect(cor.bg, `#${id}`).toBe(CACAU);
      expect(cor.img, `#${id}`).toBe('none');
    }
  });

  test('seção escura como cortina: ao entrar, o cacau cobre a tela de baixo para cima (#destaques)', async ({ page }) => {
    await expect(page.locator('html')).toHaveAttribute('data-fundo-ativo', /.*/);
    for (const sel of ['#destaques']) {
      await rolarSecaoPara(page, sel, 0.5);
      const r = await page.evaluate((s) => {
        const l = document.querySelector(s)!.getBoundingClientRect();
        const x = Math.floor(window.innerWidth / 2);
        const noMeioBaixo = document.elementsFromPoint(x, Math.floor(window.innerHeight * 0.9)).some((e) => e.closest(s));
        return { topo: l.top, vh: window.innerHeight, noMeioBaixo };
      }, sel);
      expect(r.topo, `${sel}: topo deve estar dentro da viewport`).toBeGreaterThan(0);
      expect(r.noMeioBaixo, `abaixo do topo de ${sel} deve haver conteúdo da seção cacau`).toBe(true);
    }
  });

  test('a troca papel ↔ linho continua: Parceiros (linho) zera o papel e Depoimentos (papel) o leva a 1', async ({ page }) => {
    await expect(page.locator('html')).toHaveAttribute('data-fundo-ativo', /.*/);
    await rolarSecaoPara(page, '#parceiros', 0.2);
    await expect.poll(() => opacidade(page, 'papel'), { timeout: 8000, intervals: [100, 200, 400] }).toBeLessThan(0.01);
    expect(await opacidade(page, 'linho')).toBeGreaterThan(0.99);
    await rolarSecaoPara(page, '#depoimentos', 0.2);
    await expect.poll(() => opacidade(page, 'papel'), { timeout: 8000, intervals: [100, 200, 400] }).toBeGreaterThan(0.99);
  });

  test('T090: em #lojas o palco mostra linho (camada linho ≈ 1, papel ≈ 0) e a seção é transparente — sem bloco escuro antes do footer', async ({ page }) => {
    await expect(page.locator('html')).toHaveAttribute('data-fundo-ativo', /.*/);
    await rolarSecaoPara(page, '#lojas', 0.2);
    await expect.poll(() => opacidade(page, 'linho'), { timeout: 8000, intervals: [100, 200, 400] }).toBeGreaterThan(0.99);
    await expect.poll(() => opacidade(page, 'papel'), { timeout: 8000, intervals: [100, 200, 400] }).toBeLessThan(0.01);
    expect((await fundoDasSecoes(page)).lojas).toBe(TRANSPARENTE);
  });

  test('a transição é reversível: de Depoimentos (papel ≈ 1) ao topo, o papel volta a ≈ 0', async ({ page }) => {
    await expect(page.locator('html')).toHaveAttribute('data-fundo-ativo', /.*/);
    await rolarSecaoPara(page, '#depoimentos', 0.2);
    await expect.poll(() => opacidade(page, 'papel'), { timeout: 8000, intervals: [100, 200, 400] }).toBeGreaterThan(0.99);
    await irAoTopo(page);
    await expect.poll(() => opacidade(page, 'papel'), { timeout: 8000, intervals: [100, 200, 400] }).toBeLessThan(0.01);
    await expect.poll(() => opacidade(page, 'linho')).toBeGreaterThan(0.99);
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
  expect(fundos.lojas, '#lojas (T090: linho, não mais cacau)').toBe(LINHO);
  expect(fundos.depoimentos, '#depoimentos').toBe(PAPEL);
  expect(fundos.inicio, '#inicio').toBe(PESSEGO);
  expect(fundos.destaques, '#destaques').toBe(CACAU);
  expect(fundos.parceiros, '#parceiros').toBe(LINHO);
  expect(fundos.frete, '#frete').toBe(LARANJA);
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
