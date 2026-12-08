import { expect, test, type Page } from '@playwright/test';

// T087 — Cortes de texto, varredura de larguras (360..1920 px) e inclinação 3D no mouse ([data-tilt]).
// Garante que:
//   (1) no modo 3D do quarto (1024..1920 px), o texto das etapas cabe inteiro na coluna reservada e fica fora do header/bordas;
//   (2) nos Destaques (faixa horizontal no desktop), "Experimente antes de levar." nunca é coberto pelo 1º card;
//   (3) em 360, 768, 1024, 1440 e 1920 px, não há rolagem horizontal nem títulos/blocos cortados fora da tela;
//   (4) [data-tilt] inclina os cards dos Destaques (e imagem) ao mover o mouse, e zera ao sair; desligado em
//       prefers-reduced-motion e em dispositivos sem hover (celular).

function ehCelular(): boolean {
  return test.info().project.name === 'celular';
}

/** Caixa real dos glifos de um elemento (via Range), útil quando uma palavra longa vaza além do box do elemento. */
async function caixaRealDoTexto(page: Page, seletor: string) {
  return page.evaluate((sel) => {
    const el = document.querySelector<HTMLElement>(sel);
    if (!el) return null;
    const range = document.createRange();
    range.selectNodeContents(el);
    const r = range.getBoundingClientRect();
    const box = el.getBoundingClientRect();
    return {
      textoLeft: r.left,
      textoRight: r.right,
      textoTop: r.top,
      textoBottom: r.bottom,
      boxLeft: box.left,
      boxRight: box.right,
      scrollWidth: el.scrollWidth,
      clientWidth: el.clientWidth,
    };
  }, seletor);
}

test.describe('T087 — Destaques: título nunca é coberto pelo 1º card na faixa horizontal', () => {
  for (const [largura, altura] of [
    [1024, 768],
    [1280, 800],
    [1440, 900],
    [1920, 1080],
  ] as const) {
    test(`em ${largura}x${altura}: título "Experimente antes de levar." inteiro à esquerda do 1º card`, async ({ page }) => {
      test.skip(ehCelular(), 'só desktop');
      await page.setViewportSize({ width: largura, height: altura });
      await page.goto('/', { waitUntil: 'load' });
      await expect(page.locator('html')).toHaveAttribute('data-motion', 'completo');

      // Vai ao início da trava dos Destaques e espera o reveal-lines encerrar (SplitText revertido)
      await page.evaluate(() => {
        const spacer = document.querySelector('#destaques')?.closest<HTMLElement>('.pin-spacer');
        const alvo = spacer ?? document.querySelector<HTMLElement>('#destaques')!;
        const y = alvo.getBoundingClientRect().top + window.scrollY;
        window.scrollTo({ top: y, behavior: 'instant' as ScrollBehavior });
      });
      await expect(page.locator('#destaques-titulo .cm-linha-mask')).toHaveCount(0, { timeout: 5000 });

      const titulo = await caixaRealDoTexto(page, '#destaques-titulo');
      expect(titulo, '#destaques-titulo ausente').not.toBeNull();
      const primeiroCard = await page.locator('#destaques li[data-produto-id]').first().evaluate((el) => {
        const r = el.getBoundingClientRect();
        return { left: r.left, right: r.right, top: r.top, bottom: r.bottom };
      });
      const intro = await page.locator('#destaques .destaques__intro').evaluate((el) => {
        const r = el.getBoundingClientRect();
        return { left: r.left, right: r.right };
      });

      expect(titulo!.textoLeft, 'título cortado à esquerda').toBeGreaterThanOrEqual(0);
      expect(titulo!.scrollWidth, 'palavra do título vazou da caixa do h2').toBeLessThanOrEqual(titulo!.clientWidth + 2);
      expect(titulo!.textoRight, `título (${titulo!.textoRight}) invade o 1º card (${primeiroCard.left})`).toBeLessThanOrEqual(
        primeiroCard.left - 16,
      );
      expect(intro.right, 'bloco intro sobrepõe o 1º card').toBeLessThanOrEqual(primeiroCard.left + 1);
    });
  }
});

