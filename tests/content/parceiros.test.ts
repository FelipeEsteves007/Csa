import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { z } from 'astro/zod';

// T034 — conteúdo dos parceiros · CA07, CA06. Testa regras, não valores (DA-10: itens são exemplos).
// Os JSON são lidos do disco (astro:content não existe fora do Vite do Astro).

vi.mock('astro:content', () => ({ defineCollection: (c: unknown) => c }));
vi.mock('astro/loaders', () => ({ glob: (opts: unknown) => ({ name: 'glob-mock', opts }) }));

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const DIR = resolve(ROOT, 'src/content/parceiros');
const DIR_PRODUTOS = resolve(ROOT, 'src/content/produtos');

type Parceiro = { id: string; nome: string; logo: string; produtos: string[]; ordem: number };

const arquivos = (dir: string) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.json')) : []);
const IDS = arquivos(DIR).map((f) => basename(f, '.json')).sort();
const IDS_PRODUTOS = arquivos(DIR_PRODUTOS).map((f) => basename(f, '.json'));

const ler = (id: string): Parceiro => JSON.parse(readFileSync(resolve(DIR, `${id}.json`), 'utf8')) as Parceiro;

let parceiroSchema: z.ZodTypeAny;

beforeAll(async () => {
  const mod = (await import('../../src/content.config.ts')) as {
    parceiroSchema?: (image: () => z.ZodTypeAny) => z.ZodTypeAny;
  };
  expect(typeof mod.parceiroSchema, 'export `parceiroSchema(image)` ausente').toBe('function');
  parceiroSchema = mod.parceiroSchema!(() => z.string());
});

describe('T034 · src/content/parceiros (CA07)', () => {
  it('existe ao menos 1 parceiro (JSON em src/content/parceiros)', () => {
    expect(existsSync(DIR), 'pasta src/content/parceiros ausente').toBe(true);
    expect(IDS.length).toBeGreaterThanOrEqual(1);
  });

  it.each(IDS)('%s: `id` igual ao nome do arquivo', (id) => {
    expect(ler(id).id).toBe(id);
  });

  it.each(IDS)('%s: passa no parceiroSchema (strict)', (id) => {
    const r = parceiroSchema.safeParse(ler(id));
    expect(r.success, r.success ? '' : JSON.stringify(r.error.issues, null, 2)).toBe(true);
  });

  it.each(IDS)('%s: tem ao menos 1 produto e todo id existe em src/content/produtos', (id) => {
    const { produtos } = ler(id);
    expect(produtos.length).toBeGreaterThanOrEqual(1);
    for (const p of produtos) expect(IDS_PRODUTOS, `produto "${p}" não existe em src/content/produtos`).toContain(p);
  });

  it.each(IDS)('%s: sem produto repetido na própria lista', (id) => {
    const { produtos } = ler(id);
    expect(new Set(produtos).size).toBe(produtos.length);
  });

  it('`ordem` inteira e distinta entre os parceiros', () => {
    const ordens = IDS.map((id) => ler(id).ordem);
    ordens.forEach((o) => expect(Number.isInteger(o)).toBe(true));
    expect(new Set(ordens).size).toBe(IDS.length);
  });

  it('ids únicos', () => {
    const ids = IDS.map((id) => ler(id).id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it.each(IDS)('%s: logo é caminho relativo para arquivo existente em src/assets/', (id) => {
    const logo = ler(id).logo;
    expect(logo).toMatch(/^\.\.?\//);
    const p = resolve(DIR, logo);
    expect(existsSync(p), `logo não encontrado: ${p}`).toBe(true);
    expect(p).toMatch(/\.(svg|png|jpe?g|webp|avif)$/i);
    expect(p.replace(/\\/g, '/')).toContain('/src/assets/');
  });

  it.each(IDS)('%s: nome preenchido; se desconhecido, usa PENDENTE: ...', (id) => {
    const nome = ler(id).nome;
    expect(nome.trim()).not.toBe('');
    if (/^PENDENTE/.test(nome)) expect(nome).toMatch(/^PENDENTE:\s*\S/);
  });
});

describe('T034 · parceiros sem preço (CA06)', () => {
  it.each(IDS)('%s: nenhum campo nem texto de preço', (id) => {
    const bruto = readFileSync(resolve(DIR, `${id}.json`), 'utf8');
    const chaves = Object.keys(JSON.parse(bruto) as object).join(' ');
    expect(chaves).not.toMatch(/pre[cç]o|valor|price|custo|parcela/i);
    expect(bruto).not.toMatch(/R\$/);
  });
});
