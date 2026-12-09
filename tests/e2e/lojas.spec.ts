import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
import * as site from '../../src/data/site';

// T038 + T081 + T088 — Lojas (SPEC CA02, CA03, CA04, CA10, CA11, CA14; DA-13, DA-15, DA-16, DA-22).
// Desktop e Pixel 7, sobre o build. Contrato do HTML: tests/pages/lojas.test.ts.
// Nenhuma requisição real ao Google: tudo que for do Google é interceptado (responde página vazia).

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
type LojaJson = {
  id: string;
  cidade: string;
  endereco: string;
  whatsapp: string;
  ordem: number;
};
const LOJAS: LojaJson[] = readdirSync(join(RAIZ, 'src', 'content', 'lojas'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(join(RAIZ, 'src', 'content', 'lojas', f), 'utf8')) as LojaJson)
  .sort((a, b) => a.ordem - b.ordem);

const pendente = (v: string) => v.trim() === '' || /^PENDENTE\b/i.test(v.trim());
const COM_MAPA = LOJAS.filter((l) => !pendente(l.endereco));
const SEM_WHATSAPP = LOJAS.filter((l) => !/^55\d{10,11}$/.test(l.whatsapp));

const SECAO = '#lojas';
const GOOGLE = /google\.com\/maps|maps\.google|gstatic\.com|googleapis\.com/i;
const titulo = (site as unknown as { lojasSecao?: { titulo: string } }).lojasSecao?.titulo?.replace(/\s+/g, ' ').trim() ?? '';

const card = (page: Page, id: string) => page.locator(`${SECAO} article[data-loja="${id}"]`);

