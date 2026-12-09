import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import * as site from '../../src/data/site';

// T038 — Lojas na página (tasks.md T038; SPEC CA02, CA03, CA04, CA10, CA11; specs/design.md §1.2, §2.2 item 07, §5.1, §5.2).
// Teste sobre o HTML publicado (dist/index.html). Valores esperados vêm de src/content/lojas/*.json (só leitura);
// as verificações de "Em breve" são condicionadas ao campo estar PENDENTE no JSON.
//
// CONTRATO para o Dev:
//   - src/components/sections/Lojas.astro, sem props, montado em index.astro como ÚLTIMA seção do <main>.
//   - <section id="lojas"> com um único <h2> = site.lojasSecao.titulo.
//   - Um <article data-loja="<id>"> por JSON de src/content/lojas, em ordem crescente de `ordem`, com:
//       <h3> contendo a cidade; UMA <img> da fachada (loading="lazy", alt não vazio, width/height);
//       endereço dentro de <address>; horário em <ul><li> (uma <li> por linha real);
//       campo PENDENTE (endereço, ou horário sem nenhuma linha real) => texto site.lojasSecao.emBreve
//       (nunca "PENDENTE"); <LazyMap loja> (data-mapa-loja="<id>"); WhatsAppButton lojaId com
//       ariaLabel que cita a cidade; InstagramButton lojaId.
//   - Chaves em site.ts: lojasSecao = { titulo, emBreve, subtitulo?, eyebrow? }.

type LojaJson = {
  id: string;
  cidade: string;
  nome: string;
  endereco: string;
  horario: string[];
  whatsapp: string;
  instagram: string;
  mapa: { linkComoChegar: string };
  ordem: number;
};

const RAIZ = fileURLToPath(new URL('../..', import.meta.url));
const DIR = join(RAIZ, 'src', 'content', 'lojas');
const LOJAS: LojaJson[] = readdirSync(DIR)
  .filter((f) => f.endsWith('.json'))
  .map((f) => JSON.parse(readFileSync(join(DIR, f), 'utf8')) as LojaJson)
  .sort((a, b) => a.ordem - b.ordem);

const pendente = (v: string) => v.trim() === '' || /^PENDENTE\b/i.test(v.trim());
const WHATSAPP_REGEX = /^55\d{10,11}$/;
const INSTAGRAM_REGEX = /^[A-Za-z0-9._]{1,30}$/;

const lojasSecao = (site as unknown as { lojasSecao?: { titulo: string; emBreve: string } }).lojasSecao;
const mensagem = site.whatsappMensagem();

const html = readFileSync(join(RAIZ, 'dist', 'index.html'), 'utf8');
const semScripts = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');

function secao(): string {
  const m = semScripts.match(/<section\b[^>]*\bid="lojas"[\s\S]*?<\/section>/i);
  expect(m, '<section id="lojas"> ausente no HTML publicado').not.toBeNull();
  return m![0];
}

function card(id: string): string {
  const m = secao().match(new RegExp(`<article\\b[^>]*\\bdata-loja="${id}"[\\s\\S]*?<\\/article>`, 'i'));
  expect(m, `<article data-loja="${id}"> ausente`).not.toBeNull();
  return m![0];
}

const texto = (h: string) =>
  h
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, ' ')
    .trim();