test.describe('T087 — varredura de cortes e sobreposições em 360, 768, 1024, 1440 e 1920 px', () => {
  for (const [largura, altura] of [
    [360, 800],
    [768, 1024],
    [1024, 768],
    [1440, 900],
    [1920, 1080],
  ] as const) {
    test(`em ${largura}x${altura}: sem rolagem horizontal, títulos dentro da tela e header sem sobreposição`, async ({ page }) => {
      test.skip(ehCelular(), 'varredura controlada pelos viewports do projeto desktop');
      await page.setViewportSize({ width: largura, height: altura });
      await page.goto('/', { waitUntil: 'load' });
      await page.waitForTimeout(250);

      const relatorio = await page.evaluate(() => {
        const w = document.documentElement.clientWidth;
        const overflowPagina = document.documentElement.scrollWidth > w;

        // Verifica o header: marca, nav (quando visível) e botão não podem se sobrepor nem sair da tela.
        const marca = document.querySelector('[data-header] .cabecalho__marca')?.getBoundingClientRect();
        const nav = document.querySelector('[data-header] .cabecalho__nav')?.getBoundingClientRect();
        const acao = document.querySelector('[data-header] .cabecalho__acao')?.getBoundingClientRect();
        const errosHeader: string[] = [];
        if (marca && acao && marca.right > acao.left + 1) errosHeader.push(`marca (${marca.right}) sobrepõe botão (${acao.left})`);
        if (nav && nav.width > 0) {
          if (marca && marca.right > nav.left + 1) errosHeader.push(`marca (${marca.right}) sobrepõe nav (${nav.left})`);
          if (acao && nav.right > acao.left + 1) errosHeader.push(`nav (${nav.right}) sobrepõe botão (${acao.left})`);
        }
        if (acao && acao.right > w + 1) errosHeader.push(`botão header sai pela direita (${acao.right} > ${w})`);

        // Verifica todos os títulos visíveis fora de faixa horizontal deslocada.
        const errosTitulos: string[] = [];
        const titulos = document.querySelectorAll<HTMLElement>('main h1, main h2, main h3');
        for (const h of titulos) {
          // Cards de Destaques em faixa horizontal ficam propositalmente à direita antes da rolagem.
          if (h.closest('[data-destaques-faixa]') && document.documentElement.dataset.motion === 'completo') continue;
          const cs = getComputedStyle(h);
          if (cs.display === 'none' || cs.visibility === 'hidden') continue;
          const r = h.getBoundingClientRect();
          if (r.width === 0 || r.height === 0) continue;
          const range = document.createRange();
          range.selectNodeContents(h);
          const tr = range.getBoundingClientRect();
          if (tr.left < -2) errosTitulos.push(`${h.textContent?.trim()}: corta esquerda (${Math.round(tr.left)})`);
          if (tr.right > w + 2) errosTitulos.push(`${h.textContent?.trim()}: corta direita (${Math.round(tr.right)} > ${w})`);
        }

        // Verifica que nenhum card de Lojas/Parceiros vaza da tela.
        const errosCards: string[] = [];
        for (const card of document.querySelectorAll<HTMLElement>('.loja, .parceiros__item')) {
          const r = card.getBoundingClientRect();
          if (r.left < -1 || r.right > w + 1) {
            errosCards.push(`${card.className}: fora da tela (${Math.round(r.left)}..${Math.round(r.right)} vs ${w})`);
          }
        }

        return { overflowPagina, scrollWidth: document.documentElement.scrollWidth, w, errosHeader, errosTitulos, errosCards };
      });

      expect(relatorio.overflowPagina, `overflow horizontal: ${relatorio.scrollWidth} > ${relatorio.w}`).toBe(false);
      expect(relatorio.errosHeader, 'sobreposição no header').toEqual([]);
      expect(relatorio.errosTitulos, 'títulos cortados').toEqual([]);
      expect(relatorio.errosCards, 'cards fora da tela').toEqual([]);
    });
  }
});

