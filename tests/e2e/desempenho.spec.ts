import { expect, test, type Page } from '@playwright/test';

// T084 — Desempenho e celular de verdade (tasks.md T084; DA-9). Roda sobre dist/ (astro preview).
// O Lighthouse em si é medição manual; aqui ficam as causas medidas, como testes estáveis:
//   1. LCP: o <h1 id="hero-titulo"> nunca fica com opacidade < 1 (só pode mover por transform) e aparece sem esperar o JS;
//   2. CLS: soma dos layout-shift do carregamento até 4 s depois do load < 0,1 (projeto celular);
//   3. abertura/quarto sem corte em 360 px e 1440 px, valendo nos modos "3d" e "estatico";
//   4. o JS carregado antes do evento load não contém o Three (só por import() depois).

const H1 = '#hero-titulo';
const SECAO = '[data-quarto-cena]';

test.describe('T084 — título da abertura visível cedo (LCP)', () => {
  test('com o JavaScript atrasado, o <h1> já está visível e dentro da tela', async ({ page }) => {
    // Simula celular lento: nenhum .js chega nos primeiros 4 s. O título tem que aparecer só com HTML + CSS.
    await page.route(/\.js(\?|$)/, async (route) => {
      await new Promise((r) => setTimeout(r, 4000));
      await route.continue().catch(() => {});
    });
    await page.goto('/', { waitUntil: 'commit' });
    await page.waitForSelector(H1, { state: 'attached' });
    await page.waitForTimeout(600);
    const estado = await page.evaluate((sel) => {
      const el = document.querySelector<HTMLElement>(sel)!;
      const r = el.getBoundingClientRect();
      const cs = getComputedStyle(el);
      return {
        opacidade: Number(cs.opacity),
        visibility: cs.visibility,
        display: cs.display,
        dentro: r.width > 0 && r.height > 0 && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth,
        texto: (el.textContent ?? '').trim().length,
      };
    }, H1);
    expect(estado.texto, 'h1 sem texto').toBeGreaterThan(0);
    expect(estado.display).not.toBe('none');
    expect(estado.visibility, 'h1 escondido antes do JS rodar').toBe('visible');
    expect(estado.opacidade, 'h1 transparente antes do JS rodar (LCP só conta quando ele aparece)').toBeGreaterThanOrEqual(0.99);
    expect(estado.dentro, 'h1 fora da tela').toBe(true);
  });

  test('em nenhum quadro do carregamento o <h1> (ou seus filhos) fica transparente', async ({ page }) => {
    await page.addInitScript((sel) => {
      const w = window as unknown as { __opMin: number; __amostras: number };
      w.__opMin = 1;
      w.__amostras = 0;
      const t0 = performance.now();
      const tick = () => {
        const el = document.querySelector<HTMLElement>(sel);
        if (el) {
          const r = el.getBoundingClientRect();
          if (r.width > 0 && r.height > 0) {
            w.__amostras++;
            // opacidade efetiva = produto da opacidade do h1 e dos ancestrais; filhos (linhas/palavras) também contam
            let efetiva = 1;
            for (let n: HTMLElement | null = el; n; n = n.parentElement) efetiva *= Number(getComputedStyle(n).opacity);
            for (const f of el.querySelectorAll<HTMLElement>('*')) {
              if (f.textContent && f.textContent.trim()) w.__opMin = Math.min(w.__opMin, efetiva * Number(getComputedStyle(f).opacity));
            }
            w.__opMin = Math.min(w.__opMin, efetiva);
          }
        }
        if (performance.now() - t0 < 4000) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }, H1);
    await page.goto('/', { waitUntil: 'load' });
    await page.waitForTimeout(4200);
    const { min, n } = await page.evaluate(() => {
      const w = window as unknown as { __opMin: number; __amostras: number };
      return { min: w.__opMin, n: w.__amostras };
    });
    expect(n, 'o h1 nunca foi amostrado').toBeGreaterThan(0);
    expect(min, 'o h1 ficou (parcialmente) transparente em algum quadro; use só transform na entrada').toBeGreaterThanOrEqual(0.99);
  });
});

test.describe('T084 — estabilidade de layout (CLS)', () => {
  test('celular: soma dos layout-shift até 4 s depois do load é menor que 0,1', async ({ page }, info) => {
    test.skip(info.project.name !== 'celular', 'só no projeto celular (Pixel 7)');
    // Celular de verdade é lento: CPU 4x mais lenta (Chromium/CDP) para os atrasos de JS aparecerem como no Lighthouse.
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
    await page.addInitScript(() => {
      const w = window as unknown as { __cls: number };
      w.__cls = 0;
      new PerformanceObserver((lista) => {
        for (const e of lista.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) {
          if (!e.hadRecentInput) w.__cls += e.value;
        }
      }).observe({ type: 'layout-shift', buffered: true });
    });
    await page.goto('/', { waitUntil: 'load' });
    await page.waitForTimeout(4000);
    const cls = await page.evaluate(() => (window as unknown as { __cls: number }).__cls);
    expect(cls, `CLS = ${cls.toFixed(3)}`).toBeLessThan(0.1);
  });
});

test.describe('T084 — abertura/quarto: nada cortado em 360 px e 1440 px', () => {
  for (const reduzido of [true, false]) {
    for (const largura of [360, 1440]) {
      test(`${reduzido ? 'reduzir movimento' : 'animação normal'} em ${largura}px: textos e maquete cabem na largura`, async ({ browser, baseURL }) => {
        const altura = largura === 360 ? 740 : 900;
        const ctx = await browser.newContext({
          viewport: { width: largura, height: altura },
          reducedMotion: reduzido ? 'reduce' : 'no-preference',
          baseURL,
        });
        const page = await ctx.newPage();
        await page.goto('/', { waitUntil: 'load' });
        await expect(page.locator(SECAO)).toHaveAttribute('data-quarto-modo', /^(3d|estatico)$/, { timeout: 15_000 });
        const modo = await page.locator(SECAO).getAttribute('data-quarto-modo');
        if (modo === '3d') await page.waitForSelector(`${SECAO} canvas`, { timeout: 15_000 });

        const altSecao = await page.evaluate((s) => document.querySelector<HTMLElement>(s)!.offsetHeight, SECAO);
        const topSecao = await page.evaluate((s) => document.querySelector<HTMLElement>(s)!.getBoundingClientRect().top + scrollY, SECAO);
        const passos = modo === '3d' ? [0, 0.15, 0.3, 0.45, 0.6, 0.75, 0.9] : [0, 0.25, 0.5, 0.75];

        for (const f of passos) {
          const y = Math.max(0, topSecao + f * Math.max(altSecao - altura, 0));
          await page.evaluate((v) => window.scrollTo({ top: v, behavior: 'instant' as ScrollBehavior }), y);
          await page.waitForTimeout(400);
          const achados = await page.evaluate(
            ({ s, w }) => {
              const sobras: string[] = [];
              const raiz = document.querySelector<HTMLElement>(s)!;
              const alvos = raiz.querySelectorAll<HTMLElement>('h1, [data-quarto-etapa] *, canvas, img[data-quarto-estatico]');
              for (const el of alvos) {
                const cs = getComputedStyle(el);
                const r = el.getBoundingClientRect();
                if (r.width === 0 || r.height === 0) continue;
                const eh = el.matches('canvas, img');
                if (!eh) {
                  // texto: só confere o que está visível agora (opacidade efetiva > 5 %)
                  let ef = 1;
                  for (let n: HTMLElement | null = el; n; n = n.parentElement) ef *= Number(getComputedStyle(n).opacity);
                  if (ef < 0.05 || cs.visibility === 'hidden') continue;
                  if (r.bottom < 0 || r.top > innerHeight) continue;
                  if (!el.textContent?.trim() || el.children.length > 0) continue;
                }
                if (r.left < -1 || r.right > w + 1) {
                  sobras.push(`${el.tagName.toLowerCase()}.${el.className} [${Math.round(r.left)}..${Math.round(r.right)}] "${(el.textContent ?? '').trim().slice(0, 30)}"`);
                }
              }
              return sobras;
            },
            { s: SECAO, w: largura },
          );
          expect(achados, `modo ${modo}, rolagem ${f}: elementos cortados na horizontal`).toEqual([]);
          const semRolagem = await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth);
          expect(semRolagem, `modo ${modo}, rolagem ${f}: rolagem horizontal na página`).toBe(true);
        }
        await ctx.close();
      });
    }
  }
});

test.describe('T084 — JS inicial não carrega o Three', () => {
  test('nenhum .js recebido antes do evento load contém o WebGLRenderer', async ({ page }) => {
    const antes: string[] = [];
    let carregou = false;
    page.on('response', (r) => {
      if (!carregou && /\.js(\?|$)/.test(r.url())) antes.push(r.url());
    });
    page.on('load', () => {
      carregou = true;
    });
    await page.goto('/', { waitUntil: 'load' });
    carregou = true;
    expect(antes.length, 'nenhum .js visto antes do load (teste inválido)').toBeGreaterThan(0);
    const comThree: string[] = [];
    for (const url of antes) {
      const corpo = await (await page.request.get(url)).text();
      if (/WebGLRenderer/.test(corpo)) comThree.push(url);
    }
    expect(comThree, 'o Three foi baixado antes do load').toEqual([]);
  });
});

export type { Page };
