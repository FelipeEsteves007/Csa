import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { z } from 'astro/zod';

// T015 — conteúdo inicial das lojas · CA02:
//   "Existem exatamente três lojas cadastradas (Cerqueira César, Itaí, Avaré), cada uma com
//    endereço, horário, foto, mapa, WhatsApp e Instagram próprios. Campos ainda não fornecidos
//    aparecem como pendência no conteúdo, nunca como dado inventado."
//
// Os JSON são lidos direto do disco (astro:content não existe fora do Vite do Astro).
// Os testes NÃO exigem que um campo seja PENDENTE: o dado real vai chegar (DA-5) e o teste
// deve continuar verde. Exigem só "PENDENTE: ..." OU um valor no formato válido e sem cara
// de exemplo. Instagram: Avaré e Itaí (DA-2) têm handle decidido; Cerqueira César só aceita
// PENDENTE ou o handle registrado em design.md §4.1 (DA-12).

vi.mock('astro:content', () => ({ defineCollection: (c: unknown) => c }));
vi.mock('astro/loaders', () => ({ glob: (opts: unknown) => ({ name: 'glob-mock', opts }) }));

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const DIR = resolve(ROOT, 'src/content/lojas');

const IDS = ['avare', 'cerqueira-cesar', 'itai'] as const;
type Id = (typeof IDS)[number];

const CIDADE: Record<Id, string> = {
  'cerqueira-cesar': 'Cerqueira César',
  itai: 'Itaí',
  avare: 'Avaré',
};

// Handles registrados em specs/design.md §4.1 e specs/open-decisions.md (DA-2, DA-12).
const INSTAGRAM_PERMITIDO: Record<Id, string | null> = {
  avare: 'casamoveisecolchoesavare', // decidido: valor exato obrigatório
  itai: 'casamoveisecolchoes.itai', // DA-2 decidida (2026-12-04): valor exato obrigatório
  'cerqueira-cesar': 'casamoveisecolchoes', // DA-12: PENDENTE ou este
};

const PENDENTE = /^PENDENTE:\s*\S/;
// Sinais de dado inventado / de exemplo.
const CARA_DE_EXEMPLO = /exemplo|lorem|ipsum|fict[ií]ci|placeholder|\bxxx|\bteste\b|a definir/i; // ("todo" fica de fora: em português é "todo dia")

const imageStub = () => z.string();

type Loja = {
  id: string;
  cidade: string;
  nome: string;
  endereco: string;
  horario: string[];
  whatsapp: string;
  instagram: string;
  fotoFachada: string;
  mapa: { linkComoChegar: string; embedUrl?: string };
  ordem: number;
};

function arquivosJson(): string[] {
  if (!existsSync(DIR)) return [];
  return readdirSync(DIR).filter((f) => f.endsWith('.json'));
}

function ler(id: Id): Loja {
  const p = resolve(DIR, `${id}.json`);
  expect(existsSync(p), `arquivo ausente: src/content/lojas/${id}.json`).toBe(true);
  return JSON.parse(readFileSync(p, 'utf8')) as Loja;
}

/** Campo de texto: PENDENTE ou valor real (não vazio e sem cara de exemplo). */
function pendenteOuReal(valor: unknown, rotulo: string) {
  expect(typeof valor, rotulo).toBe('string');
  const v = (valor as string).trim();
  expect(v, rotulo).not.toBe('');
  if (PENDENTE.test(v)) return;
  expect(v, `${rotulo} parece inventado/exemplo`).not.toMatch(CARA_DE_EXEMPLO);
  expect(v, `${rotulo}: "pendente" fora do formato "PENDENTE: <o que falta>"`).not.toMatch(/pendente/i);
}

let lojaSchema: z.ZodTypeAny;

beforeAll(async () => {
  const mod = (await import('../../src/content.config.ts')) as {
    lojaSchema?: (image: () => z.ZodTypeAny) => z.ZodTypeAny;
  };
  expect(typeof mod.lojaSchema, 'export `lojaSchema(image)` ausente').toBe('function');
  lojaSchema = mod.lojaSchema!(imageStub);
});

describe('T015 · src/content/lojas — três lojas (CA02)', () => {
  it('existem exatamente 3 JSON: cerqueira-cesar, itai, avare', () => {
    expect(existsSync(DIR), 'pasta src/content/lojas ausente').toBe(true);
    expect(arquivosJson().map((f) => basename(f, '.json')).sort()).toEqual([...IDS]);
  });

  it.each(IDS)('%s: `id` igual ao nome do arquivo', (id) => {
    expect(ler(id).id).toBe(id);
  });

  it.each(IDS)('%s: passa no lojaSchema (strict)', (id) => {
    const r = lojaSchema.safeParse(ler(id));
    expect(r.success, r.success ? '' : JSON.stringify(r.error.issues, null, 2)).toBe(true);
  });

  it.each(IDS)('%s: cidade correta (acentuada, NFC)', (id) => {
    const cidade = ler(id).cidade;
    expect(cidade).toBe(CIDADE[id]);
    expect(cidade.normalize('NFC')).toBe(cidade);
  });

  it('`ordem` distinta entre as três lojas', () => {
    const ordens = IDS.map((id) => ler(id).ordem);
    expect(new Set(ordens).size).toBe(3);
  });
});

