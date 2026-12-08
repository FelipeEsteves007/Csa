import { expect, test, type Page } from '@playwright/test';
import * as site from '../../src/data/site';

// T083 — Seção "Frete e montagem grátis" (tasks.md T083; DA-11, DA-22, DA-9). Desktop e celular, sobre dist/.
// Só os caminhos SEM 3D (estáveis no CI; WebGL por software conta como sem WebGL): reduzir movimento, sem WebGL,
// celular fraco e sem JavaScript. Contrato: ver tests/pages/frete.test.ts.
//   - modo estático: <section id="frete" data-frete-modo="estatico">, sem canvas, sem pin (#frete fora de .pin-spacer),
//     imagem e os 2 passos visíveis; nada cortado na horizontal; o botão do WhatsApp (FAB) segue visível;
//   - sem JS: sem data-frete-modo; imagem e textos visíveis.
// O "3d" real (van sai da loja, para em frente à casa, luminária por último) é verificação manual.

type Frete = { titulo: string; imagemAlt: string; passos: { titulo: string; texto: string }[]; descontos: string };
const frete = (site as unknown as { freteSecao?: Frete }).freteSecao;
const SECAO = '#frete';
const IMG = `${SECAO} img[data-frete-estatico]`;

function dados(): Frete {
  expect(frete, 'export `freteSecao` ausente em src/data/site.ts').toBeDefined();
  return frete!;
}

async function abrir(page: Page): Promise<void> {
  await page.goto('/', { waitUntil: 'load' });
}

async function semRolagemHorizontal(page: Page): Promise<void> {
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth),
    'rolagem horizontal',
  ).toBe(true);
}

async function conteudoVisivel(page: Page): Promise<void> {
  const d = dados();
  await page.locator(SECAO).scrollIntoViewIfNeeded();
  await expect(page.locator(`${SECAO} h2`)).toContainText(d.titulo);
  // T086 (CA08): "sempre tem descontos especiais" visível dentro de #frete, em cor legível sobre o laranja (nunca branca)
  const frase = page.locator(SECAO).getByText(d.descontos, { exact: false });
  await expect(frase).toBeVisible();
  const cor = await frase.first().evaluate((el) => getComputedStyle(el).color);
  expect(cor, 'texto sobre laranja não pode ser branco/claro (DA-15)').not.toBe('rgb(255, 255, 255)');
  const img = page.locator(IMG);
  await expect(img).toHaveCount(1);
  await img.scrollIntoViewIfNeeded();
  await expect(img).toBeVisible();
  await expect(img).toHaveAttribute('alt', d.imagemAlt);
  await expect
    .poll(() => img.evaluate((i) => (i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth > 0))
    .toBe(true);
  const passos = page.locator(`${SECAO} [data-frete-passo]`);
  await expect(passos).toHaveCount(2);
  for (const [i, p] of d.passos.entries()) {
    await passos.nth(i).scrollIntoViewIfNeeded();
    await expect(passos.nth(i), `passo ${i} visível`).toBeVisible();
    await expect(passos.nth(i)).toContainText(p.titulo);
    await expect(passos.nth(i)).toContainText(p.texto);
    const opacidade = await passos.nth(i).evaluate((e) => Number(getComputedStyle(e).opacity));
    expect(opacidade, `passo ${i} apagado demais`).toBeGreaterThan(0.9);
  }
}

async function estatico(page: Page): Promise<void> {
  await expect(page.locator(SECAO)).toHaveCount(1);
  await expect(page.locator(SECAO)).toHaveAttribute('data-frete-modo', 'estatico');
  await expect(page.locator(`${SECAO} canvas`), 'modo estático não pode ter canvas').toHaveCount(0);
  expect(
    await page.evaluate(
      (s) => !!document.querySelector(s)?.closest('.pin-spacer') || !!document.querySelector(`${s} .pin-spacer`),
      SECAO,
    ),
    'modo estático não pode ter pin',
  ).toBe(false);
  await conteudoVisivel(page);
  await semRolagemHorizontal(page);
}

async function fabVisivel(page: Page): Promise<void> {
  await page.locator(SECAO).scrollIntoViewIfNeeded();
  await page.waitForTimeout(300);
  const visivel = await page.evaluate(() =>
    [...document.querySelectorAll<HTMLElement>('[data-abre-seletor]')].some((el) => {
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return (
        r.width > 0 &&
        r.height > 0 &&
        r.bottom > 0 &&
        r.top < innerHeight &&
        cs.visibility !== 'hidden' &&
        cs.display !== 'none' &&
        Number(cs.opacity) > 0.1
      );
    }),
  );
  expect(visivel, 'botão do WhatsApp (data-abre-seletor) não visível junto da seção do frete').toBe(true);
}

test.describe('T083 — reduzir movimento: maquete pronta estática, sem canvas nem pin', () => {
  test.use({ reducedMotion: 'reduce' });

  test('título, imagem e 2 passos visíveis; WhatsApp visível; sem rolagem horizontal', async ({ page }) => {
    await abrir(page);
    await estatico(page);
    await fabVisivel(page);
  });

  test('o título é um <h2> e a página continua com um só <h1>', async ({ page }) => {
    await abrir(page);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator(`${SECAO} h2`)).toHaveCount(1);
  });
});

