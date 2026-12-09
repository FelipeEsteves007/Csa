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

// T093 — Header do celular compacto ao rolar (DA-26). Só abaixo de 900px; desktop não muda.
// Topo (sem is-glass): header atual (barra + faixa laranja). Rolado (is-glass): a faixa sai (animada, só
// transform/opacity, <= ~500ms) e a barra vira pílula compacta (símbolo < 44px). O conteúdo não pula.
const SIMBOLO = '[data-header] .cabecalho__simbolo';
const BARRA = '[data-header] .cabecalho__barra';

async function irParaScroll(page: Page, y: number): Promise<void> {
  await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' as ScrollBehavior }), y);
  await expect.poll(() => page.evaluate(() => Math.round(window.scrollY))).toBeGreaterThanOrEqual(y === 0 ? 0 : y - 1);
}

async function esperarVidro(page: Page, ligado: boolean): Promise<void> {
  await expect(page.locator(HEADER)).toHaveClass(ligado ? /is-glass/ : /^(?!.*is-glass)/);
}

/** Espera o header parar de mexer: mesma caixa da barra e do símbolo por ~10 quadros seguidos. */
async function esperarEstavel(page: Page): Promise<void> {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        const q = (s: string) => document.querySelector(s)!.getBoundingClientRect();
        const assinatura = () => {
          const b = q('[data-header] .cabecalho__barra');
          const s = q('[data-header] .cabecalho__simbolo');
          const f = q('[data-header] .cabecalho__faixa');
          return [b.top, b.height, s.width, f.top, f.height].map((n) => n.toFixed(2)).join('|');
        };
        let ultima = assinatura();
        let iguais = 0;
        const passo = () => {
          const atual = assinatura();
          iguais = atual === ultima ? iguais + 1 : 0;
          ultima = atual;
          if (iguais >= 12) resolve();
          else requestAnimationFrame(passo);
        };
        requestAnimationFrame(passo);
      }),
  );
}

/** A faixa está à vista do usuário? (opacidade, visibility, e se sobra abaixo da barra dentro da tela) */
async function faixaAVista(page: Page): Promise<boolean> {
  return page.evaluate(() => {
    const f = document.querySelector('[data-header] .cabecalho__faixa') as HTMLElement;
    const b = document.querySelector('[data-header] .cabecalho__barra') as HTMLElement;
    const cs = getComputedStyle(f);
    const r = f.getBoundingClientRect();
    const br = b.getBoundingClientRect();
    let opac = 1;
    for (let el: HTMLElement | null = f; el; el = el.parentElement) opac *= parseFloat(getComputedStyle(el).opacity);
    if (cs.display === 'none' || cs.visibility === 'hidden' || opac < 0.05) return false;
    if (r.height < 4 || r.width < 4) return false;
    if (r.bottom <= br.bottom + 1 || r.bottom <= 0) return false; // escondida atrás/acima da barra
    return true;
  });
}

/** Parte de baixo do que o usuário vê do header (barra, ou faixa se ela estiver à vista). */
async function alturaVisivelDoHeader(page: Page): Promise<number> {
  const barra = (await page.locator(BARRA).boundingBox())!;
  const base = barra.y + barra.height;
  if (await faixaAVista(page)) {
    const f = (await faixa(page).boundingBox())!;
    return Math.max(base, f.y + f.height);
  }
  return base;
}

