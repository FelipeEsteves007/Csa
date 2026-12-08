# AGENTS.md — instruções para qualquer IA (Antigravity, Gemini, Codex…)

Este projeto foi montado com o Claude Code. Este arquivo serve de porta de entrada
para **qualquer outro agente**. Ele não substitui nada: aponta para as fontes da verdade e
escreve por extenso as travas que, no Claude Code, eram automáticas (hooks em `.claude/hooks/`).

## 1. Leia antes de qualquer coisa (nesta ordem)

1. `CLAUDE.md`: resumo do projeto, stack, pastas, padrões e "Nunca fazer". **Vale para você também.**
2. `SPEC.md`: requisitos e critérios de aceitação (CA01…).
3. `specs/constitution.md`: regras inegociáveis.
4. `specs/open-decisions.md`: decisões (DA-n). É o **único lugar** onde decisões ficam registradas.
5. `specs/tasks.md` e `specs/progress.md`: o que está feito, o que falta e o que ficou "para depois".
6. `specs/implement.md`: como implementar e validar uma tarefa.

`.claude/` (agentes, comandos, hooks) é a configuração do Claude Code.
`.agents/` é a configuração equivalente do **Antigravity**:
- `.agents/skills/lead/SKILL.md` — comando `/lead` (orquestração).
- `.agents/plugins/casa-moveis/` — subagentes `dev`, `qa` e `review`.
- `.agents/hooks.json` + `.agents/hooks/guard.mjs` — travas automáticas (`SessionStart`, `PreToolUse`, `PostToolUse`).

Se estiver rodando em outra IA sem esses hooks ou subagentes, **você** faz o papel de lead, dev, qa e review e confere as travas abaixo manualmente.

## 2. Como trabalhar (uma tarefa por vez)

No Antigravity, `/lead` (skill em `.agents/skills/lead/SKILL.md`) orquestra este ciclo usando os subagentes
`qa`, `dev` e `review` (`.agents/plugins/casa-moveis/agents/`). Ao mudar o ciclo aqui ou em
`.claude/commands/lead.md`, atualize a skill do Antigravity também.

1. Pegue a primeira tarefa `[ ]` do `specs/tasks.md` cujas dependências (**Dep.**) estão `[x]`.
   Diga ao usuário, em português simples, o que vai fazer.
2. Se faltar decisão (DA-n em aberto sem provisório) ou dado real da loja: **pergunte ao usuário**.
   Nunca invente. Use `PENDENTE: <o que falta>` e siga com o que não depende disso.
3. Informação nova do usuário → registre **primeiro** em `specs/open-decisions.md` (decisão + data), depois o código.
4. Crie a branch a partir da `main` atual: `git checkout main && git pull --ff-only && git checkout -b feat/T0XX-<slug>`.
5. Testes primeiro quando o critério for testável (Vitest em `tests/`, espelhando `src/`; testes de página leem `dist/`).
6. Implemente o mínimo que cumpre o "Pronto quando".
7. Rode **`npm run verify`** (check → build → vitest → playwright). Só siga com tudo verde.
   Nunca enfraqueça ou apague teste para ficar verde.
8. Revise você mesmo o diff contra a lista da §3 (era o trabalho do agente review).
9. Marque `[x]` no `tasks.md`, adicione uma linha em `specs/progress.md`
   (`| Data | Tarefa | Resultado | Observações |`) e commite **na branch**: `T0XX: <descrição curta>`.
10. **Pergunte ao usuário antes do push.** Depois: `git push -u origin <branch>` e espere o CI do GitHub
    ficar verde (`node .claude/hooks/ci-wait.mjs`, ou a aba Actions do repositório).
11. Com o CI verde: `git checkout main && git merge --ff-only <branch> && git push origin main`,
    depois apague a branch (`git branch -d <branch> && git push origin --delete <branch>`).
12. Deixe o site rodando (`npm run dev -- --host 127.0.0.1` → http://127.0.0.1:4321/), mostre ao usuário
    o que mudou na tela em linguagem simples e diga qual é a próxima tarefa. **Não emende a próxima sem ele pedir.**

O usuário não é técnico: explique o quadro geral primeiro, sem jargão de infraestrutura.

## 3. Travas (automáticas no Claude Code e no Antigravity; confira também manualmente)

**Git**
- Nunca commitar direto em `main` ou `producao`. Nelas, só `git merge --ff-only` de uma branch cujo CI está verde.
- `producao` = **site no ar**. Push em `producao` (`git push origin main:producao`) só com "sim" explícito do usuário
  na conversa, depois de listar os `PENDENTE:` e a situação da DA-5.
- Nunca `push --force`. Nunca reescrever histórico de `main`/`producao`.
- Nunca `git config --global` ou `--system`: a config global desta máquina é **de outra pessoa**.
  Commits usam a identidade **local** do repositório (já configurada). Se `git config user.name` (sem `--global`)
  vier vazio, pare e pergunte.
- Nunca `rm -r` em `src/`, `tests/` ou `specs/`.

**Conta / segredos**
- Nada de `vercel login`, `vercel env`, `vercel domains` ou similares: peça ao usuário.
- Não leia nem crie arquivos de segredo (`.env`, credenciais). Use `.env.example` sem valores reais.
- Dependência nova no `package.json`: só com OK do usuário, com versão fixa (sem `^`).

**Código em `src/` (confira em todo arquivo que editar)**
- Nenhuma menção a preço ou `R$` (CA05/CA06), nem na página nem nos dados.
- Nenhum `<form>` e nenhum `<input>` de contato (CA09): o contato é só WhatsApp/Instagram da loja escolhida.
- Cores só em `src/styles/tokens.css`. Nenhum hex, `rgb()` ou `hsl()` literal em `.astro`/`.css`.
- Sobre laranja, o texto é **marrom**, nunca branco (DA-15).
- Componentes não importam GSAP/Lenis: animação por `data-anim`, lida por `src/scripts/motion.ts`.
- Google Maps só depois do clique do visitante (CA10, `src/scripts/lazy-map.ts`). Nunca um iframe de mapa no HTML.
- WhatsApp/Instagram nunca hard-coded em componente: vêm de `src/content/lojas/` ou `src/data/site.ts`.
- Nenhuma rota ou arquivo fora do SPEC (Constitution, Art. XI). `public/` vai para produção: nada de README lá.

O CI do GitHub roda o mesmo `npm run verify` e o job `release-gate` (recusa `producao` com `PENDENTE` nas lojas):
é a última proteção, mas não conte só com ela.