/** Registra requisições ao Google e impede que saiam para a rede (responde página vazia). */
async function vigiarGoogle(page: Page): Promise<string[]> {
  const vistas: string[] = [];
  page.on('request', (r) => {
    if (GOOGLE.test(r.url())) vistas.push(r.url());
  });
  await page.route(GOOGLE, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<html><body>mapa</body></html>' }));
  return vistas;
}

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

test.describe('T038 + T088 — lojas: estrutura, alinhamento e cores', () => {
  test('três cards visíveis simultaneamente com h3 da cidade na ordem do JSON (lado a lado e mesma altura no desktop)', async ({ page }) => {
    expect(titulo, 'export `lojasSecao` ausente em site.ts').not.toBe('');
    await page.goto('/', { waitUntil: 'load' });
    const secao = page.locator(SECAO);
    await secao.scrollIntoViewIfNeeded();
    await expect(secao.getByRole('heading', { level: 2, name: titulo })).toBeVisible();
    const cards = secao.locator('article[data-loja]');
    await expect(cards).toHaveCount(LOJAS.length);

    const caixas: Array<{ id: string; x: number; y: number; width: number; height: number }> = [];
    for (const [i, loja] of LOJAS.entries()) {
      await expect(cards.nth(i)).toHaveAttribute('data-loja', loja.id);
      await expect(cards.nth(i).getByRole('heading', { level: 3 })).toContainText(loja.cidade);
      await cards.nth(i).scrollIntoViewIfNeeded();
      await expect(cards.nth(i)).toBeVisible();
      const box = await cards.nth(i).boundingBox();
      expect(box, `card ${loja.id} sem boundingBox`).not.toBeNull();
      caixas.push({ id: loja.id, ...box! });
    }

    // No desktop (>= 1024 px): 3 cards lado a lado na mesma linha e com a mesma altura.
    const largura = page.viewportSize()?.width ?? 0;
    if (largura >= 1024) {
      const tops = caixas.map((c) => c.y);
      const alturas = caixas.map((c) => c.height);
      expect(Math.max(...tops) - Math.min(...tops), 'cards desalinhados verticalmente no desktop').toBeLessThanOrEqual(2);
      expect(Math.max(...alturas) - Math.min(...alturas), 'cards com alturas diferentes no desktop').toBeLessThanOrEqual(2);
      for (let i = 1; i < caixas.length; i++) {
        expect(caixas[i].x, `card ${caixas[i].id} não está à direita do anterior`).toBeGreaterThanOrEqual(
          caixas[i - 1].x + caixas[i - 1].width - 1,
        );
      }
    }
  });

  test('foto da fachada de cada card carrega', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    for (const loja of LOJAS) {
      const img = card(page, loja.id).locator('img');
      await expect(img).toHaveCount(1);
      await img.scrollIntoViewIfNeeded();
      await expect(img).toBeVisible();
      await expect
        .poll(() => img.evaluate((el) => (el as HTMLImageElement).complete && (el as HTMLImageElement).naturalWidth > 0))
        .toBe(true);
    }
  });

  // T081 + T088 (DA-22): seção linho com h2 marrom; cards papel com texto marrom (address/ul);
  // h3 da cidade sobre a faixa escura degradê na base da foto em linho (AA sobre café).
  test('T088: título marrom; cards papel com texto marrom e h3 em linho sobre a faixa escura da foto', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    const [marrom, papel, linho] = [
      await corDoToken(page, '--cm-marrom'),
      await corDoToken(page, '--cm-papel'),
      await corDoToken(page, '--cm-linho'),
    ];
    await page.locator(SECAO).scrollIntoViewIfNeeded();
    await expect(page.locator(`${SECAO} h2`)).toHaveCSS('color', marrom);
    for (const loja of LOJAS) {
      await expect(card(page, loja.id)).toHaveCSS('background-color', papel);
      await expect(card(page, loja.id)).toHaveCSS('color', marrom);
      await expect(card(page, loja.id).getByRole('heading', { level: 3 })).toHaveCSS('color', linho);
      await expect(card(page, loja.id).locator('address, ul').first()).toHaveCSS('color', marrom);
    }
  });

  // T081: com motion ativo, #lojas (clara) fica transparente sobre o palco, que mostra o linho.
  test('com animação: #lojas transparente e o palco mostra o linho (camada papel em 0)', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('html')).toHaveAttribute('data-motion', /completo|movel/);
    await expect(page.locator('html')).toHaveAttribute('data-fundo-ativo', /.*/);
    const linho = await corDoToken(page, '--cm-linho');
    for (let i = 0; i < 3; i++) {
      await page.evaluate((s) => {
        const topo = document.querySelector(s)!.getBoundingClientRect().top - 0.1 * window.innerHeight;
        window.scrollTo({ top: Math.max(0, window.scrollY + topo), behavior: 'instant' as ScrollBehavior });
      }, SECAO);
      await page.waitForTimeout(150);
    }
    await expect(page.locator(SECAO)).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    const base = page.locator('[data-anim="fundo"] [data-fundo-camada="linho"]');
    await expect(base).toHaveCSS('background-color', linho);
    const papel = page.locator('[data-anim="fundo"] [data-fundo-camada="papel"]');
    await expect
      .poll(() => papel.evaluate((el) => Number(getComputedStyle(el).opacity)), { timeout: 8000, intervals: [100, 200, 400] })
      .toBeLessThan(0.01);
  });

  test.describe('fundo sólido (reduced-motion e sem JS)', () => {
    test.describe('reduced-motion', () => {
      test.use({ reducedMotion: 'reduce' });
      test('seção em fundo linho sólido', async ({ page }) => {
        await page.goto('/', { waitUntil: 'load' });
        await expect(page.locator(SECAO)).toHaveCSS(
          'background-color',
          await page.evaluate(() => {
            const el = document.createElement('span');
            el.style.backgroundColor = 'var(--cm-linho)';
            document.body.append(el);
            const cor = getComputedStyle(el).backgroundColor;
            el.remove();
            return cor;
          }),
        );
      });
    });
    test.describe('sem JavaScript', () => {
      test.use({ javaScriptEnabled: false });
      test('seção em fundo linho sólido', async ({ page }) => {
        await page.goto('/', { waitUntil: 'load' });
        await expect(page.locator(SECAO)).toHaveCSS('background-color', 'rgb(239, 230, 218)');
      });
    });
  });

  test('botões de WhatsApp e Instagram têm alvo de toque de pelo menos 44 px', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    for (const loja of LOJAS) {
      const alvos = card(page, loja.id).locator('a[href*="wa.me"], a[href*="instagram.com"], button[data-abre-seletor]');
      const n = await alvos.count();
      expect(n).toBeGreaterThanOrEqual(1);
      for (let i = 0; i < n; i++) {
        await alvos.nth(i).scrollIntoViewIfNeeded();
        const caixa = await alvos.nth(i).boundingBox();
        expect(caixa!.height).toBeGreaterThanOrEqual(44);
      }
    }
  });

  test('sem rolagem horizontal causada pela seção a 360 px', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await page.goto('/', { waitUntil: 'load' });
    await page.locator(SECAO).scrollIntoViewIfNeeded();
    const m = await page.evaluate((sel) => {
      const r = document.querySelector(sel)?.getBoundingClientRect();
      return {
        existe: !!r,
        direita: r ? Math.round(r.right) : 0,
        scroll: document.documentElement.scrollWidth,
        client: document.documentElement.clientWidth,
      };
    }, SECAO);
    expect(m.existe, '#lojas ausente').toBe(true);
    expect(m.direita).toBeLessThanOrEqual(m.client);
    expect(m.scroll, `rolagem horizontal: ${m.scroll} > ${m.client}`).toBeLessThanOrEqual(m.client);
  });
});