test.describe('T093 — header do celular: compacto ao rolar (DA-26)', () => {
  test.beforeEach(() => {
    test.skip(!ehCelular(), 'só abaixo de 900px');
  });

  test('no topo: faixa visível, link para #frete, texto "Entrega e montagem grátis", símbolo 44px', async ({ page }) => {
    await abrirPagina(page);
    await esperarVidro(page, false);
    await expect(faixa(page)).toBeVisible();
    await expect(faixa(page)).toHaveAttribute('href', '#frete');
    await expect(faixa(page)).toHaveText('Entrega e montagem grátis');
    expect(await faixaAVista(page), 'faixa à vista no topo').toBe(true);
    const s = (await page.locator(SIMBOLO).boundingBox())!;
    expect(Math.round(s.width), 'símbolo no topo').toBe(44);
  });

  test('rolado: a faixa sai da vista, não recebe Tab nem clique, e o header encolhe', async ({ page }) => {
    await abrirPagina(page);
    await esperarEstavel(page);
    const simboloTopo = (await page.locator(SIMBOLO).boundingBox())!.width;
    const alturaTopo = await alturaVisivelDoHeader(page);

    await irParaScroll(page, 1200);
    await esperarVidro(page, true);
    await esperarEstavel(page);

    expect(await faixaAVista(page), 'faixa ainda à vista depois de rolar').toBe(false);

    // não alcançável por Tab: do botão, o próximo foco não pode ser a faixa
    await cta(page).focus();
    for (let i = 0; i < 3; i++) {
      await page.keyboard.press('Tab');
      const naFaixa = await page.evaluate(() => !!document.activeElement?.closest('.cabecalho__faixa'));
      expect(naFaixa, `Tab nº ${i + 1} caiu na faixa escondida`).toBe(false);
    }

    // não clicável: nada da faixa é o alvo do toque onde ela estaria
    const clicavel = await page.evaluate(() => {
      const f = document.querySelector('[data-header] .cabecalho__faixa') as HTMLElement;
      const r = f.getBoundingClientRect();
      const x = Math.min(Math.max(r.left + r.width / 2, 0), window.innerWidth - 1);
      const y = r.top + r.height / 2;
      if (y < 0 || y >= window.innerHeight) return false;
      const alvo = document.elementFromPoint(x, y);
      return !!alvo && !!alvo.closest('.cabecalho__faixa');
    });
    expect(clicavel, 'faixa escondida ainda recebe clique/toque').toBe(false);

    const simboloRolado = (await page.locator(SIMBOLO).boundingBox())!.width;
    expect(simboloRolado, `símbolo rolado ${simboloRolado}px (topo ${simboloTopo}px)`).toBeLessThan(44);
    expect(simboloRolado).toBeLessThan(simboloTopo);
    const alturaRolado = await alturaVisivelDoHeader(page);
    expect(alturaRolado, `altura visível rolado ${alturaRolado}px (topo ${alturaTopo}px)`).toBeLessThan(alturaTopo);
    const barra = (await page.locator(BARRA).boundingBox())!;
    expect(barra.height, 'barra compacta (~3.5rem = 56px)').toBeLessThanOrEqual(60);

    // o botão e a marca seguem visíveis e tocáveis
    await expect(cta(page)).toBeVisible();
    const botao = (await cta(page).boundingBox())!;
    expect(botao.height, 'alvo de toque do botão compacto').toBeGreaterThanOrEqual(40);
    await semRolagemHorizontal(page);
  });

  test('voltando ao topo a faixa reaparece e o símbolo volta a 44px', async ({ page }) => {
    await abrirPagina(page);
    await irParaScroll(page, 1200);
    await esperarVidro(page, true);
    await esperarEstavel(page);
    await irParaScroll(page, 0);
    await esperarVidro(page, false);
    await esperarEstavel(page);
    expect(await faixaAVista(page), 'faixa de volta no topo').toBe(true);
    await expect(faixa(page)).toBeVisible();
    expect(Math.round((await page.locator(SIMBOLO).boundingBox())!.width)).toBe(44);
    await faixa(page).click();
    await expect(page).toHaveURL(/#frete$/);
  });

  test('sem pulo de conteúdo: a posição do conteúdo na página não muda com a troca', async ({ page }) => {
    await abrirPagina(page);
    await esperarEstavel(page);
    // espera o layout da página assentar (fontes/imagens), para não confundir isso com pulo do header
    await page.evaluate(
      () =>
        new Promise<void>((resolve) => {
          const alvo = document.querySelector('#frete')!;
          const y = () => alvo.getBoundingClientRect().top + window.scrollY;
          let ultima = y();
          let iguais = 0;
          const passo = () => {
            const atual = y();
            iguais = Math.abs(atual - ultima) < 0.01 ? iguais + 1 : 0;
            ultima = atual;
            if (iguais >= 60) resolve();
            else requestAnimationFrame(passo);
          };
          void document.fonts.ready.then(() => requestAnimationFrame(passo));
        }),
    );
    const pageY = () =>
      page.evaluate(() => {
        const el = document.querySelector('#frete')!;
        return el.getBoundingClientRect().top + window.scrollY;
      });
    const antes = await pageY();

    // atravessa o limite do vidro (40px) e amostra a posição do conteúdo a cada quadro durante ~800ms
    const desvio = await page.evaluate(
      async (base) => {
        const alvo = document.querySelector('#frete')!;
        window.scrollTo({ top: 80, behavior: 'instant' as ScrollBehavior });
        let maior = 0;
        const t0 = performance.now();
        await new Promise<void>((resolve) => {
          const passo = () => {
            const y = alvo.getBoundingClientRect().top + window.scrollY;
            maior = Math.max(maior, Math.abs(y - base));
            if (performance.now() - t0 > 800) resolve();
            else requestAnimationFrame(passo);
          };
          requestAnimationFrame(passo);
        });
        return maior;
      },
      antes,
    );
    await esperarVidro(page, true);
    expect(desvio, `conteúdo deslocou ${desvio.toFixed(1)}px durante a troca`).toBeLessThanOrEqual(2);
    expect(Math.abs((await pageY()) - antes), 'posição final diferente da inicial').toBeLessThanOrEqual(2);

    // e de volta ao topo também não pula
    await irParaScroll(page, 0);
    await esperarVidro(page, false);
    await esperarEstavel(page);
    expect(Math.abs((await pageY()) - antes), 'posição ao voltar ao topo').toBeLessThanOrEqual(2);
  });

  test('a troca é animada (transição curta, <= 500ms) quando o movimento é permitido', async ({ page }) => {
    await abrirPagina(page);
    const duracoes = await page.evaluate(() => {
      const seletores = ['[data-header]', '.cabecalho__barra', '.cabecalho__simbolo', '.cabecalho__faixa'];
      const seg = (v: string) => Math.max(...v.split(',').map((x) => (x.trim().endsWith('ms') ? parseFloat(x) / 1000 : parseFloat(x)) || 0));
      // medido já no estado rolado, que é onde a animação roda
      document.querySelector('[data-header]')!.classList.add('is-glass');
      return seletores.map((s) => seg(getComputedStyle(document.querySelector(s)!).transitionDuration));
    });
    const maior = Math.max(...duracoes);
    expect(maior, 'nenhuma transição no header/faixa/símbolo').toBeGreaterThan(0);
    for (const d of duracoes) expect(d, `transição de ${d}s passa de 0,5s`).toBeLessThanOrEqual(0.5);
    // a faixa em particular anima a saída
    expect(duracoes[3], 'a faixa deve animar a saída').toBeGreaterThan(0);
  });
});

test.describe('T093 — header do celular: prefers-reduced-motion', () => {
  test.use({ reducedMotion: 'reduce' });

  test('rolado: a troca vale, sem nenhuma transição', async ({ page }) => {
    test.skip(!ehCelular(), 'só abaixo de 900px');
    await abrirPagina(page);
    await irParaScroll(page, 1200);
    await esperarVidro(page, true);
    expect(await faixaAVista(page), 'faixa some na hora com movimento reduzido').toBe(false);
    expect((await page.locator(SIMBOLO).boundingBox())!.width).toBeLessThan(44);
    const todas = await page.evaluate(() =>
      ['[data-header]', '.cabecalho__barra', '.cabecalho__marca', '.cabecalho__simbolo', '.cabecalho__nome', '.cabecalho__acao', '.cabecalho__faixa'].map(
        (s) => getComputedStyle(document.querySelector(s)!).transitionDuration,
      ),
    );
    for (const d of todas) expect(d.split(',').every((x) => parseFloat(x) === 0), `transição "${d}" com movimento reduzido`).toBe(true);
  });
});

test.describe('T093 — header no desktop não muda ao rolar', () => {
  test('faixa continua oculta, nav visível e símbolo 44px, no topo e rolado', async ({ page }) => {
    test.skip(ehCelular(), 'comportamento do desktop (>= 900px)');
    await abrirPagina(page);
    const topo = (await page.locator(SIMBOLO).boundingBox())!;
    const barraTopo = (await page.locator(BARRA).boundingBox())!;
    await irParaScroll(page, 1200);
    await esperarVidro(page, true);
    await esperarEstavel(page);
    await expect(faixa(page)).toBeHidden();
    await expect(nav(page)).toBeVisible();
    const rolado = (await page.locator(SIMBOLO).boundingBox())!;
    const barraRolado = (await page.locator(BARRA).boundingBox())!;
    expect(Math.round(rolado.width)).toBe(Math.round(topo.width));
    expect(Math.round(barraRolado.height)).toBe(Math.round(barraTopo.height));
  });
});
