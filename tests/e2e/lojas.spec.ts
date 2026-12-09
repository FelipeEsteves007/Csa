import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
import * as site from '../../src/data/site';

// T038 + T081 + T088 + T089 — Lojas (SPEC CA02, CA03, CA04, CA09, CA10, CA11, CA14, CA22; DA-13, DA-15, DA-16, DA-22).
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
const MODAL = 'dialog#mapa-loja';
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

test.describe('T038 + T089 — lojas: estrutura, alinhamento, cantos suaves e cores', () => {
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

  test('T089: cards têm cantos arredondados suaves (sem o arco gigante da T088, <= 32px)', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    await page.locator(SECAO).scrollIntoViewIfNeeded();
    for (const loja of LOJAS) {
      const raios = await card(page, loja.id).evaluate((el) => {
        const cs = getComputedStyle(el);
        return {
          tl: parseFloat(cs.borderTopLeftRadius),
          tr: parseFloat(cs.borderTopRightRadius),
        };
      });
      expect(raios.tl, `${loja.id}: borderTopLeftRadius deve ser arredondado suave (> 0)`).toBeGreaterThan(0);
      expect(raios.tr, `${loja.id}: borderTopRightRadius deve ser arredondado suave (> 0)`).toBeGreaterThan(0);
      expect(raios.tl, `${loja.id}: borderTopLeftRadius não pode manter o arco gigante (<= 32px)`).toBeLessThanOrEqual(32);
      expect(raios.tr, `${loja.id}: borderTopRightRadius não pode manter o arco gigante (<= 32px)`).toBeLessThanOrEqual(32);
    }
  });

  // T089/T090 (DA-13, DA-15): seção CLARA (linho pelo palco; T090), h2 escuro (café) para contraste AA;
  // cards escuros em café com texto em linho; botão WhatsApp em laranja com texto escuro (café/marrom).
  test('T090: seção clara (transparente com motion, palco linho), h2 café, cards café com texto linho e WhatsApp laranja com texto escuro (DA-15)', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator('html')).toHaveAttribute('data-motion', /completo|movel/);
    const [cacau, cafe, linho, laranja, marrom, branco, papel] = [
      await corDoToken(page, '--cm-cacau'),
      await corDoToken(page, '--cm-cafe'),
      await corDoToken(page, '--cm-linho'),
      await corDoToken(page, '--cm-laranja'),
      await corDoToken(page, '--cm-marrom'),
      await corDoToken(page, '--cm-branco'),
      await corDoToken(page, '--cm-papel'),
    ];
    await page.locator(SECAO).scrollIntoViewIfNeeded();
    // com motion o fundo vem do palco (seção transparente); o fundo sólido linho é conferido nos testes reduced-motion/sem JS
    await expect(page.locator(SECAO)).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    await expect(page.locator(SECAO)).not.toHaveCSS('background-color', cacau);
    await expect(page.locator(`${SECAO} h2`)).toHaveCSS('color', cafe);

    for (const loja of LOJAS) {
      const c = card(page, loja.id);
      await expect(c).toHaveCSS('background-color', cafe);
      await expect(c).toHaveCSS('color', linho);
      await expect(c.getByRole('heading', { level: 3 })).toHaveCSS('color', linho);
      await expect(c.locator('address, ul').first()).toHaveCSS('color', linho);

      const wa = c.locator('a[href*="wa.me"], button[data-abre-seletor]').first();
      await expect(wa).toHaveCSS('background-color', laranja);
      const corTextoWa = await wa.evaluate((el) => getComputedStyle(el).color);
      expect([cafe, marrom], `DA-15: texto do WhatsApp de ${loja.id} deve ser café ou marrom sobre laranja (recebido: ${corTextoWa})`).toContain(
        corTextoWa,
      );
      expect([branco, linho, papel], `DA-15: nunca texto claro sobre laranja`).not.toContain(corTextoWa);
    }
  });

  test.describe('fundo sólido (reduced-motion e sem JS)', () => {
    test.describe('reduced-motion', () => {
      test.use({ reducedMotion: 'reduce' });
      test('seção em fundo linho sólido (T090)', async ({ page }) => {
        await page.goto('/', { waitUntil: 'load' });
        await expect(page.locator(SECAO)).toHaveCSS('background-color', await corDoToken(page, '--cm-linho'));
      });
    });
    test.describe('sem JavaScript', () => {
      test.use({ javaScriptEnabled: false });
      test('seção em fundo linho sólido (T090)', async ({ page }) => {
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

  test('sem rolagem horizontal causada pela seção de 360 a 1920 px (CA14)', async ({ page }) => {
    const larguras = test.info().project.name === 'celular' ? [360] : [360, 1024, 1440, 1920];
    for (const width of larguras) {
      await page.setViewportSize({ width, height: 800 });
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
      expect(m.existe, `#lojas ausente em ${width}px`).toBe(true);
      expect(m.direita, `#lojas vaza à direita em ${width}px`).toBeLessThanOrEqual(m.client);
      expect(m.scroll, `rolagem horizontal em ${width}px: ${m.scroll} > ${m.client}`).toBeLessThanOrEqual(m.client);
    }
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

test.describe('T038 + T089 — lojas: mapa em modal <dialog id="mapa-loja"> sob demanda (CA09, CA10, CA11, CA22, DA-16)', () => {
  test('antes do clique: dialog#mapa-loja fechado, zero iframes, sem [data-mapa-quadro] nos cards e zero requisições ao Google', async ({ page }) => {
    const vistas = await vigiarGoogle(page);
    await page.goto('/', { waitUntil: 'load' });
    await page.locator(SECAO).scrollIntoViewIfNeeded();
    await page.waitForTimeout(800);
    expect(vistas, `requisições ao Google antes do clique: ${vistas.join(', ')}`).toEqual([]);
    await expect(page.locator('iframe')).toHaveCount(0);

    const modal = page.locator(MODAL);
    await expect(modal).toHaveCount(1);
    await expect(modal).not.toHaveAttribute('open', /.*/);
    await expect(modal).toBeHidden();

    for (const loja of LOJAS) {
      await expect(card(page, loja.id).locator('[data-mapa-quadro]')).toHaveCount(0);
    }
  });

  test('com JS, lojas com endereço mostram "Ver mapa" (aria-haspopup="dialog", aria-controls="mapa-loja") e "Como chegar"', async ({ page }) => {
    test.skip(COM_MAPA.length === 0, 'nenhuma loja com endereço real');
    await page.goto('/', { waitUntil: 'load' });
    for (const loja of COM_MAPA) {
      const c = card(page, loja.id);
      await c.scrollIntoViewIfNeeded();
      const botao = c.getByRole('button', { name: /Ver mapa/ });
      await expect(botao).toBeVisible();
      await expect(botao).toHaveAttribute('aria-haspopup', 'dialog');
      await expect(botao).toHaveAttribute('aria-controls', 'mapa-loja');
      await expect(c.locator('a[data-como-chegar]')).toBeVisible();
    }
    for (const loja of LOJAS.filter((l) => pendente(l.endereco))) {
      await expect(card(page, loja.id).locator('[data-ver-mapa]')).toHaveCount(0);
    }
  });

  test('regressão T088: clicar em "Ver mapa" (Itaí) abre dialog#mapa-loja com 1 iframe e NÃO muda a altura dos 3 cards; Esc fecha e devolve foco', async ({ page }) => {
    test.skip(COM_MAPA.length === 0, 'nenhuma loja com endereço real');
    const vistas = await vigiarGoogle(page);
    await page.goto('/', { waitUntil: 'load' });
    await page.locator(SECAO).scrollIntoViewIfNeeded();

    const alvo = COM_MAPA.find((l) => l.id === 'itai') ?? COM_MAPA[0];
    const alturasAntes: Record<string, number> = {};
    for (const loja of LOJAS) {
      const c = card(page, loja.id);
      await expect(c).toBeVisible();
      const box = await c.boundingBox();
      expect(box, `card ${loja.id} sem boundingBox`).not.toBeNull();
      alturasAntes[loja.id] = box!.height;
    }

    const botao = card(page, alvo.id).locator('button[data-ver-mapa]');
    await botao.scrollIntoViewIfNeeded();
    await expect(botao).toBeVisible();
    expect(vistas).toEqual([]);

    await botao.click();

    const modal = page.locator(MODAL);
    await expect(modal).toHaveAttribute('open', '');
    await expect(modal).toBeVisible();
    await expect(modal.locator('[data-mapa-modal-titulo]')).toContainText(alvo.cidade);
    await expect(modal.locator('[data-mapa-modal-endereco]')).toContainText(alvo.endereco);
    await expect(modal.locator('iframe')).toHaveCount(1);
    await expect(page.locator('iframe')).toHaveCount(1);
    await expect(page.locator(`${SECAO} article[data-loja] iframe`)).toHaveCount(0);
    await expect(page.locator('form')).toHaveCount(0);

    const src = (await modal.locator('iframe').getAttribute('src')) ?? '';
    expect(src).toMatch(/^https:\/\/www\.google\.com\/maps\?q=.+&output=embed$/);
    await expect(modal.locator('iframe')).toHaveAttribute('title', /\S/);

    // Regressão direta do bug da T088: nenhum dos 3 cards pode esticar ou mudar de altura!
    for (const loja of LOJAS) {
      const box = await card(page, loja.id).boundingBox();
      expect(box, `card ${loja.id} sem boundingBox com modal aberto`).not.toBeNull();
      expect(
        Math.abs(box!.height - alturasAntes[loja.id]),
        `card ${loja.id} mudou de altura ao abrir o mapa (${alturasAntes[loja.id]} -> ${box!.height})`,
      ).toBeLessThanOrEqual(1);
    }

    // Esc fecha e devolve o foco ao botão "Ver mapa" que abriu o modal
    await page.keyboard.press('Escape');
    await expect(modal).not.toHaveAttribute('open', /.*/);
    await expect(modal).toBeHidden();
    await expect
      .poll(() => botao.evaluate((el) => el === document.activeElement))
      .toBe(true);

    for (const loja of LOJAS) {
      const box = await card(page, loja.id).boundingBox();
      expect(Math.abs(box!.height - alturasAntes[loja.id])).toBeLessThanOrEqual(1);
    }
  });

  test('trocar de loja atualiza o iframe sem duplicar; botão "Fechar" e backdrop fecham devolvendo foco', async ({ page }) => {
    test.skip(COM_MAPA.length < 2, 'menos de duas lojas com endereço real');
    await vigiarGoogle(page);
    await page.goto('/', { waitUntil: 'load' });

    const modal = page.locator(MODAL);
    const loja1 = COM_MAPA[0];
    const loja2 = COM_MAPA[1];
    const botao1 = card(page, loja1.id).locator('button[data-ver-mapa]');
    const botao2 = card(page, loja2.id).locator('button[data-ver-mapa]');

    await botao1.scrollIntoViewIfNeeded();
    await botao1.click();
    await expect(modal).toHaveAttribute('open', '');
    await expect(modal.locator('iframe')).toHaveCount(1);
    const src1 = (await modal.locator('iframe').getAttribute('src')) ?? '';
    expect(src1).toMatch(/^https:\/\/www\.google\.com\/maps\?q=.+&output=embed$/);
    await expect(modal.locator('[data-mapa-modal-titulo]')).toContainText(loja1.cidade);

    // Fecha pelo botão [data-fecha-mapa] ("Fechar") e devolve foco ao botão da loja 1
    await modal.locator('button[data-fecha-mapa]').click();
    await expect(modal).not.toHaveAttribute('open', /.*/);
    await expect
      .poll(() => botao1.evaluate((el) => el === document.activeElement))
      .toBe(true);

    // Abre pela loja 2: mantém 1 único iframe com src diferente
    await botao2.scrollIntoViewIfNeeded();
    await botao2.click();
    await expect(modal).toHaveAttribute('open', '');
    await expect(modal.locator('iframe')).toHaveCount(1);
    await expect(page.locator('iframe')).toHaveCount(1);
    const src2 = (await modal.locator('iframe').getAttribute('src')) ?? '';
    expect(src2).toMatch(/^https:\/\/www\.google\.com\/maps\?q=.+&output=embed$/);
    expect(src2, 'ao abrir outra loja o src do iframe deve mudar').not.toBe(src1);
    await expect(modal.locator('[data-mapa-modal-titulo]')).toContainText(loja2.cidade);
    await expect(modal.locator('[data-mapa-modal-endereco]')).toContainText(loja2.endereco);

    // Clique dentro do cabeçalho do modal NÃO fecha
    await modal.locator('[data-mapa-modal-titulo]').click();
    await expect(modal).toHaveAttribute('open', '');

    // Clique no backdrop (fora da caixa do modal) fecha e devolve foco ao botão da loja 2
    const caixa = await modal.boundingBox();
    expect(caixa).not.toBeNull();
    const ponto = { x: 4, y: 4 };
    const dentro =
      ponto.x >= caixa!.x &&
      ponto.x <= caixa!.x + caixa!.width &&
      ponto.y >= caixa!.y &&
      ponto.y <= caixa!.y + caixa!.height;
    if (!dentro) {
      await page.mouse.click(ponto.x, ponto.y);
      await expect(modal).not.toHaveAttribute('open', /.*/);
      await expect
        .poll(() => botao2.evaluate((el) => el === document.activeElement))
        .toBe(true);
    }
  });
});

test.describe('T038 + T089 — lojas: sem JavaScript (CA11)', () => {
  test.use({ javaScriptEnabled: false });

  test('todos os 3 cards, endereço, horário e "Como chegar" continuam visíveis; "Ver mapa" escondido e modal fechado', async ({ page }) => {
    await page.goto('/', { waitUntil: 'load' });
    await expect(page.locator(MODAL)).toBeHidden();
    for (const loja of LOJAS) {
      const c = card(page, loja.id);
      await expect(c).toBeVisible();
      await expect(c.getByRole('heading', { level: 3 })).toContainText(loja.cidade);
    }
    for (const loja of COM_MAPA) {
      const c = card(page, loja.id);
      await expect(c.locator('address')).toBeVisible();
      await expect(c.locator('a[data-como-chegar]')).toBeVisible();
      await expect(c.locator('button[data-ver-mapa]')).toBeHidden();
    }
  });
});
