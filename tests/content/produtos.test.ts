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
// DA-10: itens são exemplos; não fixamos ids nem quantidade, só o que importa (sem preço, imagem válida, ordem).
const IDS: string[] = existsSync(DIR)
  ? readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => basename(f, '.json')).sort()
  : [];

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
  it('existe ao menos 1 produto (JSON em src/content/produtos)', () => {
    expect(existsSync(DIR), 'pasta src/content/produtos ausente').toBe(true);
    expect(arquivosJson().length).toBeGreaterThanOrEqual(1);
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

  it.each(IDS)('%s: imagem relativa existe em src/assets/fotos/ ou em src/assets/provisorio/ (prefixo provisorio-)', (id) => {
    const img = ler(id).imagem;
    expect(img, 'imagem deve ser caminho relativo (../../assets/...)').toMatch(/^\.\.?\//);
    const p = resolve(DIR, img);
    expect(existsSync(p), `imagem não encontrada: ${p}`).toBe(true);
    expect(p).toMatch(/\.(jpe?g|png|webp|avif)$/i);
    const caminho = p.replace(/\\/g, '/');
    if (caminho.includes('/src/assets/fotos/')) return;
    expect(caminho, 'imagem deve estar em src/assets/fotos/ ou src/assets/provisorio/').toContain('/src/assets/provisorio/');
    expect(basename(p)).toMatch(/^provisorio-/);
  });

  it('cada produto usa uma imagem diferente', () => {
    const imgs = IDS.map((id) => resolve(DIR, ler(id).imagem));
    expect(new Set(imgs).size).toBe(IDS.length);
  });

  it.each(IDS)('%s: descricaoCurta, se houver, é texto não vazio (PENDENTE: ... ou real)', (id) => {
    const d = ler(id).descricaoCurta;
    if (d === undefined) return;
    expect(typeof d).toBe('string');
    expect(d.trim()).not.toBe('');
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
