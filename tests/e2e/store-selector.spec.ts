import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';

// T021 — Seletor de loja (SPEC CA03 e CA22; specs/design.md §5.1).
// Roda sobre o build (dist/) servido pelo `astro preview` (playwright.config.ts).
//
// Os botões "Chamar no WhatsApp" de verdade só chegam na T022. Aqui o gatilho é injetado no topo do
// <main>: qualquer elemento com `data-abre-seletor` abre o seletor (delegação de clique no document).
//
// Os dados esperados vêm de src/content/lojas/*.json (só leitura). Lojas com número válido exigem o
// link wa.me certo, em nova aba; lojas `PENDENTE` (hoje Itaí) aparecem desabilitadas, sem link.
// A mensagem é fixa (DA-7): "Olá! Vim pelo site." — sem loja e sem produto.

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const WHATSAPP_REGEX = /^55\d{10,11}$/; // mesmo formato de src/scripts/whatsapp.ts (T020)

type LojaJson = { id: string; nome: string; cidade: string; whatsapp: string; ordem: number };

const LOJAS: LojaJson[] = readdirSync(join(RAIZ, 'src', 'content', 'lojas'))
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(join(RAIZ, 'src', 'content', 'lojas', f), 'utf8')) as LojaJson)
  .sort((a, b) => a.ordem - b.ordem);

const LOJAS_SEM_WHATSAPP = LOJAS.filter((l) => !WHATSAPP_REGEX.test(l.whatsapp));
const LOJAS_COM_WHATSAPP = LOJAS.filter((l) => WHATSAPP_REGEX.test(l.whatsapp));

const SELETOR = '#seletor-loja';
const GATILHO_ID = 'gatilho-teste-seletor';

async function abrirPagina(page: Page): Promise<void> {
  await page.goto('/', { waitUntil: 'load' });
}

/** Injeta `<button data-abre-seletor>` no topo do <main>. */
async function injetarGatilho(page: Page): Promise<void> {
  await page.evaluate(
    ({ id }) => {
      const main = document.querySelector('main') ?? document.body;
      const botao = document.createElement('button');
      botao.type = 'button';
      botao.id = id;
      botao.textContent = 'Chamar no WhatsApp';
      botao.setAttribute('data-abre-seletor', '');
      main.prepend(botao);
    },
    { id: GATILHO_ID },
  );
}

async function abrirSeletor(page: Page): Promise<void> {
  await abrirPagina(page);
  await injetarGatilho(page);
  await page.locator(`#${GATILHO_ID}`).click();
  await expect(page.locator(SELETOR)).toHaveAttribute('open', '');
}

/** true se o elemento com foco está dentro do dialog. */
async function focoDentroDoDialog(page: Page): Promise<boolean> {
  return page.evaluate((sel) => {
    const dialog = document.querySelector(sel);
    const ativo = document.activeElement;
    return !!dialog && !!ativo && ativo !== document.body && dialog.contains(ativo);
  }, SELETOR);
}

async function focoNoGatilho(page: Page): Promise<boolean> {
  return page.evaluate((id) => document.activeElement?.id === id, GATILHO_ID);
}