test.describe('T038 — lojas: navegação', () => {
  test('"Ver lojas" do hero leva à seção #lojas', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    await page.locator('[data-hero] a[href="#lojas"]').click();
    await expect(page.locator(SECAO)).toBeInViewport();
    await expect(page.locator(`${SECAO} h2`)).toBeVisible();
  });

  test('o link "Lojas" do menu leva à seção', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    // T080: abaixo de 900px o nav some (só logo + "Fale com a loja"); no celular, rola até a seção.
    const link = page.locator('[data-header] nav a[href="#lojas"]');
    if (await link.isVisible()) await link.click();
    else await page.locator('#lojas').scrollIntoViewIfNeeded();
    await expect(page.locator(SECAO)).toBeInViewport();
  });
});

test.describe('T038 — lojas: contato (CA03, CA04)', () => {
  test('cada card tem o WhatsApp e o Instagram da própria loja', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    for (const loja of LOJAS) {
      const c = card(page, loja.id);
      if (/^55\d{10,11}$/.test(loja.whatsapp)) {
        const wa = c.locator('a[href*="wa.me"]');
        await expect(wa).toHaveCount(1);
        await expect(wa).toHaveAttribute(
          'href',
          `https://wa.me/${loja.whatsapp}?text=${encodeURIComponent(site.whatsappMensagem())}`,
        );
        await expect(wa).toHaveAttribute('target', '_blank');
        await expect(wa).toHaveAccessibleName(new RegExp(loja.cidade));
      }
      await expect(c.locator('a[href^="https://www.instagram.com/"]')).toHaveCount(1);
    }
  });

  test('loja sem WhatsApp válido: o botão abre o seletor de lojas', async ({ page }) => {
    test.skip(SEM_WHATSAPP.length === 0, 'todas as lojas já têm WhatsApp (DA-5 resolvida)');
    await page.goto('/', { waitUntil: 'load' });
    const loja = SEM_WHATSAPP[0];
    const botao = card(page, loja.id).locator('button[data-abre-seletor]');
    await expect(botao).toHaveCount(1);
    await expect(botao).toHaveAccessibleName(new RegExp(loja.cidade));
    await botao.scrollIntoViewIfNeeded();
    await botao.click();
    await expect(page.locator('#seletor-loja')).toHaveAttribute('open', '');
  });
});

