import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

// T036 — Depoimentos na página (tasks.md T036; SPEC CA01; design §2.2 item 06; DA-1).
// Teste sobre o HTML publicado (dist/index.html). Condicional ao estado de src/content/depoimentos,
// como tests/pages/header.test.ts:
//   - pasta vazia/inexistente (estado atual): NENHUM `id="depoimentos"`, nenhum link `#depoimentos`,
//     nenhum <section> de depoimentos;
//   - com JSONs: <section id="depoimentos"> depois de #pagamento (e antes de #lojas, se existir),
//     um [data-depoimento] por JSON, h2 único = depoimentosSecao.titulo, link #depoimentos no menu.
// Contrato do componente: tests/components/sections/Depoimentos.test.ts. <Depoimentos /> vai em
// src/pages/index.astro logo depois de <Pagamento />.

const dist = fileURLToPath(new URL('../../dist/index.html', import.meta.url));
const html = readFileSync(dist, 'utf8');
const semScripts = html.replace(/<script[\s\S]*?<\/script>/gi, '').replace(/<style[\s\S]*?<\/style>/gi, '');

const DIR = fileURLToPath(new URL('../../src/content/depoimentos', import.meta.url));
const JSONS = existsSync(DIR) ? readdirSync(DIR).filter((f) => f.endsWith('.json')) : [];

describe('index.html — Depoimentos', () => {
  if (JSONS.length === 0) {
    it('coleção vazia: seção oculta (sem section, sem h2, sem link)', () => {
      expect(semScripts).not.toMatch(/id="depoimentos"/);
      expect(semScripts).not.toMatch(/href="#depoimentos"/);
      expect(semScripts).not.toMatch(/data-depoimento\b/);
    });
    it('a seção anterior (Pagamento) continua presente', () => {
      expect(semScripts).toMatch(/<section\b[^>]*id="pagamento"/);
    });
  } else {
    it('seção #depoimentos existe, depois de #pagamento e antes de #lojas (se houver)', () => {
      const pos = (id: string) => semScripts.search(new RegExp(`<section\\b[^>]*id="${id}"`));
      expect(pos('depoimentos')).toBeGreaterThan(pos('pagamento'));
      if (pos('lojas') >= 0) expect(pos('depoimentos')).toBeLessThan(pos('lojas'));
    });
    it('um card por JSON (T080: sem link no menu)', () => {
      expect(semScripts.match(/<figure\b[^>]*\bdata-depoimento\b/gi) ?? []).toHaveLength(JSONS.length);
      expect(semScripts, 'T080: #depoimentos saiu do menu').not.toMatch(/href="#depoimentos"/);
    });
    it('h2 único da seção = depoimentosSecao.titulo; sem preço nem form', async () => {
      const { depoimentosSecao } = (await import('../../src/data/site')) as { depoimentosSecao?: { titulo: string } };
      const sec = semScripts.match(/<section\b[^>]*id="depoimentos"[\s\S]*?<\/section>/i)![0];
      const h2 = [...sec.matchAll(/<h2\b[^>]*>([\s\S]*?)<\/h2>/gi)];
      expect(h2).toHaveLength(1);
      expect(h2[0][1].replace(/<[^>]*>/g, '').trim()).toBe(depoimentosSecao?.titulo);
      expect(sec).not.toMatch(/R\$|<form\b/i);
    });
  }
});
