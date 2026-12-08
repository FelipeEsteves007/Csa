import { expect, test, type Page } from '@playwright/test';
import * as site from '../../src/data/site';

// T082 — Cena 3D do quarto (tasks.md T082; DA-22, DA-9). Roda nos projetos desktop e celular, sobre dist/.
// Só cobre os caminhos SEM 3D (estáticos), que são estáveis no CI (nada depende de GPU):
//   - reduzir movimento; sem WebGL; celular fraco (deviceMemory baixo); sem JavaScript.
// Contrato (ver tests/pages/quarto-3d.test.ts):
//   - <section id="inicio" data-hero data-quarto-cena>, com [data-quarto-etapa="0..5"] e <img data-quarto-estatico alt>;
//   - o script marca a seção com data-quarto-modo="estatico" | "3d" depois de decidir (sem JS: atributo ausente);
//   - modo estático: nenhum <canvas>, nenhum pin (#inicio fora de .pin-spacer), imagem e TODOS os textos das etapas
//     visíveis, botão do WhatsApp visível. O "3d" real é verificação manual (ver relatório da tarefa).

type Cena = { imagemAlt: string; etapas: { titulo: string; texto: string }[] };
const cena = (site as { quartoCena?: Cena }).quartoCena;

const SECAO = '[data-quarto-cena]';
const IMG = `${SECAO} img[data-quarto-estatico]`;

function dados(): Cena {
  expect(cena, 'export `quartoCena` ausente em src/data/site.ts').toBeDefined();
  return cena!;
}

async function abrir(page: Page): Promise<void> {
  await page.goto('/', { waitUntil: 'load' });
}

async function esperarModoEstatico(page: Page): Promise<void> {
  await expect(page.locator(SECAO)).toHaveCount(1);
  await expect(page.locator(SECAO)).toHaveAttribute('data-quarto-modo', 'estatico');
}

async function verificarEstatico(page: Page): Promise<void> {
  const c = dados();
  await esperarModoEstatico(page);
  await expect(page.locator(`${SECAO} canvas`), 'modo estático não pode ter canvas').toHaveCount(0);
  expect(
    await page.evaluate((s) => !!document.querySelector(s)?.closest('.pin-spacer') || !!document.querySelector(`${s} .pin-spacer`), SECAO),
    'modo estático não pode ter pin',
  ).toBe(false);
  const img = page.locator(IMG);
  await expect(img).toHaveCount(1);
  await expect(img).toBeVisible();
  await expect(img).toHaveAttribute('alt', c.imagemAlt);
  await expect
    .poll(() => img.evaluate((i) => (i as HTMLImageElement).complete && (i as HTMLImageElement).naturalWidth > 0))
    .toBe(true);
  const etapas = page.locator(`${SECAO} [data-quarto-etapa]`);
  await expect(etapas).toHaveCount(6);
  for (const [i, e] of c.etapas.entries()) {
    const el = etapas.nth(i);
    await el.scrollIntoViewIfNeeded();
    await expect(el, `etapa ${i} visível`).toBeVisible();
    await expect(el).toContainText(e.titulo);
    await expect(el).toContainText(e.texto);
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth), 'rolagem horizontal').toBe(true);
}

async function whatsappVisivel(page: Page): Promise<void> {
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior }));
  const botao = page.locator(`${SECAO} [data-abre-seletor]`);
  await expect(botao).toHaveCount(1);
  await expect(botao).toBeVisible();
}

test.describe('T082 — reduzir movimento: quarto pronto estático, sem canvas nem pin', () => {
  test.use({ reducedMotion: 'reduce' });

  test('imagem, textos das 6 etapas e WhatsApp visíveis; sem canvas; sem pin', async ({ page }) => {
    await abrir(page);
    await verificarEstatico(page);
    await whatsappVisivel(page);
  });

  test('o <h1> continua sendo o do hero e a página tem um só <h1>', async ({ page }) => {
    await abrir(page);
    await expect(page.locator('h1')).toHaveCount(1);
    await expect(page.locator(`${SECAO} h1`)).toContainText(site.hero.titulo);
  });
});

