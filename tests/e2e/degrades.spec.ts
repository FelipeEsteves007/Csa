import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
import { contraste } from '../styles/contraste-helpers';

// T044 — Degradês (DA-20; SPEC CA13, CA21; DA-15). Projetos desktop e celular.
//   1. com o palco de fundo ativo (<html data-fundo-ativo>), a regra que zera background-image das seções
//      NÃO pode vencer no Hero: o .hero continua com radial-gradient;
//   2. contraste do destaque laranja-queimado do Hero no PIOR ponto (perto do toque laranja-claro do canto
//      superior direito), em vários tamanhos de tela.
//
// ATENÇÃO: o teste 2 depende do layout do Hero (ordem logo/título, largura do logo) e do token
// --cm-degrade-hero (círculo em 100% 0%, laranja-claro 0 -> pêssego 10rem). Mudar o layout do Hero ou o token
// EXIGE refazer a conta (ver comentário em src/styles/tokens.css) e atualizar este teste, não afrouxá-lo.

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const tokens = readFileSync(join(RAIZ, 'src', 'styles', 'tokens.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

function hex(nome: string): string {
  const m = tokens.match(new RegExp(`--cm-${nome}\\s*:\\s*(#[0-9a-fA-F]{6})\\s*;`));
  if (!m) throw new Error(`--cm-${nome} não encontrado em tokens.css`);
  return m[1];
}

function mistura(a: string, b: string, t: number): string {
  const canal = (h: string, i: number) => parseInt(h.slice(1 + i * 2, 3 + i * 2), 16);
  return (
    '#' +
    [0, 1, 2]
      .map((i) => Math.round(canal(a, i) + (canal(b, i) - canal(a, i)) * t).toString(16).padStart(2, '0'))
      .join('')
  );
}

// Raio (em rem) em que o degradê chega ao pêssego: lido do token para não ficar dessincronizado.
function raioPessegoRem(): number {
  const m = tokens.match(/--cm-degrade-hero\s*:\s*radial-gradient\([^;]*?var\(--cm-pessego\)\s+([\d.]+)rem/);
  if (!m) throw new Error('--cm-degrade-hero: parada pêssego em rem não encontrada (token mudou? refaça a conta)');
  return Number(m[1]);
}

async function abrir(page: Page): Promise<void> {
  await page.goto('/', { waitUntil: 'load' });
  await expect(page.locator('html')).toHaveAttribute('data-motion', /completo|movel/);
}

test.describe('T044 — Hero mantém o degradê com o motion ativo', () => {
  test('html[data-fundo-ativo]: .hero tem radial-gradient; seções comuns ficam sem background-image', async ({ page }) => {
    await abrir(page);
    await expect(page.locator('html')).toHaveAttribute('data-fundo-ativo', /.*/);
    const r = await page.evaluate(() => {
      const imagem = (sel: string) => getComputedStyle(document.querySelector(sel)!).backgroundImage;
      return { hero: imagem('.hero'), sobre: imagem('#sobre'), destaques: imagem('#destaques'), lojas: imagem('#lojas') };
    });
    expect(r.hero, 'o Hero perdeu o degradê com o palco ativo').toContain('radial-gradient');
    for (const id of ['sobre', 'destaques', 'lojas'] as const) {
      expect(r[id], `#${id} deve ficar sem background-image (o palco desenha o fundo)`).toBe('none');
    }
  });
});

const TELAS = [
  { w: 390, h: 600 },
  { w: 390, h: 844 },
  { w: 844, h: 390 },
  { w: 1280, h: 720 },
  { w: 1920, h: 1080 },
];

test.describe('T044 — contraste do destaque laranja-queimado do Hero no pior ponto', () => {
  for (const { w, h } of TELAS) {
    test(`${w}x${h}: destaque longe do toque laranja-claro e >= 3:1 na cor do degradê naquela distância`, async ({ page }) => {
      await page.setViewportSize({ width: w, height: h });
      await abrir(page);

      // Distância mínima (px) de qualquer ponto do texto do destaque ao canto superior direito do .hero.
      // Espera o layout/animação assentar (duas medições seguidas iguais).
      const medir = () =>
        page.evaluate(() => {
          const hero = document.querySelector('.hero')!.getBoundingClientRect();
          const em = document.querySelector('.hero__destaque')!;
          const range = document.createRange();
          range.selectNodeContents(em);
          const caixas = [...Array.from(range.getClientRects()), ...Array.from(em.getClientRects())];
          const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
          let min = Infinity;
          for (const c of caixas) {
            if (c.width === 0 && c.height === 0) continue;
            // O ponto mais próximo do canto dentro da caixa é o pior caso (não só os 4 cantos da caixa).
            const x = Math.min(Math.max(hero.right, c.left), c.right);
            const y = Math.min(Math.max(hero.top, c.top), c.bottom);
            min = Math.min(min, Math.hypot(hero.right - x, y - hero.top));
          }
          return { min, rem, caixas: caixas.length };
        });

      let ultima = await medir();
      await expect
        .poll(
          async () => {
            const atual = await medir();
            const estavel = Math.abs(atual.min - ultima.min) < 0.5;
            ultima = atual;
            return estavel;
          },
          { timeout: 8000, intervals: [200, 300, 500] },
        )
        .toBe(true);

      const { min, rem, caixas } = ultima;
      expect(caixas, 'destaque sem caixa de layout').toBeGreaterThan(0);

      const dRem = min / rem;
      const raio = raioPessegoRem();
      const t = Math.min(dRem / raio, 1);
      const corNoPiorPonto = mistura(hex('laranja-claro'), hex('pessego'), t);
      const razao = contraste(hex('laranja-queimado'), corNoPiorPonto);

      const aviso =
        'Mudar o layout do Hero ou o token --cm-degrade-hero exige refazer a conta de contraste ' +
        '(laranja-queimado é texto grande: mínimo 3:1; abaixo de ~7,5rem do canto fica < 3:1).';
      expect(min, `${w}x${h}: destaque a ${dRem.toFixed(2)}rem do canto superior direito. ${aviso}`).toBeGreaterThan(7.5 * rem);
      expect(
        razao,
        `${w}x${h}: a ${dRem.toFixed(2)}rem a cor do degradê é ${corNoPiorPonto}; contraste ${razao.toFixed(2)}:1. ${aviso}`,
      ).toBeGreaterThanOrEqual(3);
    });
  }
});
