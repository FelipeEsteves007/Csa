// @ts-check
import { defineConfig, fontProviders } from 'astro/config';

// Site 100% estático (SPEC, constraint 2): sem adapter, sem servidor.
// PUBLIC_SITE_URL é opcional; definir quando houver URL pública/domínio (DA-8).
export default defineConfig({
  output: 'static',
  // Fallback: URL de produção da Vercel (variável de sistema), para og:url/canonical nos deploys.
  site:
    process.env.PUBLIC_SITE_URL ||
    (process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? 'https://' + process.env.VERCEL_PROJECT_PRODUCTION_URL
      : undefined),
  // T011 — fontes auto-hospedadas (design.md §1.3; DA-13 em teste).
  // Baixadas do Fontsource no build e servidas pelo próprio site (sem CDN).
  fonts: [
    {
      name: 'Fraunces',
      cssVariable: '--font-fraunces',
      provider: fontProviders.fontsource(),
      weights: [600],
      styles: ['normal', 'italic'],
      subsets: ['latin'],
      display: 'swap',
      fallbacks: ['Georgia', 'serif'],
    },
    {
      name: 'Inter',
      cssVariable: '--font-inter',
      provider: fontProviders.fontsource(),
      weights: [400, 600],
      styles: ['normal'],
      subsets: ['latin'],
      display: 'swap',
      fallbacks: ['system-ui', 'sans-serif'],
    },
  ],
});
