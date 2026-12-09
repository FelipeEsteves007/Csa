import { expect, test, type Page } from '@playwright/test';

// T030 + T080 — Header (tasks.md T080; DA-15, DA-22; alvo visual: specs/referencia/ `.hdr` e `.btn-mag`).
// Roda nos dois projetos do playwright.config.ts (desktop e celular/Pixel 7), sobre o build (dist/).
//
// Contrato (ver tests/pages/header.test.ts):
//   - <header data-header>, fixo no topo ao rolar (position fixed ou sticky), texto linho (--cm-linho) sobre fundo escuro;
//   - marca (link #inicio) com o símbolo e o nome em duas linhas;
//   - <nav aria-label="Principal"> com Entrega e montagem grátis, Destaques e Lojas; visível a partir de 900px;
//     abaixo disso: logo + botão e, embaixo, a faixa laranja "Entrega e montagem grátis" (#frete, texto marrom — DA-15, T092);
//   - botão "Fale com a loja": pílula laranja (--cm-laranja) com texto marrom (--cm-marrom, DA-15), leva a #lojas,
//     alvo de toque >= 44px, sempre visível (inclusive sem JS e no celular);
//   - NÃO há menu compacto (<button data-menu-toggle> saiu);
//   - sem rolagem horizontal de 360 a 1920 px.

const HEADER = '[data-header]';
const CTA = 'Fale com a loja';
const FAIXA = '[data-header] .cabecalho__faixa';
const LARGURA_NAV = 900; // abaixo disso o nav some (referência: @media (max-width: 900px))

function faixa(page: Page) {
  return page.locator(FAIXA);
}

async function abrirPagina(page: Page): Promise<void> {
  await page.goto('/', { waitUntil: 'load' });
}

function nav(page: Page) {
  return page.getByRole('navigation', { name: 'Principal' });
}

