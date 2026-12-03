# Progresso

| Data | Tarefa | Resultado | Observações |
|---|---|---|---|
| 2026-12-03 | T001 | Concluída | Scaffold Astro 7.4.14 estático + TS estrito; `npm run verify` verde. `/health` removido (fora do SPEC). |
| 2026-12-03 | T002 | Concluída | Versões fixadas sem `^` (gsap 3.15.1, lenis 1.3.30); `@types/node` alinhado ao Node 22. |
| 2026-12-03 | Auditoria | Corrigida | Testes passam a ler `dist/`; verify = check → build → test; CI criado; specs corrigidas (content.config.ts, CAs verificáveis, CA21–22, DA-14 a DA-17); fonte única de decisões. |
| 2026-12-03 | DA-15/16/17 | Decididas | Texto marrom sobre laranja (4,84:1); mapa só no clique; deploy por integração Git da Vercel (`main` = produção). Agente `deploy` removido. |
