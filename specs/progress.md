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
| 2026-12-03 | T010 | Concluída | `tokens.css` (7 cores A2, provisórias — DA-6) + `global.css` (reset, foco visível, reduced-motion), importados no `Base.astro`. 24 testes novos (tokens, contraste DA-15 calculado do arquivo, nenhuma cor literal fora de tokens). Verify 30/30. DA-15 corrigida: branco sobre `#C85A0C` = 4,27:1 (não 3,7). Atenção: laranja-queimado sobre pêssego ≈ 3,45:1 → eyebrows nessa cor só em texto grande/negrito. |
| 2026-12-03 | T011 | Concluída | Fraunces 600 (normal+itálico) + Inter 400/600 pela API de fontes do Astro (baixadas no build, servidas do próprio site, sem dependência nova); swap + só latino; 4 woff2 ≈ 87 KB, preload só Inter 400 e Fraunces 600. Tokens `--cm-fonte-titulo/texto/mono`. Verify 45/45; review aprovado. Fontes seguem em teste (DA-13). |