test.describe('T082 — sem WebGL: cai para a imagem estática', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      const original = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, tipo: string, ...resto: unknown[]) {
        if (/webgl/i.test(tipo)) return null;
        return (original as (...a: unknown[]) => unknown).call(this, tipo, ...resto) as never;
      } as never;
    });
  });

  test('sem WebGL: modo estático, sem canvas, textos e imagem visíveis', async ({ page }) => {
    await abrir(page);
    await verificarEstatico(page);
    await whatsappVisivel(page);
  });
});

test.describe('T082 — celular fraco: não carrega o 3D', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      Object.defineProperty(navigator, 'deviceMemory', { value: 1, configurable: true });
      Object.defineProperty(navigator, 'hardwareConcurrency', { value: 2, configurable: true });
    });
  });

  test('deviceMemory 1 / 2 núcleos: modo estático e nenhum arquivo do Three baixado', async ({ page }) => {
    const baixados: string[] = [];
    page.on('response', (r) => {
      if (/\.js(\?|$)/.test(r.url())) baixados.push(r.url());
    });
    await abrir(page);
    await verificarEstatico(page);
    const comThree: string[] = [];
    for (const url of baixados) {
      const corpo = await (await page.request.get(url)).text();
      if (/WebGLRenderer/.test(corpo)) comThree.push(url);
    }
    expect(comThree, 'o Three foi baixado em aparelho fraco').toEqual([]);
  });
});

test.describe('T082 — sem JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('imagem do quarto, textos das 6 etapas, H1 e WhatsApp visíveis; sem canvas; sem modo definido', async ({ page }) => {
    const c = dados();
    await abrir(page);
    await expect(page.locator(SECAO)).toHaveCount(1);
    await expect(page.locator(SECAO)).not.toHaveAttribute('data-quarto-modo', /.*/);
    await expect(page.locator(`${SECAO} canvas`)).toHaveCount(0);
    await expect(page.locator(`${SECAO} h1`)).toBeVisible();
    await expect(page.locator(IMG)).toBeVisible();
    await expect(page.locator(IMG)).toHaveAttribute('alt', c.imagemAlt);
    const etapas = page.locator(`${SECAO} [data-quarto-etapa]`);
    await expect(etapas).toHaveCount(6);
    for (const [i, e] of c.etapas.entries()) {
      await etapas.nth(i).scrollIntoViewIfNeeded();
      await expect(etapas.nth(i)).toBeVisible();
      await expect(etapas.nth(i)).toContainText(e.titulo);
      await expect(etapas.nth(i)).toContainText(e.texto);
    }
    await whatsappVisivel(page);
  });
});

test.describe('T082 — com animação normal: o botão do WhatsApp nunca some', () => {
  test('em qualquer ponto da abertura há um botão de contato visível (hero, header ou flutuante)', async ({ page }) => {
    await abrir(page);
    for (const fracao of [0, 0.5, 1.5, 3]) {
      await page.evaluate((f) => window.scrollTo({ top: f * window.innerHeight, behavior: 'instant' as ScrollBehavior }), fracao);
      await page.waitForTimeout(250);
      const visiveis = await page.evaluate(() => {
        const alvos = [...document.querySelectorAll<HTMLElement>('[data-abre-seletor], a[href="#lojas"]')];
        return alvos.some((el) => {
          const r = el.getBoundingClientRect();
          const cs = getComputedStyle(el);
          return r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && cs.visibility !== 'hidden' && cs.display !== 'none' && Number(cs.opacity) > 0.1;
        });
      });
      expect(visiveis, `nenhum botão de contato visível em ${fracao} viewport(s) de rolagem`).toBe(true);
    }
  });
});
