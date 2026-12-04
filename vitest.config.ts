/// <reference types="vitest/config" />
import { getViteConfig } from 'astro/config';

// getViteConfig (T022): carrega os plugins do Astro no Vitest, para que os testes de componente
// renderizem `.astro` com o Container API (`astro/container`) e resolvam `astro:content`.
export default getViteConfig({
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
  },
});
