import { expect, test, type Page } from '@playwright/test';
import * as site from '../../src/data/site';

// T039 — Rodapé e página inteira (tasks.md T039; SPEC CA14, CA09, CA01).
// Roda nos dois projetos (desktop e celular/Pixel 7), sobre o build (dist/).
// Contrato: ver tests/pages/footer.test.ts. FAB = [data-whatsapp-fab]; o body reserva --cm-reserva-fab.

const FOOTER = '[data-footer]';
const FAB = '[data-whatsapp-fab]';
const LARGURAS = [360, 390, 768, 1024, 1280, 1440, 1920];

function ehCelular(): boolean {
  return test.info().project.name === 'celular';
}

async function abrirPagina(page: Page): Promise<void> {
  await page.goto('/', { waitUntil: 'load' });
}

async function rolarAteOFim(page: Page): Promise<void> {
  await page.evaluate(() => {
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' as ScrollBehavior });
  });
  await expect
    .poll(() =>
      page.evaluate(() => Math.abs(window.scrollY - (document.documentElement.scrollHeight - window.innerHeight))),
    )
    .toBeLessThanOrEqual(2);
}

test.describe('T039 — rodapé: presença e posição', () => {
  test('um único rodapé, no fim da página, visível ao rolar até o fim', async ({ page }) => {
    await abrirPagina(page);
    await expect(page.locator('footer')).toHaveCount(1);
    await expect(page.locator(FOOTER)).toHaveCount(1);
    await rolarAteOFim(page);
    await expect(page.locator(FOOTER)).toBeVisible();
    await expect(page.locator(FOOTER)).toBeInViewport();
    const baseRodape = await page.locator(FOOTER).evaluate((el) => el.getBoundingClientRect().bottom + window.scrollY);
    const alturaDoc = await page.evaluate(() => document.documentElement.scrollHeight);
    // O rodapé termina no fim do conteúdo (a única folga é a reserva do FAB).
    expect(alturaDoc - baseRodape, 'rodapé não está no fim da página').toBeLessThanOrEqual(160);
  });

  test('o rodapé fica depois do <main> e mostra nome da empresa, cidades e copyright', async ({ page }) => {
    await abrirPagina(page);
    const depois = await page.evaluate(() => {
      const m = document.querySelector('main')!.getBoundingClientRect();
      const f = document.querySelector('[data-footer]')!.getBoundingClientRect();
      return f.top >= m.bottom - 1;
    });
    expect(depois, 'rodapé deve vir abaixo do <main>').toBe(true);
    await rolarAteOFim(page);
    await expect(page.locator(FOOTER)).toContainText(site.seo.nomeSite);
    await expect(page.locator(FOOTER)).toContainText(`© ${new Date().getFullYear()}`);
    for (const cidade of ['Cerqueira César', 'Itaí', 'Avaré']) await expect(page.locator(FOOTER)).toContainText(cidade);
    await expect(page.locator(FOOTER)).not.toContainText(/slogan/i);
  });

  test('T080: o link "Lojas" do nav do rodapé leva à seção Lojas', async ({ page }) => {
    await abrirPagina(page);
    await rolarAteOFim(page);
    await page.locator(FOOTER).getByRole('navigation').getByRole('link', { name: 'Lojas', exact: true }).click();
    await expect(page.locator('#lojas')).toBeInViewport();
  });

  test('T080: "Voltar ao topo" leva ao início da página', async ({ page }) => {
    await abrirPagina(page);
    await rolarAteOFim(page);
    await page.locator(FOOTER).getByRole('link', { name: /voltar ao topo/i }).click();
    await expect.poll(() => page.evaluate(() => window.scrollY), { timeout: 10_000 }).toBeLessThan(200);
  });

  test('T080: uma coluna por loja, sem texto inventado, e símbolo pequeno', async ({ page }) => {
    await abrirPagina(page);
    await rolarAteOFim(page);
    await expect(page.locator(`${FOOTER} [data-footer-loja]`)).toHaveCount(3);
    await expect(page.locator(FOOTER)).not.toContainText(/inaugura|em breve|PENDENTE/i);
    const larguras = await page.locator(`${FOOTER} img`).evaluateAll((imgs) => imgs.map((i) => i.getBoundingClientRect().width));
    for (const l of larguras) expect(l, 'logo gigante no rodapé').toBeLessThanOrEqual(64.5);
  });

  test('T080: rodapé escuro com texto em linho (--cm-linho)', async ({ page }) => {
    await abrirPagina(page);
    const linho = await page.evaluate(() => {
      const el = document.createElement('span');
      el.style.color = 'var(--cm-linho)';
      document.body.append(el);
      const c = getComputedStyle(el).color;
      el.remove();
      return c;
    });
    expect(linho).not.toBe('');
    await expect(page.locator(FOOTER)).toHaveCSS('color', linho);
  });
});