describe('T015 · Instagram por loja (CA02, CA04)', () => {
  it('Avaré = casamoveisecolchoesavare (exato)', () => {
    expect(ler('avare').instagram).toBe('casamoveisecolchoesavare');
  });

  it('Itaí = casamoveisecolchoes.itai (exato — DA-2 decidida em 2026-12-04)', () => {
    expect(ler('itai').instagram).toBe(INSTAGRAM_PERMITIDO.itai);
  });

  it.each(['cerqueira-cesar'] as const)(
    '%s: PENDENTE ou o handle registrado (nunca outro)',
    (id) => {
      const ig = ler(id).instagram;
      if (PENDENTE.test(ig)) return;
      expect(ig).toBe(INSTAGRAM_PERMITIDO[id]);
    },
  );

  it('nenhum handle repetido entre lojas (cada uma com o seu)', () => {
    const reais = IDS.map((id) => ler(id).instagram).filter((h) => !PENDENTE.test(h));
    expect(new Set(reais).size).toBe(reais.length);
  });
});

describe('T015 · nunca dado inventado (CA02)', () => {
  it.each(IDS)('%s: nome e endereço são PENDENTE ou reais', (id) => {
    const l = ler(id);
    pendenteOuReal(l.nome, 'nome');
    pendenteOuReal(l.endereco, 'endereco');
  });

  it.each(IDS)('%s: horário tem ao menos uma linha, cada uma PENDENTE ou real', (id) => {
    const h = ler(id).horario;
    expect(Array.isArray(h)).toBe(true);
    expect(h.length, 'horario vazio — use ["PENDENTE: ..."]').toBeGreaterThan(0);
    h.forEach((linha, i) => pendenteOuReal(linha, `horario[${i}]`));
  });

  it.each(IDS)('%s: WhatsApp é PENDENTE ou 55+DDD+número plausível', (id) => {
    const w = ler(id).whatsapp;
    if (PENDENTE.test(w)) return;
    expect(w).toMatch(/^55\d{10,11}$/);
    const ddd = w.slice(2, 4);
    expect(ddd, 'DDD inválido (começa com 0 ou é 10)').toMatch(/^[1-9][1-9]$/);
    const numero = w.slice(4);
    expect(numero, 'número com todos os dígitos iguais (fictício)').not.toMatch(/^(\d)\1+$/);
    expect(numero, 'sequência 123456… (fictícia)').not.toMatch(/12345678/);
  });

  it('WhatsApps reais são distintos entre as lojas', () => {
    const reais = IDS.map((id) => ler(id).whatsapp).filter((w) => !PENDENTE.test(w));
    expect(new Set(reais).size).toBe(reais.length);
  });

  it.each(IDS)('%s: mapa.linkComoChegar é PENDENTE ou URL https', (id) => {
    const link = ler(id).mapa?.linkComoChegar;
    expect(typeof link).toBe('string');
    if (PENDENTE.test(link)) return;
    expect(link).toMatch(/^https:\/\//);
    expect(link).not.toMatch(CARA_DE_EXEMPLO);
  });
});

describe('T015 · foto da fachada (CA02)', () => {
  it.each(IDS)('%s: fotoFachada aponta para arquivo existente (relativo ao JSON)', (id) => {
    const foto = ler(id).fotoFachada;
    expect(typeof foto).toBe('string');
    expect(foto, 'fotoFachada deve ser caminho relativo (ex.: ../../assets/...)').toMatch(/^\.\.?\//);
    const p = resolve(DIR, foto);
    expect(existsSync(p), `imagem não encontrada: ${p}`).toBe(true);
    expect(p).toMatch(/\.(jpe?g|png|webp|avif)$/i);
  });

  it.each(IDS)('%s: imagem em src/assets/provisorio/ usa prefixo `provisorio-` (DA-6)', (id) => {
    const p = resolve(DIR, ler(id).fotoFachada).replace(/\\/g, '/');
    if (!p.includes('/src/assets/provisorio/')) return; // foto oficial pode morar em outro lugar
    expect(basename(p)).toMatch(/^provisorio-/);
  });

  // DA-6: fotos reais do cliente (Avaré, Itaí) em src/assets/fotos/; Cerqueira César ainda provisória.
  const FACHADA: Record<Id, string> = {
    avare: '../../assets/fotos/fachada-avare.jpg',
    itai: '../../assets/fotos/fachada-itai.jpg',
    'cerqueira-cesar': '../../assets/provisorio/provisorio-fachada-cerqueira-cesar.jpg',
  };

  it.each(IDS)('%s: fotoFachada é a combinada (DA-6) e o arquivo existe', (id) => {
    expect(ler(id).fotoFachada).toBe(FACHADA[id]);
    expect(existsSync(resolve(DIR, FACHADA[id])), `arquivo ausente: ${FACHADA[id]}`).toBe(true);
  });

  it('as três fachadas são arquivos diferentes', () => {
    const arquivos = IDS.map((id) => resolve(DIR, ler(id).fotoFachada));
    expect(new Set(arquivos).size).toBe(3);
  });
});
