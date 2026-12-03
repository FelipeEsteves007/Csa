# Progresso

| Data | Tarefa | Resultado | Observações |
|---|---|---|---|
| 2026-12-03 | T001 | Concluída | Scaffold Astro 7.4.14 estático + TS estrito; `npm run verify` verde. `/health` removido (fora do SPEC). |
| 2026-12-03 | T002 | Concluída | Versões fixadas sem `^` (gsap 3.15.1, lenis 1.3.30); `@types/node` alinhado ao Node 22. |
| 2026-12-03 | Auditoria | Corrigida | Testes passam a ler `dist/`; verify = check → build → test; CI criado; specs corrigidas (content.config.ts, CAs verificáveis, CA21–22, DA-14 a DA-17); fonte única de decisões. |
| 2026-12-03 | DA-15/16/17 | Decididas | Texto marrom sobre laranja (4,84:1); mapa só no clique; deploy por integração Git da Vercel (`main` = produção). Agente `deploy` removido. |
| 2026-12-03 | Blindagem | Feita | Fluxo branch → CI → `--ff-only` (hook bloqueia commit direto e merge não-ff em `main`/`producao`); produção na branch `producao` com `release-gate` (DA-5); Playwright decidido para T021 (DA-18); testes-guarda CA05/CA09/CA10 sobre `dist/`; README real; READMEs de placeholder removidos. |
| 2026-12-03 | T003 | Concluída | Repo público + CI (`verify`, `release-gate`); Vercel projeto `csaa` (Production Branch = `producao`, previews protegidos); ruleset `proteger-main-producao` em `main`/`producao`: check `verify` obrigatório, histórico linear, sem force push, sem deleção. |
| 2026-12-03 | Trava de produção | Corrigida | A Vercel publica sem esperar o CI, então o `release-gate` só avisava. Agora o `vercel.json` (`ignoreCommand`) pula o build de `producao` sem `src/content/lojas` ou com PENDENTE; testado em 5 cenários. |