test.describe('T039 — rodapé: não é coberto pelo botão flutuante (celular e desktop)', () => {
  test('no fim da página nenhum texto/link do rodapé fica atrás do FAB', async ({ page }) => {
    await abrirPagina(page);
    await rolarAteOFim(page);
    await expect(page.locator(FAB)).toBeVisible();
    const cobertos = await page.evaluate(
      ({ fabSel, footerSel }) => {
        const f = document.querySelector(fabSel)!.getBoundingClientRect();
        const intersecta = (r: DOMRect | DOMRectReadOnly) =>
          r.width > 0 && r.height > 0 && r.left < f.right && r.right > f.left && r.top < f.bottom && r.bottom > f.top;
        const achados: string[] = [];
        const raiz = document.querySelector(footerSel)!;
        const walker = document.createTreeWalker(raiz, NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
          const txt = n.textContent?.trim();
          if (!txt) continue;
          const range = document.createRange();
          range.selectNodeContents(n);
          if ([...range.getClientRects()].some(intersecta)) achados.push(`texto: "${txt.slice(0, 40)}"`);
        }
        for (const el of raiz.querySelectorAll('img, a, button, svg')) {
          if (intersecta(el.getBoundingClientRect())) achados.push(`<${el.tagName.toLowerCase()}>`);
        }
        return achados;
      },
      { fabSel: FAB, footerSel: FOOTER },
    );
    expect(cobertos, `rodapé coberto pelo FAB: ${cobertos.join('; ')}`).toEqual([]);
  });

  test('a linha de copyright está inteira na tela e clicável pelo ponto central (nada por cima)', async ({ page }) => {
    await abrirPagina(page);
    await rolarAteOFim(page);
    const ok = await page.evaluate((footerSel) => {
      if (!document.querySelector(footerSel)) return null;
      const ano = String(new Date().getFullYear());
      const walker = document.createTreeWalker(document.querySelector(footerSel)!, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        if (!n.textContent?.includes(`© ${ano}`)) continue;
        const range = document.createRange();
        range.selectNodeContents(n);
        const r = range.getBoundingClientRect();
        const topo = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return {
          dentro: r.top >= 0 && r.bottom <= window.innerHeight,
          livre: !!topo?.closest(footerSel),
        };
      }
      return null;
    }, FOOTER);
    expect(ok, 'texto de copyright não encontrado').not.toBeNull();
    expect(ok!.dentro, 'copyright fora da tela').toBe(true);
    expect(ok!.livre, 'algo está por cima do copyright').toBe(true);
  });
});