/** Tags de abertura <tag ...> com seus atributos, em objeto. */
function tags(h: string, nome: string): Array<Record<string, string>> {
  return [...h.matchAll(new RegExp(`<${nome}\\b([^>]*)>`, 'gi'))].map((m) => {
    const attrs: Record<string, string> = {};
    for (const a of m[1].matchAll(/([a-zA-Z_:][-\w:.]*)(?:\s*=\s*"([^"]*)")?/g)) attrs[a[1]] = (a[2] ?? '').replace(/&amp;/g, '&');
    return attrs;
  });
}

describe('T038 — Lojas: seção na página', () => {
  it('<section id="lojas"> é a ÚLTIMA seção do <main> (depois de Depoimentos)', () => {
    const ids = [...semScripts.matchAll(/<section\b[^>]*\bid="([^"]+)"/gi)].map((m) => m[1]);
    expect(ids).toContain('lojas');
    expect(ids.at(-1)).toBe('lojas');
    expect(ids.indexOf('lojas')).toBeGreaterThan(ids.indexOf('parceiros'));
    const main = semScripts.match(/<main\b[\s\S]*<\/main>/i)![0];
    expect(main).toMatch(/<section\b[^>]*\bid="lojas"/i);
  });

  it('há um único <h2>, igual a lojasSecao.titulo, e a seção tem nome acessível', () => {
    expect(lojasSecao, 'export `lojasSecao` ausente em site.ts').toBeDefined();
    const h2 = [...secao().matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/gi)];
    expect(h2).toHaveLength(1);
    // titulo pode conter "\n" (quebra da referência); compara normalizado.
    expect(texto(h2[0][1])).toBe(lojasSecao!.titulo.replace(/\s+/g, ' ').trim());
  });

  it('T081: h2 = "Visite uma de nossas lojas." e o subtítulo aparece na seção', () => {
    const h2 = [...secao().matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/gi)];
    expect(h2).toHaveLength(1);
    expect(texto(h2[0][1])).toBe('Visite uma de nossas lojas.');
    expect(texto(secao())).toContain('Escolha a mais perto de você e fale direto com ela pelo WhatsApp.');
  });

  it('um card <article data-loja> por loja, na ordem de `ordem`', () => {
    const ids = [...secao().matchAll(/<article\b[^>]*\bdata-loja="([^"]+)"/gi)].map((m) => m[1]);
    expect(ids).toEqual(LOJAS.map((l) => l.id));
    expect(ids).toEqual(['cerqueira-cesar', 'itai', 'avare']);
  });

  it('o menu aponta para #lojas', () => {
    expect(semScripts).toMatch(/<a\b[^>]*href="#lojas"/i);
  });

  it('sem preço, sem <form>, sem "PENDENTE" no HTML da seção', () => {
    const s = secao();
    expect(s).not.toMatch(/R\$/);
    expect(s).not.toMatch(/<form\b/i);
    expect(s).not.toMatch(/PENDENTE/i);
  });

  it('sem cor inline na seção (cores só por tokens)', () => {
    expect(secao()).not.toMatch(/style="[^"]*(color|background)/i);
  });
});