function cta(page: Page) {
  return page.locator(HEADER).getByRole('link', { name: CTA });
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

test.describe('T080 — header: estrutura e cores', () => {
  test('um header visível no topo, com a marca levando a #inicio e o nome acessível', async ({ page }) => {
    await abrirPagina(page);
    await expect(page.locator('header')).toHaveCount(1);
    const header = page.locator(HEADER);
    await expect(header).toBeVisible();
    await expect(header).toBeInViewport();
    const caixa = await header.boundingBox();
    expect(caixa, 'header sem caixa').not.toBeNull();
    expect(caixa!.y, 'header deve começar no topo da página').toBeLessThanOrEqual(24);

    const logo = header.getByRole('link', { name: /Casa Móveis e Colchões/ }).first();
    await expect(logo).toHaveAttribute('href', '#inicio');
    await expect(logo).toBeVisible();
    await expect(logo.locator('img')).toBeVisible();
  });

  test('não existe menu compacto (nenhum botão "Menu" nem data-menu-toggle)', async ({ page }) => {
    await abrirPagina(page);
    await expect(page.locator('[data-menu-toggle]')).toHaveCount(0);
    await expect(page.locator(HEADER).getByRole('button')).toHaveCount(0);
  });

  test('texto do header em linho (--cm-linho), sobre fundo escuro', async ({ page }) => {
    await abrirPagina(page);
    const linho = await corDoToken(page, '--cm-linho');
    expect(linho, 'token --cm-linho não resolvido').not.toBe('');
    await expect(page.locator(HEADER)).toHaveCSS('color', linho);
  });

  test('botão "Fale com a loja": fundo laranja, texto marrom (DA-15), leva a #lojas', async ({ page }) => {
    await abrirPagina(page);
    const laranja = await corDoToken(page, '--cm-laranja');
    const marrom = await corDoToken(page, '--cm-marrom');
    const botao = cta(page);
    await expect(botao).toBeVisible();
    await expect(botao).toHaveAttribute('href', '#lojas');
    await expect(botao).toHaveCSS('background-color', laranja);
    await expect(botao).toHaveCSS('color', marrom);
    // pílula: raio grande
    const raio = await botao.evaluate((el) => parseFloat(getComputedStyle(el).borderTopLeftRadius));
    expect(raio, 'botão deve ser uma pílula').toBeGreaterThanOrEqual(20);
  });

  test('DA-15: nenhum elemento do header com fundo laranja tem texto que não seja marrom', async ({ page }) => {
    await abrirPagina(page);
    const laranja = await corDoToken(page, '--cm-laranja');
    const marrom = await corDoToken(page, '--cm-marrom');
    const errados = await page.evaluate(
      ({ laranja, marrom }) => {
        const achados: string[] = [];
        for (const el of document.querySelectorAll('[data-header] *')) {
          const cs = getComputedStyle(el);
          if (cs.backgroundColor !== laranja) continue;
          // texto do elemento e dos descendentes sem fundo próprio
          const temTexto = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim());
          if (temTexto && cs.color !== marrom) achados.push(`${el.tagName} ${cs.color}`);
          for (const d of el.querySelectorAll('*')) {
            const ds = getComputedStyle(d);
            const t = [...d.childNodes].some((n) => n.nodeType === 3 && n.textContent?.trim());
            if (t && ds.backgroundColor === 'rgba(0, 0, 0, 0)' && ds.color !== marrom) achados.push(`${d.tagName} ${ds.color}`);
          }
        }
        return achados;
      },
      { laranja, marrom },
    );
    expect(errados, 'texto não marrom sobre laranja no header').toEqual([]);
  });

  test('alvo de toque do botão >= 44px de altura (e largura)', async ({ page }) => {
    await abrirPagina(page);
    const caixa = await cta(page).boundingBox();
    expect(caixa, 'botão sem caixa').not.toBeNull();
    expect(caixa!.height, `altura ${caixa!.height}px`).toBeGreaterThanOrEqual(44);
    expect(caixa!.width, `largura ${caixa!.width}px`).toBeGreaterThanOrEqual(44);
  });

  test('clicar no botão leva à seção Lojas', async ({ page }) => {
    await abrirPagina(page);
    await cta(page).click();
    await expect(page.locator('#lojas')).toBeInViewport();
  });

  test('header fica colado no topo ao rolar (fixed ou sticky)', async ({ page }) => {
    await abrirPagina(page);
    const posicao = await page.locator(HEADER).evaluate((el) => getComputedStyle(el).position);
    expect(['fixed', 'sticky'], `position: ${posicao}`).toContain(posicao);
    await page.evaluate(() => {
      window.scrollTo({ top: window.innerHeight * 1.5, behavior: 'instant' as ScrollBehavior });
    });
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(100);
    await expect(page.locator(HEADER)).toBeInViewport();
    await expect
      .poll(async () => Math.abs((await page.locator(HEADER).boundingBox())?.y ?? 999), {
        message: 'header deveria continuar no topo depois de rolar',
      })
      .toBeLessThanOrEqual(24);
  });
});

test.describe('T080 — header: celular (só logo + botão)', () => {
  test.beforeEach(() => {
    test.skip(!ehCelular(), 'comportamento do celular (< 900px)');
  });

  test('o nav fica oculto; marca e botão "Fale com a loja" visíveis', async ({ page }) => {
    await abrirPagina(page);
    await expect(nav(page)).toBeHidden();
    await expect(cta(page)).toBeVisible();
    await expect(page.locator(HEADER).getByRole('link', { name: /Casa Móveis e Colchões/ }).first()).toBeVisible();
    await semRolagemHorizontal(page);
  });
});

