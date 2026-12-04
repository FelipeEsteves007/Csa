import { expect, test, type Page } from '@playwright/test';
import * as site from '../../src/data/site';

// T031 — Hero (tasks.md T031; SPEC CA01, CA21, CA22, CA14; specs/design.md §1.2, §2.2 item 01, §5.1).
// Roda nos dois projetos do playwright.config.ts (desktop e celular/Pixel 7), sobre o build (dist/).
//
// Contrato (ver tests/pages/hero.test.ts):
//   - <section id="inicio" data-hero> primeiro no <main>; <h1 id="hero-titulo"> com hero.titulo + hero.destaque;
//   - botão WhatsApp = <button data-abre-seletor> (WhatsAppButton sem lojaId) → abre <dialog id="seletor-loja">;
//   - <a href="#lojas">{hero.verLojas}</a>;
//   - indicador [data-hero-rolar] com hero.rolarParaContinuar.
// O alvo #lojas só existe na T038: a rolagem até a seção é testada lá / na T039, não aqui.

type TextosHero = { titulo: string; destaque: string; subtitulo: string; verLojas: string; rolarParaContinuar: string };
// Namespace import: enquanto `hero` não existir em site.ts, o arquivo carrega e os testes falham com mensagem clara.
const textos = (site as { hero?: TextosHero }).hero;

const HERO = '[data-hero]';
const SELETOR = '#seletor-loja';
const INDICADOR = '[data-hero-rolar]';

function ehCelular(): boolean {
  return test.info().project.name === 'celular';
}

function textosHero(): TextosHero {
  expect(textos, 'export `hero` ausente em src/data/site.ts').toBeDefined();
  return textos!;
}

async function abrirPagina(page: Page): Promise<void> {
  await page.goto('/', { waitUntil: 'load' });
}

function hero(page: Page) {
  return page.locator(HERO);
}

function botaoWhatsApp(page: Page) {
  return hero(page).locator('[data-abre-seletor]');
}

