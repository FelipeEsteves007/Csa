import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { z } from 'astro/zod';

// T033 — conteúdo inicial dos produtos em destaque · CA05, CA06.
// DA-10 sem decisão: 3 itens de exemplo (um por foto provisória), marcados PENDENTE na descrição.
// Os JSON são lidos do disco (astro:content não existe fora do Vite do Astro).

vi.mock('astro:content', () => ({ defineCollection: (c: unknown) => c }));
vi.mock('astro/loaders', () => ({ glob: (opts: unknown) => ({ name: 'glob-mock', opts }) }));

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const DIR = resolve(ROOT, 'src/content/produtos');
const IDS = ['cama-com-enxoval', 'cama-estofada', 'colchoes'] as const;

type Produto = {
  id: string;
  nome: string;
  categoria: string;
  imagem: string;
  descricaoCurta?: string;
  parceiroId?: string;
  ordem: number;
};

const imageStub = () => z.string();
let produtoSchema: z.ZodTypeAny;

function arquivosJson(): string[] {
  return existsSync(DIR) ? readdirSync(DIR).filter((f) => f.endsWith('.json')) : [];
}

function ler(id: string): Produto {
  const p = resolve(DIR, `${id}.json`);
  expect(existsSync(p), `arquivo ausente: src/content/produtos/${id}.json`).toBe(true);
  return JSON.parse(readFileSync(p, 'utf8')) as Produto;
}

beforeAll(async () => {
  const mod = (await import('../../src/content.config.ts')) as {
    produtoSchema?: (image: () => z.ZodTypeAny) => z.ZodTypeAny;
  };
  expect(typeof mod.produtoSchema, 'export `produtoSchema(image)` ausente').toBe('function');
  produtoSchema = mod.produtoSchema!(imageStub);
});

describe('T033 · src/content/produtos (CA05)', () => {
  it('existem exatamente 3 JSON: cama-com-enxoval, cama-estofada, colchoes', () => {
    expect(existsSync(DIR), 'pasta src/content/produtos ausente').toBe(true);
    expect(arquivosJson().map((f) => basename(f, '.json')).sort()).toEqual([...IDS].sort());
  });

  it.each(IDS)('%s: `id` igual ao nome do arquivo', (id) => {
    expect(ler(id).id).toBe(id);
  });

  it.each(IDS)('%s: passa no produtoSchema (strict)', (id) => {
    const r = produtoSchema.safeParse(ler(id));
    expect(r.success, r.success ? '' : JSON.stringify(r.error.issues, null, 2)).toBe(true);
  });

  it.each(IDS)('%s: nome e categoria preenchidos', (id) => {
    const p = ler(id);
    expect(p.nome.trim()).not.toBe('');
    expect(p.categoria.trim()).not.toBe('');
  });

  it('`ordem` inteira e distinta entre os produtos', () => {
    const ordens = IDS.map((id) => ler(id).ordem);
    ordens.forEach((o) => expect(Number.isInteger(o)).toBe(true));
    expect(new Set(ordens).size).toBe(IDS.length);
  });

  it.each(IDS)('%s: imagem relativa aponta para arquivo existente em src/assets/provisorio (prefixo provisorio-)', (id) => {
    const img = ler(id).imagem;
    expect(img, 'imagem deve ser caminho relativo (../../assets/...)').toMatch(/^\.\.?\//);
    const p = resolve(DIR, img);
    expect(existsSync(p), `imagem não encontrada: ${p}`).toBe(true);
    expect(p).toMatch(/\.(jpe?g|png|webp|avif)$/i);
    expect(p.replace(/\\/g, '/')).toContain('/src/assets/provisorio/');
    expect(basename(p)).toMatch(/^provisorio-/);
  });

  it('cada produto usa uma imagem diferente', () => {
    const imgs = IDS.map((id) => resolve(DIR, ler(id).imagem));
    expect(new Set(imgs).size).toBe(IDS.length);
  });

  it.each(IDS)('%s: descricaoCurta marca a pendência da DA-10 (item de exemplo)', (id) => {
    expect(ler(id).descricaoCurta).toMatch(/^PENDENTE:\s*\S/);
  });

  it.each(IDS)('%s: sem parceiroId (parceiros são da T034)', (id) => {
    expect(ler(id)).not.toHaveProperty('parceiroId');
  });
});

describe('T033 · produtos sem preço (CA06)', () => {
  it.each(IDS)('%s: nenhum campo nem texto de preço', (id) => {
    const bruto = readFileSync(resolve(DIR, `${id}.json`), 'utf8');
    const chaves = Object.keys(JSON.parse(bruto) as object).join(' ');
    expect(chaves).not.toMatch(/pre[cç]o|valor|price|custo|parcela/i);
    expect(bruto).not.toMatch(/R\$/);
  });
});