test.describe('T021 — seletor de loja: estrutura', () => {
  test('dados de teste: há 3 lojas em src/content/lojas', () => {
    expect(LOJAS.map((l) => l.id)).toEqual(['cerqueira-cesar', 'itai', 'avare']);
  });

  test('existe <dialog id="seletor-loja"> fechado no carregamento', async ({ page }) => {
    await abrirPagina(page);
    const dialog = page.locator(SELETOR);
    await expect(dialog).toHaveCount(1);
    expect(await dialog.evaluate((el) => el.tagName)).toBe('DIALOG');
    await expect(dialog).not.toHaveAttribute('open', /.*/);
    await expect(dialog).toBeHidden();
  });

  test('dialog tem título acessível via aria-labelledby (elemento existe, dentro do dialog, com texto)', async ({
    page,
  }) => {
    await abrirPagina(page);
    const dialog = page.locator(SELETOR);
    await expect(dialog).toHaveCount(1);
    const idTitulo = await dialog.getAttribute('aria-labelledby');
    expect(idTitulo, 'aria-labelledby ausente no dialog').toBeTruthy();
    const titulo = page.locator(`${SELETOR} [id="${idTitulo}"]`);
    await expect(titulo, `elemento #${idTitulo} não está dentro do dialog`).toHaveCount(1);
    expect((await titulo.textContent())?.trim()).not.toBe('');
  });

  test('dialog tem botão de fechar com nome acessível "Fechar"', async ({ page }) => {
    await abrirSeletor(page);
    await expect(page.locator(SELETOR).getByRole('button', { name: 'Fechar', exact: true })).toBeVisible();
  });

  test('CA09: a página continua sem <form> (dialog não usa <form method="dialog">)', async ({ page }) => {
    await abrirSeletor(page);
    await expect(page.locator('form')).toHaveCount(0);
  });
});

test.describe('T021 — seletor de loja: abertura e lojas (CA03)', () => {
  test('clicar em [data-abre-seletor] abre o dialog', async ({ page }) => {
    await abrirSeletor(page);
    await expect(page.locator(SELETOR)).toBeVisible();
  });

  test('lista as 3 lojas na ordem Cerqueira César, Itaí, Avaré', async ({ page }) => {
    await abrirSeletor(page);
    const texto = (await page.locator(SELETOR).innerText()).normalize('NFC');
    const posicoes = LOJAS.map((l) => texto.indexOf(l.cidade.normalize('NFC')));
    for (const [i, loja] of LOJAS.entries()) {
      expect(posicoes[i], `cidade "${loja.cidade}" não aparece no seletor`).toBeGreaterThanOrEqual(0);
    }
    expect(posicoes).toEqual([...posicoes].sort((a, b) => a - b));
    expect(LOJAS.map((l) => l.cidade)).toEqual(['Cerqueira César', 'Itaí', 'Avaré']);
  });

  test('loja sem WhatsApp válido aparece marcada aria-disabled="true" e sem link wa.me', async ({ page }) => {
    test.skip(LOJAS_SEM_WHATSAPP.length === 0, 'todas as lojas já têm WhatsApp (DA-5 resolvida)');
    await abrirSeletor(page);
    const dialog = page.locator(SELETOR);
    for (const loja of LOJAS_SEM_WHATSAPP) {
      const item = dialog.locator('[aria-disabled="true"]', { hasText: loja.cidade });
      expect(await item.count(), `item de ${loja.cidade} sem aria-disabled="true"`).toBeGreaterThanOrEqual(1);
      await expect(item.first()).toBeVisible();
      const temWaMe = await item.first().evaluate(
        (el) =>
          (el.getAttribute('href') ?? '').includes('wa.me') || !!el.querySelector('a[href*="wa.me"]'),
      );
      expect(temWaMe, `item de ${loja.cidade} (PENDENTE) não pode ter link wa.me`).toBe(false);
    }
  });

  test('nenhum link wa.me contém número PENDENTE (sem link quebrado)', async ({ page }) => {
    await abrirSeletor(page);
    const hrefs = await page
      .locator(`${SELETOR} a[href*="wa.me"]`)
      .evaluateAll((els) => els.map((el) => el.getAttribute('href') ?? ''));
    for (const href of hrefs) {
      expect(href).toMatch(/^https:\/\/wa\.me\/55\d{10,11}\?text=[^\s]+$/);
    }
    expect(hrefs.length).toBe(LOJAS_COM_WHATSAPP.length);
  });

  test('todo link wa.me no seletor abre em nova aba (target _blank, rel noopener)', async ({ page }) => {
    await abrirSeletor(page);
    const links = await page.locator(`${SELETOR} a[href*="wa.me"]`).evaluateAll((els) =>
      els.map((el) => ({ target: el.getAttribute('target'), rel: el.getAttribute('rel') ?? '' })),
    );
    for (const link of links) {
      expect(link.target).toBe('_blank');
      expect(link.rel.split(/\s+/)).toContain('noopener');
    }
  });

  test('loja com WhatsApp válido: link wa.me com o número daquela loja', async ({ page }) => {
    test.skip(LOJAS_COM_WHATSAPP.length === 0, 'nenhuma loja com WhatsApp válido');
    await abrirSeletor(page);
    for (const loja of LOJAS_COM_WHATSAPP) {
      const link = page.locator(`${SELETOR} a[href^="https://wa.me/${loja.whatsapp}?text="]`);
      await expect(link, `link wa.me de ${loja.cidade} ausente`).toHaveCount(1);
      await expect(link).toContainText(loja.cidade);
    }
  });

  test('a mensagem de todo link é a fixa "Olá! Vim pelo site." (sem loja nem produto)', async ({ page }) => {
    test.skip(LOJAS_COM_WHATSAPP.length === 0, 'nenhuma loja com WhatsApp válido');
    await abrirSeletor(page);
    for (const loja of LOJAS_COM_WHATSAPP) {
      const href = await page.locator(`${SELETOR} a[href^="https://wa.me/${loja.whatsapp}?text="]`).getAttribute('href');
      expect(href).toBe(`https://wa.me/${loja.whatsapp}?text=${encodeURIComponent('Olá! Vim pelo site.')}`);
    }
  });

  test('mesmo com data-produto no gatilho, o seletor ignora (não existe mais contexto de produto)', async ({ page }) => {
    test.skip(LOJAS_COM_WHATSAPP.length === 0, 'nenhuma loja com WhatsApp válido');
    await abrirPagina(page);
    await page.evaluate((id) => {
      const botao = document.createElement('button');
      botao.type = 'button';
      botao.id = id;
      botao.setAttribute('data-abre-seletor', '');
      botao.setAttribute('data-produto', 'Produto Teste E2E Ç');
      (document.querySelector('main') ?? document.body).prepend(botao);
    }, GATILHO_ID);
    await page.locator(`#${GATILHO_ID}`).click();
    await expect(page.locator(SELETOR)).toHaveAttribute('open', '');
    const hrefs = await page.locator(`${SELETOR} a[href*="wa.me"]`).evaluateAll((els) => els.map((e) => e.getAttribute('href') ?? ''));
    for (const href of hrefs) expect(decodeURIComponent(href)).not.toContain('Produto Teste E2E');
  });
});

