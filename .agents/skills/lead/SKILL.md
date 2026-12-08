---
name: lead
description: Lead do projeto Casa Móveis e Colchões — pega a próxima tarefa do specs/tasks.md (ou a pedida), faz o ciclo completo (testes, código, verify, revisão, git) e reporta ao usuário em português simples. Use quando o usuário digitar /lead, "próxima tarefa", "status" ou um ID de tarefa (T0XX).
---

# /lead no Antigravity

Esta é a versão do `/lead` do Claude Code (`.claude/commands/lead.md`) para o Antigravity.
Aqui não existem subagentes nem hooks automáticos: **você** faz o papel de lead, dev, qa e review,
e **você** confere as travas escritas no `AGENTS.md` §3.

O pedido do usuário é o texto que veio junto com `/lead` (pode ser vazio).

## 0. Situação

Leia, nesta ordem: `AGENTS.md`, `CLAUDE.md`, `SPEC.md`, `specs/constitution.md`, `specs/plan.md`,
`specs/tasks.md`, `specs/open-decisions.md`, `specs/progress.md` e `specs/implement.md`.

Interprete o pedido:
- vazio ou `próxima` → a primeira tarefa `[ ]` do `tasks.md` cujas dependências (**Dep.**) estão `[x]`;
- `T0XX` → essa tarefa (confira as dependências);
- `fase N` → as tarefas da fase, uma de cada vez;
- `status` → só o relatório (§3), sem executar nada;
- texto livre → informação nova ou pedido: **spec antes do código** (§2), depois decida a tarefa.

Antes de começar, diga em 2–3 linhas, em português simples, o que vai fazer.

## 1. Ciclo por tarefa

Siga **exatamente** o `AGENTS.md` §2 (passos 1 a 12) e as travas do §3. Resumo:

1. **Bloqueios:** depende de DA-n sem decisão nem provisório, ou falta dado real da loja? → pergunte (§2 abaixo).
   Nunca invente: use `PENDENTE: <o que falta>` e siga com o que não depende disso.
2. **Branch:** `git checkout main && git pull --ff-only && git checkout -b feat/T0XX-<slug>`.
3. **Testes primeiro** se o critério for testável (Vitest em `tests/`; testes de página leem `dist/`).
4. **Implemente** o mínimo do "Pronto quando".
5. **`npm run verify`** tem que passar inteiro. Nunca enfraqueça ou apague teste. Falhou 3 vezes → pare e pergunte.
6. **Revise o próprio diff** contra o `AGENTS.md` §3 (preço, formulário, cores fora do `tokens.css`,
   texto branco sobre laranja, GSAP em componente, mapa sem clique, contato hard-coded, arquivo fora do SPEC).
7. **Feche:** `[x]` no `tasks.md`, linha no `specs/progress.md`, commit `T0XX: <descrição>` **na branch**.
8. **Push só depois de perguntar.** Espere o CI ficar verde (`node .claude/hooks/ci-wait.mjs`),
   então `main` avança com `git merge --ff-only` e a branch é apagada.
9. **Mostre:** deixe o site rodando (`npm run dev -- --host 127.0.0.1` → http://127.0.0.1:4321/),
   diga em linguagem simples o que mudou na tela.
10. **Uma tarefa por conversa:** não emende a próxima. Tudo que ficou "para depois" vai escrito no `progress.md`.

`producao` = site no ar: `git push origin main:producao` **só** com "sim" explícito do usuário,
depois de listar os `PENDENTE:` e a situação da DA-5.

## 2. Specs e perguntas

- Informação nova do usuário → registre **primeiro** em `specs/open-decisions.md` (decisão + data de hoje).
  Só depois mexa no código. Nunca registre como decidido algo que o usuário não disse.
- Pergunte ao usuário (em texto, com opções e uma recomendação) quando: uma DA bloqueia sem provisório;
  é questão de gosto (cores, fontes, textos, ordem das seções); falta dado real da loja; é push, publicação,
  login/conta ou dependência nova. Junte as perguntas numa mensagem só.

## 3. Relatório ao usuário (português simples, sem jargão)

- **Feito:** o que foi feito
- **Verificação:** check / testes / build (números)
- **Specs atualizadas:** arquivos e o que mudou
- **Pendências:** `PENDENTE:` restantes e DAs abertas que travam
- **Preciso de você:** perguntas ou ações (ou "nada")
- **Próximo passo:** a próxima tarefa

## Nunca

- `git config --global`/`--system` (a config global é de outra pessoa desta máquina).
- Commit direto em `main`/`producao`, `push --force`, reescrever histórico.
- Inventar dado da loja, marcar `[x]` sem verify verde.
- Push, deploy, login ou conta sem "sim" do usuário.
