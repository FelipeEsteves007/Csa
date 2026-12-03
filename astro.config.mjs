// @ts-check
import { defineConfig } from 'astro/config';

// Site 100% estático (SPEC, constraint 2): sem adapter, sem servidor.
// PUBLIC_SITE_URL é opcional; definir quando houver URL pública/domínio (DA-8).
export default defineConfig({
  output: 'static',
  site: process.env.PUBLIC_SITE_URL || undefined,
});
