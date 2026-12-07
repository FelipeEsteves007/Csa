import { expect, test, type Page } from '@playwright/test';

// T040 — Inicialização de motion com degradação (SPEC CA15 e CA12; specs/design.md §2.3).
// Roda nos dois projetos (desktop e celular/Pixel 7) sobre o build servido pelo `astro preview`.
//
// Contrato:
//   - motion.ts marca <html data-motion="reduzido|movel|completo">; com Lenis ativo o <html> ganha `lenis`;
//   - reduzido: sem Lenis, todo [data-anim] visível e sem deslocamento; sem JS: nada escondido, sem data-motion;
//   - seletor de loja aberto: <html> com `lenis-stopped`; ao fechar, sai;
//   - menu compacto fecha ao clicar fora e quando a janela passa de 48rem;
//   - âncoras continuam funcionando com Lenis.
// As animações de entrada só chegam na T041+: na T040 todo [data-anim] precisa estar visível sempre.

const ANIM = '[data-anim]';
// T043: o palco de fundo é decorativo (aria-hidden) e fica display:none em reduced-motion/sem JS (ver fundo.spec.ts).
const ANIM_CONTEUDO = '[data-anim]:not([data-anim="fundo"])';
const TOGGLE = '[data-menu-toggle]';

function ehCelular(): boolean {
  return test.info().project.name === 'celular';
}

async function abrirPagina(page: Page): Promise<void> {
  await page.goto('/', { waitUntil: 'load' });
}

async function rolarAteOFim(page: Page): Promise<void> {
  const altura = await page.evaluate(() => document.documentElement.scrollHeight);
  const passo = await page.evaluate(() => window.innerHeight);
  for (let y = 0; y <= altura; y += passo) {
    await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' as ScrollBehavior }), y);
    await page.waitForTimeout(60);
  }
  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' as ScrollBehavior }));
  await page.waitForTimeout(200);
}

/** Lista [data-anim] que NÃO está plenamente visível (opacity != 1, visibility/display escondidos ou deslocado). */
async function animsEscondidos(page: Page, seletor: string = ANIM): Promise<string[]> {
  return page.evaluate((seletor) => {
    const ruins: string[] = [];
    document.querySelectorAll<HTMLElement>(seletor).forEach((el) => {
      const cs = getComputedStyle(el);
      const nome = `${el.tagName.toLowerCase()}[data-anim="${el.getAttribute('data-anim')}"]${el.id ? '#' + el.id : ''}`;
      if (cs.display === 'none') ruins.push(`${nome}: display none`);
      if (cs.visibility === 'hidden') ruins.push(`${nome}: visibility hidden`);
      if (Number(cs.opacity) !== 1) ruins.push(`${nome}: opacity ${cs.opacity}`);
      if (cs.transform !== 'none') {
        const m = cs.transform.match(/matrix(?:3d)?\(([^)]+)\)/);
        const v = m ? m[1].split(',').map(Number) : [];
        const tx = v.length === 6 ? v[4] : v.length === 16 ? v[12] : 0;
        const ty = v.length === 6 ? v[5] : v.length === 16 ? v[13] : 0;
        if (Math.abs(tx) > 0.5 || Math.abs(ty) > 0.5) ruins.push(`${nome}: transform ${cs.transform}`);
      }
    });
    return ruins;
  }, seletor);
}

async function contarAnims(page: Page, seletor: string = ANIM): Promise<number> {
  return page.locator(seletor).count();
}

test.describe('T040 — modo de motion', () => {
  test('desktop: data-motion="completo" e html.lenis', async ({ page }) => {
    test.skip(ehCelular(), 'só desktop');
    await abrirPagina(page);
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'completo');
    await expect(page.locator('html')).toHaveClass(/(^|\s)lenis(\s|$)/);
  });

  test('celular: data-motion="movel"', async ({ page }) => {
    test.skip(!ehCelular(), 'só celular');
    await abrirPagina(page);
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'movel');
  });

  test('celular: Lenis ligado também no modo móvel', async ({ page }) => {
    test.skip(!ehCelular(), 'só celular');
    await abrirPagina(page);
    await expect(page.locator('html')).toHaveClass(/(^|\s)lenis(\s|$)/);
  });
});