test.describe('T080 — header: desktop (nav com Destaques e Lojas)', () => {
  test.beforeEach(() => {
    test.skip(ehCelular(), 'comportamento do desktop (>= 900px)');
  });

  test('nav com só três links visíveis, na ordem, mais o botão', async ({ page }) => {
    await abrirPagina(page);
    await expect(nav(page)).toBeVisible();
    await expect(nav(page).getByRole('link')).toHaveText(['Entrega e montagem grátis', 'Destaques', 'Lojas']);
    await expect(nav(page).getByRole('link', { name: 'Destaques', exact: true })).toHaveAttribute('href', '#destaques');
    await expect(nav(page).getByRole('link', { name: 'Lojas', exact: true })).toHaveAttribute('href', '#lojas');
    await expect(nav(page).getByRole('link', { name: 'Entrega e montagem grátis', exact: true })).toHaveAttribute('href', '#frete');
    await expect(cta(page)).toBeVisible();
    await expect(faixa(page), 'no desktop a faixa do frete some (o item está no menu)').toBeHidden();
  });

  test('links do nav em linho (nunca marrom/escuro sobre o fundo escuro)', async ({ page }) => {
    await abrirPagina(page);
    const linho = await corDoToken(page, '--cm-linho');
    for (const rotulo of ['Entrega e montagem grátis', 'Destaques', 'Lojas']) {
      await expect(nav(page).getByRole('link', { name: rotulo, exact: true })).toHaveCSS('color', linho);
    }
  });
});

test.describe('T080 — header: larguras de 360 a 1920 px', () => {
  for (const largura of [360, 767, LARGURA_NAV - 1, LARGURA_NAV, 1024, 1920]) {
    test(`${largura}px: sem rolagem horizontal; nav ${largura < LARGURA_NAV ? 'oculto' : 'visível'}; botão sempre`, async ({
      page,
    }) => {
      await page.setViewportSize({ width: largura, height: 800 });
      await abrirPagina(page);
      await semRolagemHorizontal(page);
      if (largura < LARGURA_NAV) {
        await expect(nav(page)).toBeHidden();
        await expect(faixa(page)).toBeVisible();
        const f = (await faixa(page).boundingBox())!;
        expect(f.x + f.width, 'faixa cortada à direita').toBeLessThanOrEqual(largura + 0.5);
        const linha = await faixa(page).evaluate((el) => {
          const r = el.querySelector('span')!.getClientRects();
          return r.length;
        });
        expect(linha, 'o texto da faixa cabe numa linha').toBe(1);
      } else {
        await expect(nav(page)).toBeVisible();
        await expect(faixa(page)).toBeHidden();
      }
      await expect(cta(page)).toBeVisible();
      const caixa = await page.locator(HEADER).boundingBox();
      expect(caixa, 'header sem caixa').not.toBeNull();
      expect(caixa!.x + caixa!.width).toBeLessThanOrEqual(largura + 0.5);
      const botao = (await cta(page).boundingBox())!;
      expect(botao.x + botao.width, 'botão cortado à direita').toBeLessThanOrEqual(largura + 0.5);
      expect(botao.x, 'botão cortado à esquerda').toBeGreaterThanOrEqual(0);
    });
  }
});

test.describe('T080 — header: sem JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('botão "Fale com a loja" e nav acessíveis sem JS (a partir de 900px)', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 800 });
    await abrirPagina(page);
    await expect(cta(page)).toBeVisible();
    await expect(cta(page)).toHaveAttribute('href', '#lojas');
    await expect(nav(page).getByRole('link')).toHaveText(['Entrega e montagem grátis', 'Destaques', 'Lojas']);
    await semRolagemHorizontal(page);
  });

  test('no celular sem JS o botão e a faixa do frete continuam visíveis', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await abrirPagina(page);
    await expect(cta(page)).toBeVisible();
    await expect(faixa(page)).toBeVisible();
    await expect(faixa(page)).toHaveAttribute('href', '#frete');
    await semRolagemHorizontal(page);
  });
});

test.describe('T092 — faixa "Entrega e montagem grátis" (celular)', () => {
  test('laranja com texto marrom (DA-15) e leva à seção Frete', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 800 });
    await abrirPagina(page);
    const laranja = await corDoToken(page, '--cm-laranja');
    const marrom = await corDoToken(page, '--cm-marrom');
    await expect(faixa(page)).toHaveCSS('background-color', laranja);
    await expect(faixa(page)).toHaveCSS('color', marrom);
    const alt = (await faixa(page).boundingBox())!.height;
    expect(alt, 'alvo de toque').toBeGreaterThanOrEqual(32);
    await faixa(page).click();
    await expect(page).toHaveURL(/#frete$/);
  });
});
