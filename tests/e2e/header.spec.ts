import { existsSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';

// T030 — Header com navegação por âncoras (tasks.md T030; specs/design.md §1.2 e §2.2; DA-1, DA-15).
// Roda nos dois projetos do playwright.config.ts (desktop e celular/Pixel 7), sobre o build (dist/).
//
// Contrato (ver tests/pages/header.test.ts):
//   - <header data-header>, sticky no topo, fundo laranja com texto marrom (tokens, DA-15);
//   - <nav aria-label="Principal"> com <ul id="menu-principal">;
//   - celular (< 48rem = 768px): <button data-menu-toggle aria-controls="menu-principal"> visível,
//     lista oculta até clicar; aria-expanded alterna; Esc fecha e devolve o foco; clicar num link fecha;
//   - desktop (≥ 48rem): botão oculto, links sempre visíveis;
//   - sem JS: lista visível e botão oculto (o script é que liga o modo compacto);
//   - sem rolagem horizontal de 360 a 1920 px.
//
// Os alvos das âncoras (seções) ainda não existem: a rolagem até a seção é testada na T039, não aqui.

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIR_DEPOIMENTOS = join(RAIZ, 'src', 'content', 'depoimentos');
const TEM_DEPOIMENTOS =
  existsSync(DIR_DEPOIMENTOS) && readdirSync(DIR_DEPOIMENTOS).some((f) => f.endsWith('.json'));

const ROTULOS = ['Sobre', 'Destaques', 'Parceiros', 'Pagamento e entrega', 'Depoimentos', 'Lojas'].filter(
  (r) => TEM_DEPOIMENTOS || r !== 'Depoimentos',
);

const HEADER = '[data-header]';
const TOGGLE = '[data-menu-toggle]';
const LISTA = '#menu-principal';
const LARGURA_COMPACTA = 768; // 48rem com fonte padrão de 16px

async function abrirPagina(page: Page): Promise<void> {
  await page.goto('/', { waitUntil: 'load' });
}

function nav(page: Page) {
  return page.getByRole('navigation', { name: 'Principal' });
}

function link(page: Page, rotulo: string) {
  return nav(page).getByRole('link', { name: rotulo, exact: true });
}

function ehCelular(): boolean {
  return test.info().project.name === 'celular';
}

async function semRolagemHorizontal(page: Page): Promise<void> {
  const medidas = await page.evaluate(() => ({
    scroll: document.documentElement.scrollWidth,
    client: document.documentElement.clientWidth,
  }));
  expect(medidas.scroll, `rolagem horizontal: scrollWidth=${medidas.scroll} > clientWidth=${medidas.client}`).toBeLessThanOrEqual(
    medidas.client,
  );
}

/** Cor computada de um token (ex.: --cm-laranja), no formato rgb() do navegador. */
async function corDoToken(page: Page, token: string): Promise<string> {
  return page.evaluate((t) => {
    const el = document.createElement('span');
    el.style.color = `var(${t})`;
    document.body.append(el);
    const cor = getComputedStyle(el).color;
    el.remove();
    return cor;
  }, token);
}

test.describe('T030 — header: estrutura e cores', () => {
  test('existe um header visível no topo, com o nav "Principal"', async ({ page }) => {
    await abrirPagina(page);
    await expect(page.locator('header')).toHaveCount(1);
    const header = page.locator(HEADER);
    await expect(header).toBeVisible();
    await expect(header).toBeInViewport();
    await expect(header.getByRole('navigation', { name: 'Principal' })).toHaveCount(1);
    const caixa = await header.boundingBox();
    expect(caixa, 'header sem caixa').not.toBeNull();
    expect(Math.abs(caixa!.y), 'header deve começar no topo da página').toBeLessThanOrEqual(1);
  });

  test('logo leva a #inicio e tem nome acessível "Casa Móveis e Colchões"', async ({ page }) => {
    await abrirPagina(page);
    const logo = page.locator(HEADER).getByRole('link', { name: 'Casa Móveis e Colchões' });
    await expect(logo).toHaveCount(1);
    await expect(logo).toHaveAttribute('href', '#inicio');
    await expect(logo).toBeVisible();
  });

  test('fundo laranja (--cm-laranja) e texto marrom (--cm-marrom) — DA-15', async ({ page }) => {
    await abrirPagina(page);
    const laranja = await corDoToken(page, '--cm-laranja');
    const marrom = await corDoToken(page, '--cm-marrom');
    expect(laranja, 'token --cm-laranja não resolvido').not.toBe('');
    await expect(page.locator(HEADER)).toHaveCSS('background-color', laranja);
    await expect(page.locator(HEADER)).toHaveCSS('color', marrom);
    // Os links do menu também em marrom (nunca branco sobre laranja). No celular, abre o menu antes.
    if (ehCelular()) await page.locator(TOGGLE).click();
    for (const rotulo of ROTULOS) await expect(link(page, rotulo), rotulo).toHaveCSS('color', marrom);
  });

  test('header fica fixo no topo ao rolar (position: sticky)', async ({ page }) => {
    await abrirPagina(page);
    await expect(page.locator(HEADER)).toHaveCSS('position', 'sticky');
    // A página ainda é curta: injeta altura no <main> para poder rolar.
    await page.evaluate(() => {
      const main = document.querySelector('main') ?? document.body;
      const espacador = document.createElement('div');
      espacador.style.height = '300vh';
      espacador.setAttribute('data-teste-espacador', '');
      main.append(espacador);
      window.scrollTo({ top: window.innerHeight * 1.5, behavior: 'instant' as ScrollBehavior });
    });
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
    await expect(page.locator(HEADER)).toBeInViewport();
    await expect
      .poll(async () => Math.abs((await page.locator(HEADER).boundingBox())?.y ?? 999), {
        message: 'header deveria continuar colado no topo depois de rolar',
      })
      .toBeLessThanOrEqual(1);
  });
});

test.describe('T030 — header: celular (menu compacto)', () => {
  test.beforeEach(() => {
    test.skip(!ehCelular(), 'comportamento do celular (< 48rem)');
  });

  test('botão "Menu" visível e links ocultos até clicar', async ({ page }) => {
    await abrirPagina(page);
    const botao = page.locator(TOGGLE);
    await expect(botao).toBeVisible();
    await expect(page.getByRole('button', { name: /menu/i }).and(botao)).toHaveCount(1);
    await expect(botao).toHaveAttribute('aria-controls', 'menu-principal');
    await expect(botao).toHaveAttribute('aria-expanded', 'false');
    for (const rotulo of ROTULOS) await expect(link(page, rotulo), rotulo).toBeHidden();
  });

  test('clicar alterna aria-expanded e mostra/oculta os links na ordem', async ({ page }) => {
    await abrirPagina(page);
    const botao = page.locator(TOGGLE);
    await botao.click();
    await expect(botao).toHaveAttribute('aria-expanded', 'true');
    for (const rotulo of ROTULOS) await expect(link(page, rotulo), rotulo).toBeVisible();
    await expect(nav(page).locator(`${LISTA} a`)).toHaveText(ROTULOS);
    await botao.click();
    await expect(botao).toHaveAttribute('aria-expanded', 'false');
    for (const rotulo of ROTULOS) await expect(link(page, rotulo), rotulo).toBeHidden();
  });

  test('Esc fecha o menu e devolve o foco ao botão', async ({ page }) => {
    await abrirPagina(page);
    const botao = page.locator(TOGGLE);
    await botao.click();
    await expect(botao).toHaveAttribute('aria-expanded', 'true');
    await link(page, ROTULOS[0]).focus();
    await page.keyboard.press('Escape');
    await expect(botao).toHaveAttribute('aria-expanded', 'false');
    await expect(link(page, ROTULOS[0])).toBeHidden();
    await expect(botao).toBeFocused();
  });

  test('clicar num link fecha o menu', async ({ page }) => {
    await abrirPagina(page);
    const botao = page.locator(TOGGLE);
    await botao.click();
    await link(page, 'Lojas').click();
    await expect(botao).toHaveAttribute('aria-expanded', 'false');
    await expect(link(page, 'Lojas')).toBeHidden();
  });

  test('abre também pelo teclado (Enter com foco no botão)', async ({ page }) => {
    await abrirPagina(page);
    const botao = page.locator(TOGGLE);
    await botao.focus();
    await page.keyboard.press('Enter');
    await expect(botao).toHaveAttribute('aria-expanded', 'true');
    await expect(link(page, ROTULOS[0])).toBeVisible();
  });

  test('menu aberto não causa rolagem horizontal', async ({ page }) => {
    await abrirPagina(page);
    await page.locator(TOGGLE).click();
    await expect(page.locator(TOGGLE)).toHaveAttribute('aria-expanded', 'true');
    await semRolagemHorizontal(page);
  });
});

test.describe('T030 — header: desktop (links sempre visíveis)', () => {
  test.beforeEach(() => {
    test.skip(ehCelular(), 'comportamento do desktop (≥ 48rem)');
  });

  test('botão do menu oculto e todos os links visíveis, na ordem', async ({ page }) => {
    await abrirPagina(page);
    await expect(page.locator(TOGGLE)).toBeHidden();
    for (const rotulo of ROTULOS) await expect(link(page, rotulo), rotulo).toBeVisible();
    await expect(nav(page).locator(`${LISTA} a`)).toHaveText(ROTULOS);
  });
});

test.describe('T030 — header: larguras de 360 a 1920 px', () => {
  for (const largura of [360, 767, LARGURA_COMPACTA, 1024, 1920]) {
    test(`${largura}px: sem rolagem horizontal; modo ${largura < LARGURA_COMPACTA ? 'compacto' : 'completo'}`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: largura, height: 800 });
      await abrirPagina(page);
      await semRolagemHorizontal(page);
      if (largura < LARGURA_COMPACTA) {
        await expect(page.locator(TOGGLE)).toBeVisible();
        await expect(link(page, ROTULOS[0])).toBeHidden();
      } else {
        await expect(page.locator(TOGGLE)).toBeHidden();
        for (const rotulo of ROTULOS) await expect(link(page, rotulo), rotulo).toBeVisible();
      }
      // O header inteiro cabe na largura da tela.
      const caixa = await page.locator(HEADER).boundingBox();
      expect(caixa, 'header sem caixa').not.toBeNull();
      expect(caixa!.x + caixa!.width).toBeLessThanOrEqual(largura + 0.5);
    });
  }
});

test.describe('T030 — header: sem JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('links visíveis e botão do menu oculto (navegação acessível sem JS)', async ({ page }) => {
    await abrirPagina(page);
    await expect(page.locator(TOGGLE)).toBeHidden();
    for (const rotulo of ROTULOS) await expect(link(page, rotulo), rotulo).toBeVisible();
    await semRolagemHorizontal(page);
  });
});