test.describe('T038 + T088 — lojas: mapa em gaveta sob demanda (CA10, CA11, DA-16)', () => {
  test('antes do clique: gaveta [data-mapa-quadro] oculta, zero iframes e zero requisições ao Google', async ({ page }) => {
    const vistas = await vigiarGoogle(page);
    await page.goto('/', { waitUntil: 'load' });
    await page.locator(SECAO).scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    expect(vistas, `requisições ao Google antes do clique: ${vistas.join(', ')}`).toEqual([]);
    await expect(page.locator(`${SECAO} iframe`)).toHaveCount(0);
    for (const loja of COM_MAPA) {
      const c = card(page, loja.id);
      await expect(c.locator('[data-mapa-quadro]')).toBeHidden();
      await expect(c.locator('button[data-ver-mapa]')).toHaveAttribute('aria-expanded', 'false');
    }
  });

  test('com JS, lojas com endereço mostram "Ver mapa" (aria-expanded="false") e "Como chegar"', async ({ page }) => {
    test.skip(COM_MAPA.length === 0, 'nenhuma loja com endereço real');
    await page.goto('/', { waitUntil: 'load' });
    for (const loja of COM_MAPA) {
      const c = card(page, loja.id);
      await c.scrollIntoViewIfNeeded();
      const botao = c.getByRole('button', { name: /Ver mapa/ });
      await expect(botao).toBeVisible();
      await expect(botao).toHaveAttribute('aria-expanded', 'false');
      await expect(c.locator('[data-mapa-quadro]')).toBeHidden();
      await expect(c.locator('a[data-como-chegar]')).toBeVisible();
    }
    for (const loja of LOJAS.filter((l) => pendente(l.endereco))) {
      await expect(card(page, loja.id).locator('[data-ver-mapa]')).toHaveCount(0);
    }
  });

  test('clicar em "Ver mapa" abre a gaveta, cria um único iframe com foco (aria-expanded="true"); clicar de novo não duplica', async ({ page }) => {
    test.skip(COM_MAPA.length === 0, 'nenhuma loja com endereço real');
    const vistas = await vigiarGoogle(page);
    await page.goto('/', { waitUntil: 'load' });
    const alvo = COM_MAPA[0];
    const c = card(page, alvo.id);
    await c.scrollIntoViewIfNeeded();
    const botao = c.locator('button[data-ver-mapa]');
    const quadro = c.locator('[data-mapa-quadro]');
    await expect(botao).toBeVisible();
    await expect(botao).toHaveAttribute('aria-expanded', 'false');
    await expect(quadro).toBeHidden();
    expect(vistas).toEqual([]);

    await botao.click();

    await expect(quadro).toBeVisible();
    await expect(botao).toHaveAttribute('aria-expanded', 'true');
    await expect(c.locator('iframe')).toHaveCount(1);
    await expect(page.locator(`${SECAO} iframe`)).toHaveCount(1);
    const src = (await c.locator('iframe').getAttribute('src')) ?? '';
    expect(src).toMatch(/^https:\/\/www\.google\.com\/maps\?q=.+&output=embed$/);
    await expect(c.locator('iframe')).toHaveAttribute('title', /\S/);
    await expect
      .poll(() => page.evaluate(() => document.activeElement?.tagName))
      .toBe('IFRAME');
    await expect
      .poll(() => c.locator('iframe').evaluate((el) => el === document.activeElement))
      .toBe(true);

    // 2º clique recolhe a gaveta sem destruir nem duplicar o iframe; 3º clique reabre sem recarregar.
    const requisicoesAntes = vistas.length;
    await botao.click();
    await expect(botao).toHaveAttribute('aria-expanded', 'false');
    await expect(quadro).toBeHidden();
    await expect(page.locator(`${SECAO} iframe`)).toHaveCount(1);
    expect(vistas.length, 'novo clique não deve disparar nova requisição ao Google').toBe(requisicoesAntes);

    await botao.click();
    await expect(botao).toHaveAttribute('aria-expanded', 'true');
    await expect(quadro).toBeVisible();
    await expect(page.locator(`${SECAO} iframe`)).toHaveCount(1);
    expect(vistas.length, 'reabrir a gaveta não deve recarregar o iframe').toBe(requisicoesAntes);

    // Outras lojas continuam sem mapa carregado e com gaveta fechada.
    for (const outra of LOJAS.filter((l) => l.id !== alvo.id)) {
      await expect(card(page, outra.id).locator('iframe')).toHaveCount(0);
      await expect(card(page, outra.id).locator('[data-mapa-quadro]')).toBeHidden();
    }
  });

  test('cada loja com endereço carrega o próprio mapa (consulta diferente por loja)', async ({ page }) => {
    test.skip(COM_MAPA.length < 2, 'menos de duas lojas com endereço real');
    await vigiarGoogle(page);
    await page.goto('/', { waitUntil: 'load' });
    const consultas: string[] = [];
    for (const loja of COM_MAPA) {
      const c = card(page, loja.id);
      await c.scrollIntoViewIfNeeded();
      await c.locator('button[data-ver-mapa]').click();
      await expect(c.locator('[data-mapa-quadro]')).toBeVisible();
      await expect(c.locator('iframe')).toHaveCount(1);
      consultas.push((await c.locator('iframe').getAttribute('src')) ?? '');
    }
    expect(new Set(consultas).size).toBe(COM_MAPA.length);
    await expect(page.locator(`${SECAO} iframe`)).toHaveCount(COM_MAPA.length);
  });
});

test.describe('T038 + T088 — lojas: sem JavaScript', () => {
  test.use({ javaScriptEnabled: false });

  test('todos os 3 cards, endereço, horário e "Como chegar" continuam visíveis (gaveta do mapa oculta)', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    for (const loja of LOJAS) {
      const c = card(page, loja.id);
      await expect(c).toBeVisible();
      await expect(c.getByRole('heading', { level: 3 })).toContainText(loja.cidade);
    }
    for (const loja of COM_MAPA) {
      const c = card(page, loja.id);
      await expect(c.locator('address')).toBeVisible();
      await expect(c.locator('a[data-como-chegar]')).toBeVisible();
      await expect(c.locator('[data-mapa-quadro]')).toBeHidden();
    }
  });
});
