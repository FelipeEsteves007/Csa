import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { INSTAGRAM_REGEX } from './scripts/instagram';
import { WHATSAPP_REGEX } from './scripts/whatsapp';

// Schemas de conteúdo — modelo em specs/design.md §4. Todos em modo .strict().
// Dado desconhecido = "PENDENTE: <o que falta>" (Constitution, Art. VI).

/** Helper `image()` do Astro (no teste, um stub). */
type ImageFn<I extends z.ZodType> = () => I;

const lojaIds = ['cerqueira-cesar', 'itai', 'avare'] as const;

const pendente = z.string().regex(/^PENDENTE:\s*\S/, 'use "PENDENTE: <o que falta>"');
const texto = z.string().min(1);

export function lojaSchema<I extends z.ZodType>(image: ImageFn<I>) {
  return z
    .object({
      id: z.enum(lojaIds),
      cidade: texto,
      nome: texto,
      endereco: texto,
      horario: z.array(texto),
      // formato internacional, só dígitos: 55 + DDD + número (12–13 dígitos)
      whatsapp: z.union([z.string().regex(WHATSAPP_REGEX), pendente]),
      // handle sem @
      instagram: z.union([z.string().regex(INSTAGRAM_REGEX), pendente]),
      fotoFachada: image(),
      mapa: z
        .object({
          linkComoChegar: z.union([z.url(), pendente]),
          embedUrl: z.url().optional(),
        })
        .strict(),
      ordem: z.number(),
    })
    .strict();
}

// CA06: preço é proibido. Não existe campo de preço aqui e o .strict() faz qualquer
// campo não declarado ("preco", "valor", "price"...) ser rejeitado — o build quebra.
export function produtoSchema<I extends z.ZodType>(image: ImageFn<I>) {
  return z
    .object({
      id: texto,
      nome: texto,
      categoria: texto, // lista aberta (DA-10)
      imagem: image(),
      descricaoCurta: texto.optional(),
      parceiroId: texto.optional(),
      ordem: z.number(),
    })
    .strict();
}

export function parceiroSchema<I extends z.ZodType>(image: ImageFn<I>) {
  return z
    .object({
      id: texto,
      nome: texto,
      logo: image(),
      produtos: z.array(texto).min(1), // ids de produto (≥ 1 — DA-10)
      ordem: z.number(),
    })
    .strict();
}

export const depoimentoSchema = z
  .object({
    id: texto,
    autor: texto,
    cidade: texto.optional(),
    texto: texto,
    origem: z.enum(['google', 'instagram', 'loja']), // DA-1
    lojaId: z.enum(lojaIds).optional(),
    nota: z.number().int().min(1).max(5).optional(), // 1–5 estrelas (avaliações do Google — DA-1)
  })
  .strict();

const lojas = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/lojas' }),
  schema: ({ image }) => lojaSchema(image),
});

const produtos = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/produtos' }),
  schema: ({ image }) => produtoSchema(image),
});

const parceiros = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/parceiros' }),
  schema: ({ image }) => parceiroSchema(image),
});

const depoimentos = defineCollection({
  loader: glob({ pattern: '*.json', base: './src/content/depoimentos' }),
  schema: depoimentoSchema,
});

export const collections = { lojas, produtos, parceiros, depoimentos };