test.describe('T040 — prefers-reduced-motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('data-motion="reduzido", sem classe lenis', async ({ page }) => {
    await abrirPagina(page);
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduzido');
    await expect(page.locator('html')).not.toHaveClass(/(^|\s)lenis(\s|$)/);
  });

  test('todo [data-anim] visível e sem deslocamento, inclusive após rolar até o fim', async ({ page }) => {
    await abrirPagina(page);
    await expect(page.locator('html')).toHaveAttribute('data-motion', 'reduzido');
    expect(await contarAnims(page, ANIM_CONTEUDO), 'nenhum [data-anim] na página').toBeGreaterThan(0);
    expect(await animsEscondidos(page, ANIM_CONTEUDO)).toEqual([]);
    await rolarAteOFim(page);
    expect(await animsEscondidos(page, ANIM_CONTEUDO)).toEqual([]);
  });

});

test.describe('T040 — sem JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('todo [data-anim] com opacity 1 e visível; sem data-motion', async ({ page }) => {
    await abrirPagina(page);
    await expect(page.locator('html')).not.toHaveAttribute('data-motion', /.*/);
    expect(await contarAnims(page, ANIM_CONTEUDO), 'nenhum [data-anim] na página').toBeGreaterThan(0);
    expect(await animsEscondidos(page, ANIM_CONTEUDO)).toEqual([]);
    await expect(page.locator('html')).not.toHaveClass(/(^|\s)lenis(\s|$)/);
  });
});

test.describe('T040 — modo com animação: nada termina invisível', () => {
  test('após rolar a página inteira, todo [data-anim] está visível', async ({ page }) => {
    await abrirPagina(page);
    await expect(page.locator('html')).toHaveAttribute('data-motion', /completo|movel/);
    expect(await contarAnims(page), 'nenhum [data-anim] na página').toBeGreaterThan(0);
    await rolarAteOFim(page);
    expect(await animsEscondidos(page)).toEqual([]);
  });
});

test.describe('T040 — Lenis e o seletor de loja', () => {
  test('abrir o seletor para o Lenis (lenis-stopped); fechar com Esc volta', async ({ page }) => {
    test.skip(ehCelular(), 'verificado no desktop');
    await abrirPagina(page);
    const html = page.locator('html');
    await expect(html).toHaveClass(/(^|\s)lenis(\s|$)/);
    await expect(html).not.toHaveClass(/lenis-stopped/);

    await page.locator('[data-abre-seletor]').first().click();
    await expect(page.locator('dialog#seletor-loja')).toHaveAttribute('open', '');
    await expect(html).toHaveClass(/lenis-stopped/);

    await page.keyboard.press('Escape');
    await expect(page.locator('dialog#seletor-loja')).not.toHaveAttribute('open', '');
    await expect(html).not.toHaveClass(/lenis-stopped/);
    await expect(html).toHaveClass(/(^|\s)lenis(\s|$)/);
  });
});