describe.each(LOJAS)('T038 — card de $cidade', (loja) => {
  it('tem <h3> com a cidade', () => {
    const h3 = card(loja.id).match(/<h3\b[^>]*>([\s\S]*?)<\/h3>/i);
    expect(h3, 'sem <h3>').not.toBeNull();
    expect(texto(h3![1])).toContain(loja.cidade);
  });

  it('tem exatamente uma foto da fachada: lazy, com alt, width e height', () => {
    const imgs = tags(card(loja.id), 'img');
    expect(imgs).toHaveLength(1);
    expect(imgs[0].loading).toBe('lazy');
    expect(imgs[0].alt?.trim(), 'alt vazio').toBeTruthy();
    expect(Number(imgs[0].width)).toBeGreaterThan(0);
    expect(Number(imgs[0].height)).toBeGreaterThan(0);
    expect(imgs[0].src).toBeTruthy();
  });

  it('endereço: real dentro de <address>; PENDENTE vira o aviso "em breve"', () => {
    const c = card(loja.id);
    if (pendente(loja.endereco)) {
      expect(lojasSecao?.emBreve, '`lojasSecao.emBreve` ausente').toBeTruthy();
      expect(texto(c)).toContain(lojasSecao!.emBreve);
      expect(c).not.toContain('DA-5');
    } else {
      const addr = c.match(/<address\b[^>]*>([\s\S]*?)<\/address>/i);
      expect(addr, 'endereço real deve estar dentro de <address>').not.toBeNull();
      expect(texto(addr![1])).toContain(loja.endereco);
    }
  });

  it('horário: linhas reais em <li>; sem nenhuma linha real mostra o aviso "em breve"', () => {
    const c = card(loja.id);
    const reais = loja.horario.filter((l) => !pendente(l));
    const lis = [...c.matchAll(/<li\b[^>]*>([\s\S]*?)<\/li>/gi)].map((m) => texto(m[1]));
    for (const linha of reais) expect(lis, `linha de horário ausente: ${linha}`).toContain(linha);
    if (reais.length === 0) {
      expect(lojasSecao?.emBreve, '`lojasSecao.emBreve` ausente').toBeTruthy();
      // Itaí (endereço + horário pendentes) precisa de 2 avisos; Avaré (só horário), 1.
      const esperados = (pendente(loja.endereco) ? 1 : 0) + 1;
      const achados = texto(c).split(lojasSecao!.emBreve).length - 1;
      expect(achados).toBeGreaterThanOrEqual(esperados);
    }
  });

  it('nenhum "PENDENTE" nem "DA-5" visível no card', () => {
    expect(texto(card(loja.id))).not.toMatch(/PENDENTE|DA-\d+/i);
  });

  it('CA03: WhatsApp — link wa.me da loja com a mensagem (nova aba) ou botão que abre o seletor', () => {
    const c = card(loja.id);
    const waLinks = tags(c, 'a').filter((a) => (a.href ?? '').includes('wa.me'));
    if (WHATSAPP_REGEX.test(loja.whatsapp)) {
      expect(waLinks).toHaveLength(1);
      expect(waLinks[0].href).toBe(`https://wa.me/${loja.whatsapp}?text=${encodeURIComponent(mensagem)}`);
      expect(waLinks[0].href.startsWith(`https://wa.me/${loja.whatsapp}?text=`)).toBe(true);
      expect(waLinks[0].target).toBe('_blank');
      expect(waLinks[0].rel.split(/\s+/)).toContain('noopener');
      expect(waLinks[0]['aria-label'], 'nome acessível do WhatsApp deve citar a loja').toContain(loja.cidade);
    } else {
      expect(waLinks, 'loja sem WhatsApp válido não pode ter link wa.me').toHaveLength(0);
      const botoes = tags(c, 'button').filter((b) => 'data-abre-seletor' in b);
      expect(botoes).toHaveLength(1);
      expect(botoes[0]['aria-label'], 'nome acessível do WhatsApp deve citar a loja').toContain(loja.cidade);
    }
  });

  it('CA04: Instagram da loja — perfil certo, nova aba, noopener', () => {
    const igs = tags(card(loja.id), 'a').filter((a) => (a.href ?? '').includes('instagram.com'));
    if (INSTAGRAM_REGEX.test(loja.instagram)) {
      expect(igs).toHaveLength(1);
      expect(igs[0].href).toBe(`https://www.instagram.com/${loja.instagram}/`);
      expect(igs[0].target).toBe('_blank');
      expect(igs[0].rel.split(/\s+/)).toContain('noopener');
    } else {
      expect(igs).toHaveLength(0);
    }
  });

  it('CA10/CA11: mapa sob demanda — botão "Ver mapa" só com endereço real, "Como chegar" só com link real; sem iframe', () => {
    const c = card(loja.id);
    const temEndereco = !pendente(loja.endereco);
    const temLink = !pendente(loja.mapa.linkComoChegar);
    expect(c).not.toMatch(/<iframe/i);
    expect(c).not.toMatch(/output=embed|\/maps\/embed|maps\.googleapis|maps\.gstatic/i);

    const botoes = tags(c, 'button').filter((b) => 'data-ver-mapa' in b);
    expect(botoes).toHaveLength(temEndereco ? 1 : 0);
    const comoChegar = tags(c, 'a').filter((a) => 'data-como-chegar' in a);
    if (temLink) {
      expect(comoChegar).toHaveLength(1);
      expect(comoChegar[0].href).toBe(loja.mapa.linkComoChegar);
      expect(comoChegar[0].target).toBe('_blank');
      expect(comoChegar[0].rel.split(/\s+/)).toContain('noopener');
    } else {
      expect(comoChegar).toHaveLength(0);
    }
    const blocos = tags(c, 'div').filter((d) => 'data-mapa' in d);
    if (temEndereco || temLink) expect(blocos[0]?.['data-mapa-loja']).toBe(loja.id);
    else expect(blocos, 'sem endereço nem link, não deve haver bloco de mapa').toHaveLength(0);
  });
});

describe('T038 — Lojas: nada do Google Maps no HTML inicial (CA10)', () => {
  it('a seção não tem iframe nem URL de embed', () => {
    const s = secao();
    expect(s).not.toMatch(/<iframe/i);
    expect(s).not.toMatch(/google\.com\/maps/i);
  });
});