test.describe('T087 — Hero 3D: coluna de texto das etapas cabe inteira de 1024 a 1920 px', () => {
  for (const [largura, altura] of [
    [1024, 768],
    [1440, 900],
    [1920, 1080],
  ] as const) {
    test(`em ${largura}x${altura}: coluna das etapas não corta texto e deixa >= 50% livre à direita`, async ({ page }) => {
      test.skip(ehCelular(), 'só desktop');
      await page.setViewportSize({ width: largura, height: altura });
      await page.goto('/', { waitUntil: 'load' });

      // Ativa o layout CSS do modo 3D para validar o enquadramento real da coluna de texto (independente de GPU no CI).
      const medidas = await page.evaluate(() => {
        const secao = document.querySelector<HTMLElement>('[data-quarto-cena]')!;
        secao.dataset.quartoModo = '3d';
        const header = document.querySelector<HTMLElement>('[data-header]')!.getBoundingClientRect();
        const lista = secao.querySelector<HTMLElement>('[data-quarto-etapas]')!;
        const etapas = Array.from(secao.querySelectorAll<HTMLElement>('[data-quarto-etapa]'));
        const problemas: string[] = [];
        const rLista = lista.getBoundingClientRect();
        if (rLista.left < 0) problemas.push(`etapas cortadas à esquerda (${rLista.left})`);
        if (rLista.right > window.innerWidth * 0.45) {
          problemas.push(`etapas ocupam demais a largura (${Math.round(rLista.right)} / ${window.innerWidth})`);
        }
        for (const [i, e] of etapas.entries()) {
          e.style.opacity = '1';
          e.style.visibility = 'visible';
          const r = e.getBoundingClientRect();
          if (r.top < header.bottom - 2) problemas.push(`etapa ${i}: sobe atrás do header (${Math.round(r.top)} < ${Math.round(header.bottom)})`);
          if (r.bottom > window.innerHeight) problemas.push(`etapa ${i}: corta embaixo (${Math.round(r.bottom)} > ${window.innerHeight})`);
          if (e.scrollWidth > e.clientWidth + 2) problemas.push(`etapa ${i}: texto vaza horizontalmente (${e.scrollWidth} > ${e.clientWidth})`);
        }
        return { problemas, direitaColuna: rLista.right, largura: window.innerWidth };
      });

      expect(medidas.problemas).toEqual([]);
      expect(medidas.largura - medidas.direitaColuna, 'espaço livre à direita para a cena 3D').toBeGreaterThanOrEqual(largura * 0.55);

      // Confere também a seção Frete no modo 3D: nenhuma palavra do título pode quebrar no meio (ex. "montage / m").
      const quebraFrete = await page.evaluate(() => {
        const frete = document.querySelector<HTMLElement>('[data-frete-cena]')!;
        frete.dataset.freteModo = '3d';
        const h2 = frete.querySelector<HTMLElement>('#frete-titulo')!;
        const texto = h2.firstChild;
        if (!texto || texto.nodeType !== Node.TEXT_NODE) return [];
        const conteudo = texto.textContent ?? '';
        const quebradas: string[] = [];
        for (const m of conteudo.matchAll(/\S+/g)) {
          const range = document.createRange();
          range.setStart(texto, m.index!);
          range.setEnd(texto, m.index! + m[0].length);
          if (range.getClientRects().length > 1) quebradas.push(m[0]);
        }
        return quebradas;
      });
      expect(quebraFrete, 'palavra quebrada no meio no título do Frete 3D').toEqual([]);
    });
  }
});

test.describe('T087 — hover 3D ([data-tilt]) nos cards dos Destaques', () => {
  test.use({ viewport: { width: 1280, height: 800 } });

  test('mover o mouse sobre o card inclina em 3D e desloca a foto; sair zera o transform', async ({ page }) => {
    test.skip(ehCelular(), 'só desktop com hover');
    await page.goto('/', { waitUntil: 'load' });
    await page.evaluate(() => {
      const spacer = document.querySelector('#destaques')?.closest<HTMLElement>('.pin-spacer');
      const alvo = spacer ?? document.querySelector<HTMLElement>('#destaques')!;
      window.scrollTo({ top: alvo.getBoundingClientRect().top + window.scrollY, behavior: 'instant' as ScrollBehavior });
    });
    await page.waitForTimeout(350);

    const card = page.locator('#destaques li[data-tilt]').first();
    await expect(card).toBeVisible();
    const box = await card.boundingBox();
    expect(box).not.toBeNull();

    // Move o mouse para o canto superior direito do card
    await page.mouse.move(box!.x + box!.width * 0.85, box!.y + box!.height * 0.15);
    await expect
      .poll(() => card.evaluate((el) => (el as HTMLElement).style.transform))
      .toContain('rotateY(');
    await expect
      .poll(() => card.locator('img').evaluate((el) => (el as HTMLElement).style.transform))
      .toContain('scale(1.08)');

    // Sai do card -> zera o transform inline
    await page.mouse.move(5, 5);
    await expect
      .poll(() => card.evaluate((el) => (el as HTMLElement).style.transform))
      .toBe('');
    await expect
      .poll(() => card.locator('img').evaluate((el) => (el as HTMLElement).style.transform))
      .toBe('');
  });
});

test.describe('T087 — [data-tilt] desligado com prefers-reduced-motion', () => {
  test.use({ reducedMotion: 'reduce', viewport: { width: 1280, height: 800 } });

  test('não aplica rotação 3D ao passar o mouse', async ({ page }) => {
    test.skip(ehCelular(), 'só desktop');
    await page.goto('/', { waitUntil: 'load' });
    const card = page.locator('#destaques li[data-tilt]').first();
    await card.scrollIntoViewIfNeeded();
    const box = await card.boundingBox();
    expect(box).not.toBeNull();
    await page.mouse.move(box!.x + box!.width * 0.85, box!.y + box!.height * 0.15);
    await page.waitForTimeout(150);
    expect(await card.evaluate((el) => (el as HTMLElement).style.transform)).toBe('');
  });
});

test.describe('T087 — [data-tilt] desligado no celular (sem hover)', () => {
  test('não aplica rotação 3D no celular', async ({ page }) => {
    test.skip(!ehCelular(), 'só celular');
    await page.goto('/', { waitUntil: 'load' });
    const card = page.locator('#destaques li[data-tilt]').first();
    await card.scrollIntoViewIfNeeded();
    await card.tap();
    await page.waitForTimeout(150);
    expect(await card.evaluate((el) => (el as HTMLElement).style.transform)).toBe('');
  });
});