test.describe('T040 — menu compacto (pendência da T030)', () => {
  test('celular: clicar fora do menu aberto fecha', async ({ page }) => {
    test.skip(!ehCelular(), 'menu compacto só no celular');
    await abrirPagina(page);
    const botao = page.locator(TOGGLE);
    await botao.click();
    await expect(botao).toHaveAttribute('aria-expanded', 'true');
    const { height } = page.viewportSize()!;
    // Canto inferior esquerdo: longe do header, do menu e do botão flutuante do WhatsApp.
    await page.mouse.click(4, height - 4);
    await expect(botao).toHaveAttribute('aria-expanded', 'false');
  });

  test('celular: clicar dentro do menu (fora de um link) não fecha', async ({ page }) => {
    test.skip(!ehCelular(), 'menu compacto só no celular');
    await abrirPagina(page);
    const botao = page.locator(TOGGLE);
    await botao.click();
    await expect(botao).toHaveAttribute('aria-expanded', 'true');
    await page.locator('#menu-principal').click({ position: { x: 2, y: 2 } });
    await expect(botao).toHaveAttribute('aria-expanded', 'true');
  });

  test('celular: passar de 375 para 1024 px com o menu aberto fecha o menu', async ({ page }) => {
    test.skip(!ehCelular(), 'menu compacto só no celular');
    await page.setViewportSize({ width: 375, height: 800 });
    await abrirPagina(page);
    const botao = page.locator(TOGGLE);
    await botao.click();
    await expect(botao).toHaveAttribute('aria-expanded', 'true');
    await page.setViewportSize({ width: 1024, height: 800 });
    await expect(botao).toHaveAttribute('aria-expanded', 'false');
  });

  test('desktop estreito: 375 -> 1024 com menu aberto também fecha', async ({ page }) => {
    test.skip(ehCelular(), 'cobertura equivalente no desktop');
    await page.setViewportSize({ width: 375, height: 800 });
    await abrirPagina(page);
    const botao = page.locator(TOGGLE);
    await botao.click();
    await expect(botao).toHaveAttribute('aria-expanded', 'true');
    await page.setViewportSize({ width: 1024, height: 800 });
    await expect(botao).toHaveAttribute('aria-expanded', 'false');
  });
});

test.describe('T040 — âncoras com Lenis', () => {
  test('desktop: clicar "Lojas" no menu leva #lojas para perto do topo', async ({ page }) => {
    test.skip(ehCelular(), 'verificado no desktop');
    await abrirPagina(page);
    await expect(page.locator('html')).toHaveClass(/(^|\s)lenis(\s|$)/);
    await page
      .getByRole('navigation', { name: 'Principal' })
      .getByRole('link', { name: 'Lojas', exact: true })
      .click();
    const alturaHeader = await page.locator('[data-header]').evaluate((el) => el.getBoundingClientRect().height);
    await expect
      .poll(async () => page.evaluate(() => Math.abs(document.querySelector('#lojas')!.getBoundingClientRect().top)), {
        timeout: 8000,
        message: '#lojas deveria chegar perto do topo da viewport',
      })
      .toBeLessThanOrEqual(alturaHeader + 40);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(200);
  });

  test('desktop: clicar "Lojas" no menu move o foco para #lojas e a URL termina com #lojas', async ({ page }) => {
    test.skip(ehCelular(), 'verificado no desktop');
    await abrirPagina(page);
    await expect(page.locator('html')).toHaveClass(/(^|\s)lenis(\s|$)/);
    await page
      .locator('nav[aria-label="Principal"]')
      .getByRole('link', { name: 'Lojas', exact: true })
      .click();
    // Espera a rolagem assentar (scrollY estável por vários ciclos).
    let anterior = -1;
    let estavel = 0;
    await expect
      .poll(
        async () => {
          const y = await page.evaluate(() => window.scrollY);
          estavel = Math.abs(y - anterior) < 1 && y > 200 ? estavel + 1 : 0;
          anterior = y;
          return estavel;
        },
        { timeout: 8000, intervals: [100], message: 'a rolagem deveria assentar' },
      )
      .toBeGreaterThanOrEqual(4);
    await expect
      .poll(
        () =>
          page.evaluate(() => {
            const alvo = document.querySelector('#lojas');
            const ativo = document.activeElement;
            return !!alvo && !!ativo && (ativo === alvo || alvo.contains(ativo));
          }),
        { timeout: 4000, message: 'document.activeElement deveria ser #lojas ou estar dentro dele' },
      )
      .toBe(true);
    expect(new URL(page.url()).hash).toBe('#lojas');
    expect(page.url().endsWith('#lojas')).toBe(true);
  });
});