test.describe('T021 — seletor de loja: teclado e foco (CA22)', () => {
  test('ao abrir, o foco vai para dentro do dialog', async ({ page }) => {
    await abrirSeletor(page);
    await expect.poll(() => focoDentroDoDialog(page)).toBe(true);
  });

  test('Tab repetido não sai do dialog', async ({ page }) => {
    await abrirSeletor(page);
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab');
      expect(await focoDentroDoDialog(page), `foco saiu do dialog no Tab nº ${i + 1}`).toBe(true);
    }
  });

  test('Shift+Tab repetido não sai do dialog', async ({ page }) => {
    await abrirSeletor(page);
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Shift+Tab');
      expect(await focoDentroDoDialog(page), `foco saiu do dialog no Shift+Tab nº ${i + 1}`).toBe(true);
    }
  });

  test('foco visível: elemento focado por teclado tem contorno (outline ou box-shadow)', async ({ page }) => {
    await abrirSeletor(page);
    await page.keyboard.press('Tab');
    const estilo = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el) return null;
      const cs = getComputedStyle(el);
      return { outlineStyle: cs.outlineStyle, outlineWidth: cs.outlineWidth, boxShadow: cs.boxShadow };
    });
    expect(estilo).not.toBeNull();
    const temOutline = estilo!.outlineStyle !== 'none' && parseFloat(estilo!.outlineWidth) > 0;
    const temSombra = estilo!.boxShadow !== 'none';
    expect(temOutline || temSombra, `sem indicação de foco: ${JSON.stringify(estilo)}`).toBe(true);
  });
});

