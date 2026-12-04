import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { buildWhatsAppUrl, hasWhatsApp } from '../../../src/scripts/whatsapp';
import { elementos, renderizar, tokens, unicoElemento } from './helpers';

// T022 — Botões de WhatsApp e Instagram com os DADOS REAIS de src/content/lojas/*.json (CA03, CA04).
//
// Por que mock: no Vitest a Container API não enxerga o data store do Astro (getEntry devolve
// undefined mesmo após `astro sync`). Então `astro:content` é substituído por uma coleção montada
// a partir dos próprios JSON reais. O teste segue os dados: lojas sem número (hoje Itaí; WhatsApp PENDENTE,
// DA-5; Instagram PENDENTE em Cerqueira César DA-12) espera seletor / nada; quando o dado real
// chegar, passa a exigir o link — sem precisar editar este arquivo.
// Handles DECIDIDOS (Avaré; Itaí pela DA-2 em 2026-12-04) são exigidos explicitamente no fim do arquivo.

const DIR_LOJAS = join(process.cwd(), 'src', 'content', 'lojas');

type LojaReal = { id: string; nome: string; cidade: string; whatsapp: string; instagram: string };

function lerLojasReais(): LojaReal[] {
  return readdirSync(DIR_LOJAS)
    .filter((f) => f.endsWith('.json'))
    .map((f) => JSON.parse(readFileSync(join(DIR_LOJAS, f), 'utf8')) as LojaReal);
}

vi.mock('astro:content', async (original) => {
  const fs = await import('node:fs');
  const path = await import('node:path');
  const { colecaoFalsa } = await import('./helpers');
  const dir = path.join(process.cwd(), 'src', 'content', 'lojas');
  const lojas = fs
    .readdirSync(dir)
    .filter((f) => f.endsWith('.json'))
    .map((f) => {
      const data = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
      return { id: data.id as string, collection: 'lojas' as const, data };
    });
  return { ...(await original<object>()), ...colecaoFalsa(lojas) };
});

const LOJAS = lerLojasReais();
// Mesmo formato do schema de lojas (src/content.config.ts).
const HANDLE_VALIDO = /^[A-Za-z0-9._]{1,30}$/;

describe('dados reais — as três lojas existem', () => {
  it('cerqueira-cesar, itai e avare', () => {
    expect(LOJAS.map((l) => l.id).sort()).toEqual(['avare', 'cerqueira-cesar', 'itai']);
  });
});

describe.each(LOJAS.map((l) => [l.id, l] as const))('dados reais — loja %s', (_id, loja) => {
  it('WhatsAppButton com lojaId: link direto se o número é válido, senão seletor (CA03)', async () => {
    const html = await renderizar('WhatsAppButton', { lojaId: loja.id });
    const el = unicoElemento(html);
    if (hasWhatsApp(loja)) {
      expect(el.tag).toBe('a');
      expect(el.attrs.href).toBe(buildWhatsAppUrl(loja));
      expect(el.attrs.target).toBe('_blank');
      expect(tokens(el.attrs.rel)).toEqual(expect.arrayContaining(['noopener', 'noreferrer']));
    } else {
      expect(el.tag, `WhatsApp de ${loja.id} é PENDENTE: deve cair no seletor`).toBe('button');
      expect(el.attrs).toHaveProperty('data-abre-seletor');
      expect(html).not.toMatch(/wa\.me/);
    }
    expect(html).not.toMatch(/PENDENTE/);
  });

  it('InstagramButton: perfil da loja em nova aba se o handle é válido, senão nada (CA04)', async () => {
    const html = await renderizar('InstagramButton', { lojaId: loja.id });
    if (HANDLE_VALIDO.test(loja.instagram)) {
      const el = unicoElemento(html);
      expect(el.tag).toBe('a');
      expect(el.attrs.href).toBe(`https://www.instagram.com/${loja.instagram}/`);
      expect(el.attrs.target).toBe('_blank');
      expect(tokens(el.attrs.rel)).toEqual(expect.arrayContaining(['noopener', 'noreferrer']));
    } else {
      expect(elementos(html), `Instagram de ${loja.id} é PENDENTE: não renderiza`).toHaveLength(0);
      expect(html).not.toMatch(/instagram\.com/);
    }
    expect(html).not.toMatch(/PENDENTE/);
  });
});

// Instagram decidido: estes perfis TÊM de virar botão (não podem voltar a PENDENTE por engano).
const INSTAGRAM_DECIDIDO = [
  ['avare', 'casamoveisecolchoesavare'],
  ['itai', 'casamoveisecolchoes.itai'], // DA-2 decidida em 2026-12-04
] as const;

describe.each(INSTAGRAM_DECIDIDO)('dados reais — Instagram decidido de %s', (id, handle) => {
  it(`src/content/lojas/${id}.json tem instagram = "${handle}"`, () => {
    const loja = LOJAS.find((l) => l.id === id);
    expect(loja, `loja ${id} ausente`).toBeDefined();
    expect(loja!.instagram).toBe(handle);
  });

  it(`InstagramButton renderiza o link https://www.instagram.com/${handle}/ (CA04)`, async () => {
    const html = await renderizar('InstagramButton', { lojaId: id });
    const el = unicoElemento(html);
    expect(el.tag).toBe('a');
    expect(el.attrs.href).toBe(`https://www.instagram.com/${handle}/`);
    expect(el.attrs.target).toBe('_blank');
    expect(tokens(el.attrs.rel)).toEqual(expect.arrayContaining(['noopener', 'noreferrer']));
    expect(html).not.toMatch(/PENDENTE/);
  });
});

// WhatsApp decidido (DA-5, parcial): Cerqueira César e Avaré têm número real; Itaí segue PENDENTE.
// Lê os JSON (os números só aparecem aqui uma vez) e exige link direto com a mensagem fixa (DA-7).
const WHATSAPP_DECIDIDO = [
  ['cerqueira-cesar', '551437141610'],
  ['avare', '5514998912650'],
] as const;

describe.each(WHATSAPP_DECIDIDO)('dados reais — WhatsApp decidido de %s', (id, numero) => {
  it(`src/content/lojas/${id}.json tem whatsapp = "${numero}"`, () => {
    expect(LOJAS.find((l) => l.id === id)?.whatsapp).toBe(numero);
  });

  it('WhatsAppButton vira link direto https://wa.me/<numero>?text=<"Olá! Vim pelo site.">', async () => {
    const html = await renderizar('WhatsAppButton', { lojaId: id });
    const el = unicoElemento(html);
    expect(el.tag).toBe('a');
    expect(el.attrs.href).toBe(`https://wa.me/${numero}?text=${encodeURIComponent('Olá! Vim pelo site.')}`);
    expect(el.attrs.target).toBe('_blank');
    expect(html).not.toMatch(/PENDENTE/);
  });
});

describe('dados reais — Itaí sem WhatsApp continua no seletor, sem link quebrado', () => {
  it('cai no seletor enquanto o número for PENDENTE', async () => {
    const itai = LOJAS.find((l) => l.id === 'itai');
    if (itai && hasWhatsApp(itai)) return; // número chegou: o teste genérico acima cobre
    const html = await renderizar('WhatsAppButton', { lojaId: 'itai' });
    expect(unicoElemento(html).tag).toBe('button');
    expect(html).not.toMatch(/wa\.me|PENDENTE/);
  });
});
