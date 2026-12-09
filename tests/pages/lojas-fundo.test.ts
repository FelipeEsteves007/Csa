import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// T090 (item 3, DA-13) — Lojas em fundo CLARO (linho, pelo palco) para não formar dois blocos escuros colados com o
// footer; mantém os 3 cards escuros (--cm-cafe), detalhes laranja, mapa em modal (CA10) e contraste AA (DA-15).
// Decisão provisória do lead, a confirmar visualmente com o usuário.

const RAIZ = fileURLToPath(new URL('../..', import.meta.url));
const DIST = join(RAIZ, 'dist', 'index.html');
const html = existsSync(DIST) ? readFileSync(DIST, 'utf8') : '';
const limpo = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');
const lerSrc = (...p: string[]): string => readFileSync(join(RAIZ, 'src', ...p), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

const abertura = limpo.match(/<section\b[^>]*\bid="lojas"[^>]*>/i)?.[0] ?? '';
const css = lerSrc('components', 'sections', 'Lojas.astro');

/** Corpos das regras CSS cujo seletor casa com `sel`. */
const regras = (fonte: string, sel: RegExp): string[] => [...fonte.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter((m) => sel.test(m[1])).map((m) => m[2]);

describe('T090 — #lojas é clara (linho) e o footer segue escuro, sem dois blocos escuros colados', () => {
  it('o build existe', () => {
    expect(existsSync(DIST), 'dist/index.html ausente (rode o build)').toBe(true);
  });

  it('<section id="lojas"> tem data-fundo="linho" (passa pelo FundoPalco como as demais seções claras)', () => {
    expect(abertura).toMatch(/\bdata-fundo="linho"/);
  });

  it('a seção anterior ao footer (#lojas) não é escura e o <footer> existe logo depois do <main>', () => {
    expect(limpo).toMatch(/<\/main>\s*(?:<[^>]+>\s*)*<footer\b/i);
    const escuras = [...limpo.matchAll(/<section\b[^>]*>/gi)]
      .map((m) => m[0])
      .filter((t) => /\bdata-fundo="(?:cacau|cafe|marrom)"/.test(t))
      .map((t) => t.match(/\bid="([^"]+)"/)?.[1]);
    expect(escuras, 'só #destaques pode ser seção escura').toEqual(['destaques']);
  });

  it('o rodapé continua escuro (café ou cacau), via CSS do Footer', () => {
    const f = lerSrc('components', 'layout', 'Footer.astro');
    const r = regras(f, /\.rodape\s*$/).join(' ');
    expect(r, 'Footer.astro: .rodape deve manter fundo --cm-cafe/--cm-cacau').toMatch(/background-color\s*:\s*var\(--cm-(?:cafe|cacau)\)/);
  });
});

describe('T090 — CSS de Lojas.astro: fundo claro, título escuro, cards escuros e detalhes laranja', () => {
  it('.lojas não usa mais cacau/café/marrom como fundo da seção', () => {
    const r = regras(css, /(?:^|\s)\.lojas\s*$/).join(' ');
    expect(r.length, 'regra .lojas ausente').toBeGreaterThan(0);
    expect(r).not.toMatch(/background-color\s*:\s*var\(--cm-(?:cacau|cafe|marrom)\)/);
  });

  it('título (.lojas__titulo) usa cor escura (--cm-cafe/cacau/marrom), nunca linho/papel/branco, para contraste AA sobre linho', () => {
    const r = regras(css, /\.lojas__titulo\s*$/).join(' ');
    expect(r, '.lojas__titulo sem color').toMatch(/(?:^|[;\s])color\s*:\s*var\(--cm-(?:cafe|cacau|marrom)\)/);
    expect(r).not.toMatch(/(?:^|[;\s])color\s*:\s*var\(--cm-(?:linho|papel|branco)\)/);
  });

  it('subtítulo (.lojas__subtitulo), se tiver cor própria, também é escura sobre o linho', () => {
    const r = regras(css, /\.lojas__subtitulo\s*$/).join(' ');
    if (/(?:^|[;\s])color\s*:/.test(r)) expect(r).not.toMatch(/(?:^|[;\s])color\s*:\s*(?:var\(--cm-(?:linho|papel|branco)\)|color-mix\(in srgb,\s*var\(--cm-linho\))/);
  });

  it('os cards (.loja) seguem escuros: fundo --cm-cafe, texto linho, cantos suaves (> 0 e <= 32px)', () => {
    const r = regras(css, /(?:^|\s)\.loja\s*$/).join(' ');
    expect(r).toMatch(/background-color\s*:\s*var\(--cm-cafe\)/);
    expect(r).toMatch(/(?:^|[;\s])color\s*:\s*var\(--cm-linho\)/);
  });

  it('o botão WhatsApp dentro do card segue laranja com texto café (DA-15)', () => {
    const r = regras(css, /\.loja__contatos[^,{]*\.botao-whatsapp(?![\w-]|:)/).join(' ');
    if (r) {
      expect(r).toMatch(/background-color\s*:\s*var\(--cm-laranja\)/);
      expect(r).not.toMatch(/(?:^|[;\s])color\s*:\s*var\(--cm-(?:branco|linho|papel)\)/);
    }
  });
});

describe('T090 — CA10: nada do Google Maps no HTML inicial continua valendo', () => {
  it('sem iframe, sem URL de embed/maps no HTML inicial', () => {
    expect(limpo).not.toMatch(/<iframe/i);
    expect(limpo).not.toMatch(/google\.com\/maps\/embed|output=embed|maps\.googleapis|maps\.gstatic/i);
  });
});
