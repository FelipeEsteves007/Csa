import { expect, test, type Page } from '@playwright/test';
import { rotulos } from '../../src/data/site';

// T023 — Botão flutuante de WhatsApp (SPEC M02; specs/design.md §2 e §5.1; tasks.md T023).
// Pronto quando: fixo no canto inferior direito, não cobre conteúdo essencial no celular, abre o seletor.
// Roda nos dois projetos do playwright.config.ts (desktop e celular/Pixel 7), sobre o build (dist/).
//
// Identificador estável do FAB: atributo `data-whatsapp-fab` (ver tests/pages/whatsapp-fab.test.ts).
//
// A página ainda está quase vazia (<main></main>). Para os testes de rolagem e de "não cobrir
// conteúdo" serem robustos hoje e continuarem válidos quando as seções chegarem, o teste injeta no
// FIM do <main> um espaçador alto + um parágrafo-marcador longo (largura total). Depois rola até o fim
// e verifica que nenhum texto/mídia visível da página (marcador, rodapé, o que existir) fica por
// baixo do FAB. Na prática o dev precisa reservar espaço no fim do documento (ex.: padding-bottom no
// body/main ≥ altura do FAB + margem) — o teste cobra o comportamento, não a técnica.

const FAB = '[data-whatsapp-fab]';
const SELETOR = '#seletor-loja';
const MARGEM_MAXIMA = 32; // distância máxima do FAB às bordas direita e inferior da viewport (px)
const ALVO_MINIMO = 44; // alvo de toque mínimo (px) — WCAG 2.5.5 / Apple HIG
const MARCADOR_ID = 'marcador-fim-conteudo-teste';

async function abrirPagina(page: Page): Promise<void> {
  await page.goto('/', { waitUntil: 'load' });
}

/** Injeta no fim do <main> um espaçador alto e um parágrafo longo que ocupa a largura toda. */
async function injetarConteudo(page: Page): Promise<void> {
  await page.evaluate((id) => {
    const main = document.querySelector('main') ?? document.body;
    const espacador = document.createElement('div');
    espacador.style.height = '250vh';
    espacador.setAttribute('data-teste-espacador', '');
    const marcador = document.createElement('p');
    marcador.id = id;
    marcador.textContent = Array.from({ length: 60 }, (_, i) => `texto final ${i}`).join(' ');
    main.append(espacador, marcador);
  }, MARCADOR_ID);
}

/** Rola até o fim do documento e espera a rolagem assentar (Lenis/scroll suave, se houver). */
async function rolarAteOFim(page: Page): Promise<void> {
  await page.evaluate(() => {
    window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' as ScrollBehavior });
  });
  await expect
    .poll(
      () =>
        page.evaluate(() => {
          const max = document.documentElement.scrollHeight - window.innerHeight;
          return Math.abs(window.scrollY - max);
        }),
      { message: 'a página não chegou ao fim da rolagem' },
    )
    .toBeLessThanOrEqual(2);
}

async function caixaFab(page: Page) {
  const caixa = await page.locator(FAB).boundingBox();
  expect(caixa, 'FAB sem caixa (não renderizado ou invisível)').not.toBeNull();
  return caixa!;
}

async function esperarCanto(page: Page): Promise<void> {
  const viewport = page.viewportSize()!;
  // poll: deixa eventual animação de entrada do FAB assentar.
  await expect
    .poll(async () => {
      const c = await page.locator(FAB).boundingBox();
      if (!c) return 'sem caixa';
      const direita = viewport.width - (c.x + c.width);
      const inferior = viewport.height - (c.y + c.height);
      return direita >= 0 && direita <= MARGEM_MAXIMA && inferior >= 0 && inferior <= MARGEM_MAXIMA
        ? 'no canto'
        : `fora do canto: direita=${direita.toFixed(1)} inferior=${inferior.toFixed(1)}`;
    })
    .toBe('no canto');
}

async function focoNoFab(page: Page): Promise<boolean> {
  return page.evaluate((sel) => !!document.activeElement?.matches(sel), FAB);
}