test.describe('T083 — sem WebGL: cai para a imagem estática', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, tipo: string, ...resto: unknown[]) {
        if (/webgl/i.test(tipo)) return null;
        return (original as (...a: unknown[]) => unknown).call(this, tipo, ...resto) as never;
      } as never;
    });
  });

  test('modo estático completo', async ({ page }) => {
    await abrir(page);
    await estatico(page);
    await fabVisivel(page);
  });
});

test.describe('T083 — celular fraco: não carrega o 3D', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'deviceMemory', { value: 1, configurable: true });
      Object.defineProperty(navigator, 'hardwareConcurrency', { value: 2, configurable: true });
    });
  });

  test('modo estático e nenhum arquivo do Three baixado', async ({ page }) => {
    const baixados: string[] = [];
    page.on('response', (r) => {
      if (/\.js(\?|$)/.test(r.url())) baixados.push(r.url());
    });
    await abrir(page);
    await estatico(page);
    const comThree: string[] = [];
    for (const url of baixados) {
      const corpo = await (await page.request.get(url)).text();
      if (/WebGLRenderer/.test(corpo)) comThree.push(url);
    }
    expect(comThree, 'o Three foi baixado em aparelho fraco').toEqual([]);
  });
});

test.describe('T083 — sem JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('título, imagem e 2 passos visíveis; sem canvas; sem modo definido; sem rolagem horizontal', async ({ page }) => {
    await abrir(page);
    await expect(page.locator(SECAO)).toHaveCount(1);
    await expect(page.locator(SECAO)).not.toHaveAttribute('data-frete-modo', /.*/);
    await expect(page.locator(`${SECAO} canvas`)).toHaveCount(0);
    await conteudoVisivel(page);
    await semRolagemHorizontal(page);
  });
});

test.describe('T083 — larguras de 360 px e 1440 px: nada cortado', () => {
  for (const largura of [360, 1440]) {
    test(`reduzir movimento em ${largura}px: seção e imagem cabem na largura`, async ({ browser, baseURL }) => {
      const ctx = await browser.newContext({ viewport: { width: largura, height: 800 }, reducedMotion: 'reduce', baseURL });
      const page = await ctx.newPage();
      await page.goto('/', { waitUntil: 'load' });
      await page.locator(SECAO).scrollIntoViewIfNeeded();
      await semRolagemHorizontal(page);
      const caixa = await page.locator(IMG).boundingBox();
      expect(caixa, 'imagem sem caixa').not.toBeNull();
      expect(caixa!.x, 'imagem cortada à esquerda').toBeGreaterThanOrEqual(-1);
      expect(caixa!.x + caixa!.width, 'imagem cortada à direita').toBeLessThanOrEqual(largura + 1);
      const titulo = await page.locator(`${SECAO} h2`).boundingBox();
      expect(titulo, 'título sem caixa').not.toBeNull();
      expect(titulo!.x + titulo!.width, 'título cortado à direita').toBeLessThanOrEqual(largura + 1);
      await ctx.close();
    });
  }
});

test.describe('T083 — contraste (DA-15): texto marrom sobre laranja, nunca branco', () => {
  test.use({ reducedMotion: 'reduce' });

  test('cor do título e dos passos não é clara', async ({ page }) => {
    await abrir(page);
    const cores = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>('#frete h2, #frete h3, #frete [data-frete-passo] p')].map((el) => {
        const m = getComputedStyle(el).color.match(/\d+(\.\d+)?/g)!.map(Number);
        return { r: m[0], g: m[1], b: m[2] };
      }),
    );
    expect(cores.length, 'esperado h2 + 2 h3 + 2 p').toBeGreaterThanOrEqual(5);
    for (const c of cores) expect(Math.max(c.r, c.g, c.b), `cor clara demais: rgb(${c.r},${c.g},${c.b})`).toBeLessThan(110);
  });
});

test.describe('T083 — celular: textos dos passos acessíveis mesmo com a seção em modo 3d', () => {
  test.use({ reducedMotion: 'reduce', viewport: { width: 390, height: 800 } });

  test('os 2 textos dos passos aparecem na árvore de acessibilidade (modo estático e forçando data-frete-modo=3d)', async ({ page }) => {
    const d = dados();
    await abrir(page);
    for (const modo of ['estatico', '3d']) {
      await page.evaluate((m) => document.querySelector('#frete')!.setAttribute('data-frete-modo', m), modo);
      const arvore = await page.locator(SECAO).ariaSnapshot();
      for (const p of d.passos) {
        expect(arvore, `modo ${modo}: texto do passo "${p.titulo}" fora da árvore de acessibilidade`).toContain(p.texto);
      }
    }
  });
});
