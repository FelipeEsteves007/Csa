import { existsSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// T043 — Palco e declaração de fundo no HTML publicado (SPEC CA12; design §2.2).
//   - exatamente um palco [data-anim="fundo"], aria-hidden, fora de <main>, sem texto, só com as camadas claras;
//   - cada <section> de <main> declara data-fundo no próprio <section>.
// T081 (DA-22, paleta nova): camadas do palco linho (base) e papel; seções escuras = cacau (fundo próprio, cortina);
// o Hero segue pessego até a T082 (fundo próprio, fora da mistura).
// T083: #frete = laranja (fundo próprio, fora da mistura, como as escuras).
// T089 (DA-13): #lojas passou a cacau; T090 (DA-13): #lojas volta a fundo CLARO (linho, pelo palco) para não colar
// com o footer escuro; só #destaques segue cacau.

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const DIST_INDEX = join(RAIZ, 'dist', 'index.html');
const html = existsSync(DIST_INDEX) ? readFileSync(DIST_INDEX, 'utf8') : '';
const limpo = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');

const abreMain = limpo.search(/<main\b/i);
const fechaMain = limpo.search(/<\/main>/i);
const main = abreMain >= 0 && fechaMain > abreMain ? limpo.slice(abreMain, fechaMain) : '';

const ESPERADO: Record<string, string> = {
  inicio: 'pessego',
  sobre: 'papel',
  frete: 'laranja',
  destaques: 'cacau',
  parceiros: 'linho',
  depoimentos: 'papel',
  lojas: 'linho',
};
const CORES_VALIDAS = ['linho', 'papel', 'cacau', 'pessego', 'laranja'];

/** Tag de abertura + conteúdo interno de um elemento, por contagem de profundidade da mesma tag. */
function elemento(fonte: string, inicio: number): { abertura: string; interno: string; fim: number } {
  const abertura = fonte.slice(inicio).match(/^<([a-z][a-z0-9-]*)\b[^>]*>/i)!;
  const tag = abertura[1].toLowerCase();
  const re = new RegExp(`<(/?)${tag}\\b[^>]*>`, 'gi');
  re.lastIndex = inicio + abertura[0].length;
  let prof = 1;
  let m: RegExpExecArray | null;
  while ((m = re.exec(fonte))) {
    prof += m[1] ? -1 : /\/>$/.test(m[0]) ? 0 : 1;
    if (prof === 0) return { abertura: abertura[0], interno: fonte.slice(inicio + abertura[0].length, m.index), fim: m.index + m[0].length };
  }
  return { abertura: abertura[0], interno: fonte.slice(inicio + abertura[0].length), fim: fonte.length };
}

const palcos = [...limpo.matchAll(/<[a-z][^>]*\sdata-anim\s*=\s*"fundo"[^>]*>/gi)];
const sections = [...main.matchAll(/<section\b[^>]*>/gi)].map((m) => m[0]);
const attr = (tag: string, nome: string): string | undefined => tag.match(new RegExp(`\\s${nome}\\s*=\\s*"([^"]*)"`, 'i'))?.[1];

describe('T043 — palco de fundo', () => {
  it('o build existe e <main> foi encontrado', () => {
    expect(existsSync(DIST_INDEX), 'dist/index.html ausente (rode o build)').toBe(true);
    expect(main, '<main> ausente').not.toBe('');
  });

  it('há exatamente um [data-anim="fundo"]', () => {
    expect(palcos).toHaveLength(1);
  });

  it('o palco tem aria-hidden="true"', () => {
    expect(palcos.length).toBeGreaterThan(0);
    expect(attr(palcos[0][0], 'aria-hidden')).toBe('true');
  });

  it('o palco fica fora do <main>', () => {
    expect(palcos.length).toBeGreaterThan(0);
    const pos = palcos[0].index!;
    expect(pos < abreMain || pos > fechaMain, 'palco dentro de <main>').toBe(true);
  });

  it('o palco não tem texto', () => {
    expect(palcos.length).toBeGreaterThan(0);
    const { interno } = elemento(limpo, palcos[0].index!);
    expect(interno.replace(/<[^>]*>/g, '').trim()).toBe('');
  });

  it('T081: o palco tem as camadas linho, papel (nessa ordem) e nenhuma escura (seções cacau têm fundo próprio)', () => {
    expect(palcos.length).toBeGreaterThan(0);
    const { interno } = elemento(limpo, palcos[0].index!);
    const camadas = [...interno.matchAll(/<[a-z][^>]*\sdata-fundo-camada\s*=\s*"([^"]*)"[^>]*>/gi)].map((m) => m[1]);
    expect(camadas).toEqual(['linho', 'papel']);
  });

  it('o palco tem só as camadas como filhos (nenhum outro elemento)', () => {
    expect(palcos.length).toBeGreaterThan(0);
    const { interno } = elemento(limpo, palcos[0].index!);
    let resto = interno;
    let filhos = 0;
    while (true) {
      const i = resto.search(/<[a-z]/i);
      if (i < 0) break;
      const e = elemento(resto, i);
      expect(e.abertura, 'filho sem data-fundo-camada').toMatch(/\sdata-fundo-camada\s*=/);
      filhos++;
      resto = resto.slice(e.fim);
    }
    expect(filhos).toBe(2);
  });
});

describe('T043 — data-fundo nas seções', () => {
  it('<main> tem seções', () => {
    expect(sections.length).toBeGreaterThanOrEqual(6);
  });

  it('toda <section> de <main> tem data-fundo com cor válida', () => {
    for (const s of sections) expect(CORES_VALIDAS, s).toContain(attr(s, 'data-fundo'));
  });

  it('as cores seguem o mapa: inicio = pessego; sobre, depoimentos = papel; parceiros, lojas = linho; destaques = cacau; frete = laranja', () => {
    const ids = sections.map((s) => attr(s, 'id'));
    for (const obrigatoria of ['inicio', 'sobre', 'destaques', 'parceiros', 'lojas']) {
      expect(ids, `section#${obrigatoria} ausente`).toContain(obrigatoria);
    }
    for (const s of sections) {
      const id = attr(s, 'id') ?? '';
      expect(ESPERADO, `section sem id conhecido: ${s}`).toHaveProperty(id);
      expect(attr(s, 'data-fundo'), `#${id}`).toBe(ESPERADO[id]);
    }
  });

  it('data-fundo fica só em <section> (nenhum outro elemento o usa) e data-anim existentes continuam', () => {
    const usos = [...limpo.matchAll(/<([a-z][a-z0-9-]*)\b[^>]*\sdata-fundo\s*=/gi)].map((m) => m[1].toLowerCase());
    expect(usos.length).toBeGreaterThan(0);
    expect(new Set(usos)).toEqual(new Set(['section']));
    expect(limpo).toMatch(/data-anim\s*=\s*"horizontal"/);
    expect(limpo).toMatch(/data-anim\s*=\s*"reveal-lines"/);
  });

  it('nenhuma <section> usa data-anim="fundo" (o palco é um elemento à parte)', () => {
    for (const s of sections) expect(s).not.toMatch(/data-anim\s*=\s*"fundo"/);
  });
});