test.describe('T023 — botão flutuante de WhatsApp', () => {
  test('existe um FAB visível, com nome acessível do rótulo de site.ts', async ({ page }) => {
    await abrirPagina(page);
    const fab = page.locator(FAB);
    await expect(fab).toHaveCount(1);
    await expect(fab).toBeVisible();
    await expect(fab).toBeInViewport();
    await expect(page.getByRole('button', { name: rotulos.whatsapp }).and(fab)).toHaveCount(1);
  });

  test('position: fixed, ancorado no canto inferior direito (margem ≤ 32px)', async ({ page }) => {
    await abrirPagina(page);
    await expect(page.locator(FAB)).toHaveCSS('position', 'fixed');
    await esperarCanto(page);
  });

  test('alvo de toque ≥ 44×44 px', async ({ page }) => {
    await abrirPagina(page);
    await expect(page.locator(FAB)).toBeVisible();
    const caixa = await caixaFab(page);
    expect(caixa.width, 'largura do alvo de toque').toBeGreaterThanOrEqual(ALVO_MINIMO);
    expect(caixa.height, 'altura do alvo de toque').toBeGreaterThanOrEqual(ALVO_MINIMO);
  });

  test('continua visível no canto depois de rolar (meio e fim da página)', async ({ page }) => {
    await abrirPagina(page);
    await injetarConteudo(page);
    await page.evaluate(() => window.scrollTo({ top: window.innerHeight, behavior: 'instant' as ScrollBehavior }));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    await expect(page.locator(FAB)).toBeVisible();
    await expect(page.locator(FAB)).toBeInViewport();
    await esperarCanto(page);
    await rolarAteOFim(page);
    await expect(page.locator(FAB)).toBeInViewport();
    await esperarCanto(page);
  });

  test('fica por cima do conteúdo (o ponto central do FAB é o próprio FAB)', async ({ page }) => {
    await abrirPagina(page);
    await injetarConteudo(page);
    await esperarCanto(page);
    const c = await caixaFab(page);
    const noTopo = await page.evaluate(
      ({ x, y, sel }) => !!document.elementFromPoint(x, y)?.closest(sel),
      { x: c.x + c.width / 2, y: c.y + c.height / 2, sel: FAB },
    );
    expect(noTopo, 'outro elemento está por cima do FAB').toBe(true);
  });

  test('clicar abre o seletor de loja; ao fechar (Esc), o foco volta ao FAB', async ({ page }) => {
    await abrirPagina(page);
    await expect(page.locator(SELETOR)).not.toHaveAttribute('open', /.*/);
    await page.locator(FAB).click();
    await expect(page.locator(SELETOR)).toHaveAttribute('open', '');
    await expect(page.locator(SELETOR)).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.locator(SELETOR)).not.toHaveAttribute('open', /.*/);
    await expect.poll(() => focoNoFab(page)).toBe(true);
  });

  test('ao fechar pelo botão "Fechar", o foco volta ao FAB', async ({ page }) => {
    await abrirPagina(page);
    await page.locator(FAB).click();
    await expect(page.locator(SELETOR)).toHaveAttribute('open', '');
    await page.locator(SELETOR).getByRole('button', { name: 'Fechar', exact: true }).click();
    await expect(page.locator(SELETOR)).not.toHaveAttribute('open', /.*/);
    await expect.poll(() => focoNoFab(page)).toBe(true);
  });

  test('abre o seletor também pelo teclado (Enter com foco no FAB)', async ({ page }) => {
    await abrirPagina(page);
    await page.locator(FAB).focus();
    await page.keyboard.press('Enter');
    await expect(page.locator(SELETOR)).toHaveAttribute('open', '');
  });

  test('celular: no fim da página, nenhum texto/mídia fica escondido atrás do FAB', async ({ page }) => {
    test.skip(test.info().project.name !== 'celular', 'critério do celular (tasks.md T023)');
    await abrirPagina(page);
    await injetarConteudo(page);
    await rolarAteOFim(page);
    await esperarCanto(page);

    const cobertos = await page.evaluate(
      ({ sel, seletorDialog }) => {
        const fab = document.querySelector(sel)!;
        const f = fab.getBoundingClientRect();
        const intersecta = (r: DOMRect) =>
          r.width > 0 && r.height > 0 && r.left < f.right && r.right > f.left && r.top < f.bottom && r.bottom > f.top;
        const ignorar = (el: Element | null): boolean => {
          for (let e = el; e && e !== document.body; e = e.parentElement) {
            if (e === fab || e.matches(seletorDialog)) return true;
            const cs = getComputedStyle(e);
            if (cs.position === 'fixed' || cs.visibility === 'hidden' || cs.display === 'none') return true;
          }
          return false;
        };
        const achados: string[] = [];
        // Texto: retângulos reais das linhas (Range), não da caixa do bloco.
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let n = walker.nextNode(); n; n = walker.nextNode()) {
          const texto = n.textContent?.trim();
          const pai = n.parentElement;
          if (!texto || !pai || ['SCRIPT', 'STYLE', 'NOSCRIPT'].includes(pai.tagName) || ignorar(pai)) continue;
          const range = document.createRange();
          range.selectNodeContents(n);
          if ([...range.getClientRects()].some((r) => intersecta(r as DOMRect))) {
            achados.push(`texto em <${pai.tagName.toLowerCase()}>: "${texto.slice(0, 40)}"`);
          }
        }
        // Mídia e controles.
        for (const el of document.body.querySelectorAll('img, picture, video, svg, a, button, input, iframe')) {
          if (ignorar(el)) continue;
          if (intersecta(el.getBoundingClientRect())) achados.push(`<${el.tagName.toLowerCase()}>`);
        }
        return achados;
      },
      { sel: FAB, seletorDialog: SELETOR },
    );

    expect(cobertos, `conteúdo escondido atrás do FAB no fim da página: ${cobertos.join('; ')}`).toEqual([]);
    // Sanidade: o marcador injetado está mesmo visível no fim da rolagem.
    await expect(page.locator(`#${MARCADOR_ID}`)).toBeInViewport();
  });
});