test.describe('T039 — página inteira: sem rolagem horizontal de 360 a 1920 px (CA14)', () => {
  for (const largura of LARGURAS) {
    test(`${largura}px: scrollWidth <= clientWidth no topo e depois de rolar a página toda`, async ({ page }) => {
      test.skip(ehCelular(), 'larguras forçadas só no projeto desktop');
      await page.setViewportSize({ width: largura, height: 800 });
      await abrirPagina(page);
      const medir = () =>
        page.evaluate(() => ({
          scroll: document.documentElement.scrollWidth,
          client: document.documentElement.clientWidth,
        }));
      let m = await medir();
      expect(m.scroll, `topo: ${m.scroll} > ${m.client}`).toBeLessThanOrEqual(m.client);
      // Percorre a página para acionar conteúdo sob demanda/lazy.
      const altura = await page.evaluate(() => document.documentElement.scrollHeight);
      for (let y = 0; y < altura; y += 800) {
        await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' as ScrollBehavior }), y);
      }
      await rolarAteOFim(page);
      m = await medir();
      expect(m.scroll, `fim: ${m.scroll} > ${m.client}`).toBeLessThanOrEqual(m.client);
      await expect(page.locator(FOOTER)).toBeVisible();
      const caixa = await page.locator(FOOTER).boundingBox();
      expect(caixa!.x + caixa!.width, 'rodapé mais largo que a tela').toBeLessThanOrEqual(largura + 0.5);
    });
  }

  test('celular real (Pixel 7): sem rolagem horizontal na página inteira', async ({ page }) => {
    test.skip(!ehCelular(), 'só no projeto celular');
    await abrirPagina(page);
    await rolarAteOFim(page);
    const m = await page.evaluate(() => ({
      scroll: document.documentElement.scrollWidth,
      client: document.documentElement.clientWidth,
    }));
    expect(m.scroll, `${m.scroll} > ${m.client}`).toBeLessThanOrEqual(m.client);
  });
});

test.describe('T039 — página: todas as seções presentes e sem formulário (CA01, CA09)', () => {
  test('seções na ordem do design e nenhum <form>', async ({ page }) => {
    await abrirPagina(page);
    await expect(page.locator('form')).toHaveCount(0);
    const ordem = await page.evaluate(() =>
      [...document.querySelectorAll('main > section[id], main > .pin-spacer > section[id]')].map((s) => s.id),
    );
    const esperado = ['inicio', 'sobre', 'destaques', 'parceiros', 'pagamento', 'depoimentos', 'lojas'];
    expect(ordem.filter((id) => esperado.includes(id))).toEqual(
      esperado.filter((id) => id !== 'depoimentos' || ordem.includes('depoimentos')),
    );
    for (const id of ['inicio', 'sobre', 'destaques', 'parceiros', 'pagamento', 'lojas']) expect(ordem).toContain(id);
  });

  test('cada link do menu principal leva a uma seção existente', async ({ page }) => {
    await abrirPagina(page);
    const hrefs = await page.evaluate(() =>
      [...document.querySelectorAll('[data-header] a[href^="#"]')].map((a) => a.getAttribute('href')!),
    );
    for (const href of hrefs) await expect(page.locator(href), href).toHaveCount(1);
  });
});

test.describe('T039 — correção T031: botão de WhatsApp do hero tem a altura do "Ver lojas"', () => {
  test('alturas iguais (tolerância 1 px)', async ({ page }) => {
    await abrirPagina(page);
    const whatsapp = page.locator('[data-hero] [data-abre-seletor]');
    const verLojas = page.locator('[data-hero]').getByRole('link', { name: site.hero.verLojas });
    await expect(whatsapp).toBeVisible();
    await expect(verLojas).toBeVisible();
    const a = (await whatsapp.boundingBox())!;
    const b = (await verLojas.boundingBox())!;
    expect(Math.abs(a.height - b.height), `WhatsApp ${a.height}px vs Ver lojas ${b.height}px`).toBeLessThanOrEqual(1);
  });

  test('a regra .hero__botao (min-height: 3rem) chega ao botão de WhatsApp, não só ao link', async ({ page }) => {
    // Hoje as alturas coincidem por acaso (padding); a causa é o escopo do Astro: a classe não
    // alcança o botão do componente filho, que fica com o min-height próprio de 2.75rem.
    await abrirPagina(page);
    const minimos = await page.evaluate(() => {
      const px = (el: Element | null) => parseFloat(getComputedStyle(el!).minHeight);
      return {
        whatsapp: px(document.querySelector('[data-hero] [data-abre-seletor]')),
        verLojas: px(document.querySelector('[data-hero] a[href="#lojas"]')),
      };
    });
    expect(minimos.whatsapp, `min-height WhatsApp ${minimos.whatsapp}px vs Ver lojas ${minimos.verLojas}px`).toBe(
      minimos.verLojas,
    );
  });
});