test.describe('T021 — seletor de loja: fechar', () => {
  test('Esc fecha e devolve o foco ao gatilho', async ({ page }) => {
    await abrirSeletor(page);
    await page.keyboard.press('Escape');
    await expect(page.locator(SELETOR)).not.toHaveAttribute('open', /.*/);
    await expect.poll(() => focoNoGatilho(page)).toBe(true);
  });

  test('botão "Fechar" fecha e devolve o foco ao gatilho', async ({ page }) => {
    await abrirSeletor(page);
    await page.locator(SELETOR).getByRole('button', { name: 'Fechar', exact: true }).click();
    await expect(page.locator(SELETOR)).not.toHaveAttribute('open', /.*/);
    await expect.poll(() => focoNoGatilho(page)).toBe(true);
  });

  test('clique fora da caixa (backdrop) fecha', async ({ page }) => {
    await abrirSeletor(page);
    const caixa = await page.locator(SELETOR).boundingBox();
    expect(caixa).not.toBeNull();
    const ponto = { x: 4, y: 4 };
    const dentro =
      ponto.x >= caixa!.x &&
      ponto.x <= caixa!.x + caixa!.width &&
      ponto.y >= caixa!.y &&
      ponto.y <= caixa!.y + caixa!.height;
    expect(dentro, 'o canto superior esquerdo da tela não pode estar dentro da caixa do dialog').toBe(false);
    await page.mouse.click(ponto.x, ponto.y);
    await expect(page.locator(SELETOR)).not.toHaveAttribute('open', /.*/);
  });

  test('clique dentro da caixa (no título) NÃO fecha', async ({ page }) => {
    await abrirSeletor(page);
    const idTitulo = await page.locator(SELETOR).getAttribute('aria-labelledby');
    await page.locator(`${SELETOR} [id="${idTitulo}"]`).click();
    await expect(page.locator(SELETOR)).toHaveAttribute('open', '');
  });

  test('pode reabrir depois de fechar', async ({ page }) => {
    await abrirSeletor(page);
    await page.keyboard.press('Escape');
    await expect(page.locator(SELETOR)).not.toHaveAttribute('open', /.*/);
    await page.locator(`#${GATILHO_ID}`).click();
    await expect(page.locator(SELETOR)).toHaveAttribute('open', '');
  });
});

test.describe('T021 — seletor de loja: layout', () => {
  test('celular: folha inferior (encosta embaixo e ocupa a largura); desktop: centralizado', async ({
    page,
  }) => {
    await abrirSeletor(page);
    const viewport = page.viewportSize()!;
    const dialog = page.locator(SELETOR);
    const ehCelular = test.info().project.name === 'celular';

    if (ehCelular) {
      // Espera eventual animação de entrada terminar.
      await expect
        .poll(async () => {
          const c = await dialog.boundingBox();
          return c ? Math.abs(c.y + c.height - viewport.height) : Infinity;
        })
        .toBeLessThanOrEqual(2);
      const caixa = (await dialog.boundingBox())!;
      expect(caixa.width / viewport.width).toBeGreaterThanOrEqual(0.95);
    } else {
      await page.waitForTimeout(600); // deixa animação de entrada assentar
      const caixa = (await dialog.boundingBox())!;
      expect(viewport.height - (caixa.y + caixa.height), 'no desktop não deve encostar embaixo').toBeGreaterThan(
        2,
      );
      const centroX = caixa.x + caixa.width / 2;
      expect(Math.abs(centroX - viewport.width / 2)).toBeLessThanOrEqual(4);
      expect(caixa.width / viewport.width).toBeLessThan(0.95);
    }
  });
});