function linkVerLojas(page: Page) {
  return hero(page).locator('a[href="#lojas"]');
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

async function focoNoBotaoDoHero(page: Page): Promise<boolean> {
  return page.evaluate(
    ({ heroSel }) => !!document.activeElement?.matches(`${heroSel} [data-abre-seletor]`),
    { heroSel: HERO },
  );
}

test.describe('T031 — hero: conteúdo e primeira dobra', () => {
  test('hero visível no topo, com o único <h1> (título + destaque) e o subtítulo', async ({ page }) => {
    const t = textosHero();
    await abrirPagina(page);
    await expect(hero(page)).toHaveCount(1);
    await expect(hero(page)).toHaveAttribute('id', 'inicio');
    await expect(hero(page)).toBeInViewport();
    await expect(page.locator('h1')).toHaveCount(1);
    const h1 = hero(page).getByRole('heading', { level: 1 });
    await expect(h1).toBeVisible();
    await expect(h1).toContainText(t.titulo);
    await expect(h1).toContainText(t.destaque);
    await expect(hero(page)).toContainText(t.subtitulo);
  });

  test('a região do hero tem nome acessível vindo do título', async ({ page }) => {
    const t = textosHero();
    await abrirPagina(page);
    const regiao = page.getByRole('region', { name: t.titulo });
    await expect(regiao.and(hero(page))).toHaveCount(1);
  });

  test('logo visível e carregado (imagem com alt do nome da empresa)', async ({ page }) => {
    await abrirPagina(page);
    const logo = hero(page).getByRole('img', { name: site.seo.nomeSite });
    await expect(logo.first()).toBeVisible();
    await expect(logo.first()).toBeInViewport();
    await expect
      .poll(() => logo.first().evaluate((img) => (img as HTMLImageElement).complete && (img as HTMLImageElement).naturalWidth > 0))
      .toBe(true);
  });

  test('WhatsApp e "Ver lojas" inteiros na primeira dobra (sem rolar)', async ({ page }) => {
    const t = textosHero();
    await abrirPagina(page);
    const whatsapp = hero(page).getByRole('button', { name: site.rotulos.whatsapp });
    await expect(whatsapp).toHaveCount(1);
    await expect(whatsapp).toBeVisible();
    await expect(whatsapp).toBeInViewport({ ratio: 1 });
    const verLojas = hero(page).getByRole('link', { name: t.verLojas });
    await expect(verLojas).toHaveCount(1);
    await expect(verLojas).toHaveAttribute('href', '#lojas');
    await expect(verLojas).toBeVisible();
    await expect(verLojas).toBeInViewport({ ratio: 1 });
    expect(await page.evaluate(() => window.scrollY), 'a página não deve ter rolado').toBe(0);
  });

  test('indicador "role para continuar" visível na primeira dobra', async ({ page }) => {
    const t = textosHero();
    await abrirPagina(page);
    const indicador = hero(page).locator(INDICADOR);
    await expect(indicador).toHaveCount(1);
    await expect(indicador).toBeVisible();
    await expect(indicador).toContainText(t.rolarParaContinuar);
    await expect(indicador).toBeInViewport();
  });

  test('alvos de toque do WhatsApp e do "Ver lojas" ≥ 44 px de altura', async ({ page }) => {
    await abrirPagina(page);
    for (const alvo of [botaoWhatsApp(page), linkVerLojas(page)]) {
      await expect(alvo).toBeVisible();
      const caixa = await alvo.boundingBox();
      expect(caixa, 'alvo sem caixa').not.toBeNull();
      expect(caixa!.height).toBeGreaterThanOrEqual(44);
    }
  });
});

test.describe('T031 — hero: WhatsApp abre o seletor de loja (§5.1)', () => {
  test('clicar no WhatsApp do hero abre o seletor; Esc fecha e devolve o foco ao botão', async ({ page }) => {
    await abrirPagina(page);
    await expect(page.locator(SELETOR)).not.toHaveAttribute('open', /.*/);
    await expect(botaoWhatsApp(page), 'botão WhatsApp do hero ausente').toHaveCount(1);
    await botaoWhatsApp(page).click();
    await expect(page.locator(SELETOR)).toHaveAttribute('open', '');
    await expect(page.locator(SELETOR)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator(SELETOR)).not.toHaveAttribute('open', /.*/);
    await expect.poll(() => focoNoBotaoDoHero(page)).toBe(true);
  });

  test('pelo teclado: Tab chega ao WhatsApp e ao "Ver lojas" do hero; Enter no WhatsApp abre o seletor (CA22)', async ({
    page,
  }) => {
    await abrirPagina(page);
    const alcancados = new Set<string>();
    for (let i = 0; i < 30 && alcancados.size < 2; i++) {
      await page.keyboard.press('Tab');
      const qual = await page.evaluate((heroSel) => {
        const el = document.activeElement;
        if (!el?.closest(heroSel)) return null;
        if (el.matches('[data-abre-seletor]')) return 'whatsapp';
        if (el.matches('a[href="#lojas"]')) return 'verLojas';
        if (el.closest('[data-hero-rolar]')) return 'indicador';
        return null;
      }, HERO);
      expect(qual, 'o indicador "role para continuar" não pode receber foco').not.toBe('indicador');
      if (qual) alcancados.add(qual);
    }
    expect([...alcancados].sort()).toEqual(['verLojas', 'whatsapp']);
    await expect(botaoWhatsApp(page)).toHaveCount(1);
    await botaoWhatsApp(page).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator(SELETOR)).toHaveAttribute('open', '');
  });
});