describe('T089/T090 — Lojas: fundo claro (linho) e mapa em modal <dialog id="mapa-loja"> (CA09, CA10, DA-13)', () => {
  it('#lojas tem data-fundo="linho" (T090: fundo claro; os cards continuam escuros)', () => {
    const abertura = secao().match(/^<section\b[^>]*>/i)?.[0] ?? '';
    expect(abertura).toMatch(/\bdata-fundo="linho"/i);
    expect(abertura).not.toMatch(/\bdata-fundo="cacau"/i);
  });

  it('existe exatamente 1 <dialog id="mapa-loja" data-mapa-modal> fechado, sem <form>, sem <iframe> nem URL do Google', () => {
    const dialogs = [...semScripts.matchAll(/<dialog\b[^>]*\bid="mapa-loja"[^>]*>[\s\S]*?<\/dialog>/gi)];
    expect(dialogs, '<dialog id="mapa-loja"> ausente ou duplicado no HTML publicado').toHaveLength(1);
    const modal = dialogs[0][0];
    const abertura = tags(modal, 'dialog')[0];
    expect('data-mapa-modal' in abertura, 'dialog#mapa-loja deve ter data-mapa-modal').toBe(true);
    expect(abertura['aria-labelledby']).toBe('mapa-loja-titulo');
    expect('open' in abertura, 'dialog#mapa-loja deve nascer fechado (sem atributo open)').toBe(false);

    // CA09 e CA10
    expect(modal).not.toMatch(/<form\b/i);
    expect(modal).not.toMatch(/<iframe\b/i);
    expect(modal).not.toMatch(/google\.com\/maps|output=embed|maps\.googleapis|maps\.gstatic/i);

    // Estrutura interna do modal
    expect(modal, '[data-mapa-modal-titulo] com id="mapa-loja-titulo" ausente').toMatch(
      /<[a-z][a-z0-9]*\b(?=[^>]*\bid="mapa-loja-titulo")(?=[^>]*\bdata-mapa-modal-titulo\b)[^>]*>/i,
    );
    expect(modal, '[data-mapa-modal-endereco] ausente').toMatch(/\bdata-mapa-modal-endereco\b/i);

    const fechar = tags(modal, 'button').filter((b) => 'data-fecha-mapa' in b);
    expect(fechar, 'botão [data-fecha-mapa] ausente').toHaveLength(1);
    expect(fechar[0].type).toBe('button');

    const quadroMatch = modal.match(/<div\b[^>]*\bdata-mapa-quadro\b[^>]*>([\s\S]*?)<\/div>/i);
    expect(quadroMatch, '[data-mapa-quadro] ausente em dialog#mapa-loja').not.toBeNull();
    expect(quadroMatch![1].trim(), '[data-mapa-quadro] deve nascer vazio no HTML inicial (CA10)').toBe('');

    const comoChegar = tags(modal, 'a').filter((a) => 'data-mapa-modal-como-chegar' in a);
    expect(comoChegar, 'link [data-mapa-modal-como-chegar] ausente').toHaveLength(1);
    expect(comoChegar[0].target).toBe('_blank');
    expect((comoChegar[0].rel ?? '').split(/\s+/)).toContain('noopener');
  });

  for (const loja of LOJAS.filter((l) => !pendente(l.endereco))) {
    it(`${loja.cidade}: [data-mapa-quadro] NÃO fica no card e button[data-ver-mapa] aponta para #mapa-loja`, () => {
      const c = card(loja.id);
      const quadros = tags(c, 'div').filter((d) => 'data-mapa-quadro' in d);
      expect(quadros, `[data-mapa-quadro] não deve existir dentro do card de ${loja.cidade}`).toHaveLength(0);

      const botoes = tags(c, 'button').filter((b) => 'data-ver-mapa' in b);
      expect(botoes).toHaveLength(1);
      expect(botoes[0]['aria-haspopup']).toBe('dialog');
      expect(botoes[0]['aria-controls']).toBe('mapa-loja');
      expect(botoes[0]['data-mapa-consulta']).toBe(loja.endereco);
      expect(botoes[0]['data-mapa-titulo']).toBe(site.rotulos.tituloMapa(loja.cidade));
      expect(botoes[0]['data-mapa-cidade']).toBe(loja.cidade);
      expect(botoes[0]['data-mapa-endereco']).toBe(loja.endereco);
      if (!pendente(loja.mapa.linkComoChegar)) {
        expect(botoes[0]['data-mapa-como-chegar']).toBe(loja.mapa.linkComoChegar);
      }
    });
  }
});