test.describe('T031 — hero: cores e contraste (DA-15, CA13, CA21)', () => {
  test('botão WhatsApp laranja (--cm-laranja) com texto marrom (--cm-marrom)', async ({ page }) => {
    await abrirPagina(page);
    const laranja = await corDoToken(page, '--cm-laranja');
    const marrom = await corDoToken(page, '--cm-marrom');
    await expect(botaoWhatsApp(page)).toHaveCSS('background-color', laranja);
    await expect(botaoWhatsApp(page)).toHaveCSS('color', marrom);
  });

  test('nenhum texto branco sobre laranja e todo texto do hero com contraste AA', async ({ page }) => {
    await abrirPagina(page);
    await expect(hero(page)).toBeVisible();
    // poll: deixa eventual animação de entrada (T041) assentar.
    await expect
      .poll(
        () =>
          page.evaluate((heroSel) => {
            type RGBA = [number, number, number, number];
            const parse = (c: string): RGBA => {
              const n = c.match(/[\d.]+/g)?.map(Number) ?? [0, 0, 0, 0];
              return [n[0], n[1], n[2], n[3] ?? 1];
            };
            const lum = ([r, g, b]: RGBA) => {
              const f = (v: number) => {
                const s = v / 255;
                return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
              };
              return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
            };
            const ratio = (a: RGBA, b: RGBA) => {
              const [l1, l2] = [lum(a), lum(b)].sort((x, y) => y - x);
              return (l1 + 0.05) / (l2 + 0.05);
            };
            /** Fundo efetivo: primeiro ancestral com fundo opaco (sobe até o <html>). */
            const fundo = (el: Element | null): RGBA => {
              for (let e = el; e; e = e.parentElement) {
                const bg = parse(getComputedStyle(e).backgroundColor);
                if (bg[3] > 0.5) return bg;
              }
              return [255, 255, 255, 1];
            };
            const problemas: string[] = [];
            const root = document.querySelector(heroSel);
            if (!root) return ['hero ausente'];
            const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
            for (let n = walker.nextNode(); n; n = walker.nextNode()) {
              const txt = n.textContent?.trim();
              const el = n.parentElement;
              if (!txt || !el) continue;
              const cs = getComputedStyle(el);
              if (cs.display === 'none' || cs.visibility === 'hidden') continue;
              const cor = parse(cs.color);
              const bg = fundo(el);
              const branco = cor[0] > 245 && cor[1] > 245 && cor[2] > 245;
              const laranjaBg = bg[0] > 200 && bg[1] > 90 && bg[1] < 180 && bg[2] < 100;
              if (branco && laranjaBg) problemas.push(`branco sobre laranja: "${txt.slice(0, 30)}"`);
              const px = parseFloat(cs.fontSize);
              const negrito = Number(cs.fontWeight) >= 700;
              const grande = px >= 24 || (negrito && px >= 18.5);
              const minimo = grande ? 3 : 4.5;
              const r = ratio(cor, bg);
              if (r < minimo) problemas.push(`contraste ${r.toFixed(2)} < ${minimo}: "${txt.slice(0, 30)}"`);
            }
            return problemas;
          }, HERO),
        { message: 'texto do hero sem contraste suficiente' },
      )
      .toEqual([]);
  });
});

test.describe('T031 — hero: larguras de 360 a 1920 px (CA14)', () => {
  for (const largura of [360, 768, 1920]) {
    test(`${largura}px: sem rolagem horizontal e botões visíveis`, async ({ page }) => {
      test.skip(ehCelular(), 'larguras forçadas só no projeto desktop');
      await page.setViewportSize({ width: largura, height: 800 });
      await abrirPagina(page);
      await expect(botaoWhatsApp(page)).toBeVisible();
      await expect(linkVerLojas(page)).toBeVisible();
      const m = await page.evaluate(() => ({
        scroll: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth,
      }));
      expect(m.scroll, `rolagem horizontal: ${m.scroll} > ${m.client}`).toBeLessThanOrEqual(m.client);
    });
  }
});

test.describe('T031 — hero: sem JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('título, logo, botões e indicador continuam visíveis', async ({ page }) => {
    const t = textosHero();
    await abrirPagina(page);
    await expect(hero(page).getByRole('heading', { level: 1 })).toBeVisible();
    await expect(hero(page).getByRole('img', { name: site.seo.nomeSite }).first()).toBeVisible();
    await expect(botaoWhatsApp(page)).toBeVisible();
    await expect(linkVerLojas(page)).toBeVisible();
    await expect(hero(page).locator(INDICADOR)).toContainText(t.rolarParaContinuar);
    await expect(hero(page).locator(INDICADOR)).toBeVisible();
  });
});
