# Implement — Casa Móveis e Colchões (Landing Page)

> Guia de execução das [tasks](tasks.md). Define **como** implementar: ciclo de trabalho, convenções, comandos e validação.
> Pode ser seguido por uma pessoa ou por um agente de IA.

---

## 1. Ciclo por tarefa

Para cada tarefa, na ordem do `tasks.md` (respeitando **Dep.**):

1. **Ler** a tarefa, os CAs ligados a ela no [SPEC](../SPEC.md) e a seção correspondente do [design](design.md).
2. **Checar a [Constitution](constitution.md)**: se algo na tarefa a viola, parar e registrar em [open-decisions.md](open-decisions.md).
3. **Implementar** o mínimo que satisfaz o "Pronto quando".
4. **Validar** (§4).
5. **Marcar** `[x]` no `tasks.md`, commitar na branch `feat/T0XX-...` com a mensagem
   `T0XX: <descrição curta>`, fazer push da branch e, com o CI verde, avançar a `main` por `--ff-only` (ver §2 Commits / branches). Commits usam a identidade **local** do repositório (do usuário); a config global do git desta máquina nunca é alterada. **Push** só com confirmação do usuário.
6. Se surgir informação nova (dado da loja, decisão do usuário), **atualizar o documento de spec primeiro**, depois o código.

> Regra de ouro: **spec antes do código**. Mudança de requisito → SPEC/Design → Tasks → código.

## 2. Convenções

### Código
- TypeScript estrito; sem `any` explícito.
- Componentes `.astro` em PascalCase; scripts em kebab-case (`lazy-map.ts`).
- Nada de conteúdo da empresa hard-coded em componente: tudo vem de `src/content/**` ou `src/data/site.ts` (Art. VII).
- CSS usa apenas tokens de `tokens.css` para cores (Art. IX). Nenhum hex solto em componentes.
- Animações declaradas por atributo (`data-anim="reveal-lines"`, `data-anim="stagger"`), lidas por `motion.ts`. Componentes não importam GSAP diretamente (exceto o experimento X01).
- Animar só `transform` e `opacity`.

### Conteúdo
- Dado desconhecido → string `PENDENTE: <o que falta>` (Art. VI). Nunca inventar endereço, horário, telefone ou depoimento.
- WhatsApp em formato internacional só com dígitos: `55` + DDD + número.
- Instagram sem `@`.
- Imagens provisórias com prefixo `provisorio-`; ao receber a oficial, substituir e remover a provisória.
- **Nunca** adicionar campo de preço (o build vai falhar de propósito).

### Commits / branches
- `feat/T0XX-...` / `chore/...` → push → CI verde → `main` avança por `--ff-only` para o mesmo commit. Nunca commit direto em `main` ou `producao` (o hook bloqueia).
- `main` = integração (preview na Vercel). **`producao` = site no ar** (DA-17): recebe `main` por fast-forward, só com "sim" do usuário; o CI (`release-gate`) recusa se houver `PENDENTE` nos dados das lojas.

## 3. Comandos

| Ação | Comando |
|---|---|
| Instalar | `npm install` |
| Desenvolvimento | `npm run dev` |
| **Verificação completa** (= CI) | `npm run verify` (check → build → test) |
| Checar tipos | `npm run check` |
| Build (valida schemas) | `npm run build` |
| Testes (exigem build) | `npm test` |
| Pré-visualizar build | `npm run preview` |
| Achar pendências | `grep -rn "PENDENTE" src` |

## 4. Validação

### A cada tarefa
- `npm run verify` verde (o mesmo que o CI roda).
- Verificar o "Pronto quando" da tarefa manualmente no navegador (celular via DevTools a 360 px **e** desktop).

### Tarefas de contato (T020–T023, T038)
- Clicar em cada botão de WhatsApp → seletor → cada uma das 3 lojas → conferir número e mensagem na URL `wa.me`.
- Clicar em cada Instagram → conferir perfil.

### Tarefas de mapa (T037)
- DevTools › Rede, recarregar página: **zero** requisições a `google.com/maps` até interagir.

### Tarefas de motion (T040–T043, T050)
- Testar com "Emular prefers-reduced-motion: reduce" no DevTools.
- Testar com CPU throttling 4× e 6×.
- Testar com JavaScript desativado: conteúdo legível.

### Fase 6
- Lighthouse mobile e desktop (anotar notas no relatório).
- Teste em **celular Android simples real**.
- Preencher checklist CA01–CA20.

## 5. Atualização de conteúdo (pós-entrega)

Como o mantenedor atualiza o site quando a loja pedir:

| Quero… | Editar | Depois |
|---|---|---|
| Trocar produto em destaque | `src/content/produtos/*.json` + imagem em `src/assets` | commit + push → Vercel publica |
| Adicionar parceiro | `src/content/parceiros/<id>.json` | idem |
| Alterar horário/telefone de loja | `src/content/lojas/<id>.json` | idem |
| Adicionar depoimento | `src/content/depoimentos/<id>.json` | idem |
| Mudar textos (sobre, pagamento) | `src/data/site.ts` | idem |
| Mudar mensagem do WhatsApp | `src/data/site.ts` → `whatsappMensagem` | idem |

## 6. Definição de pronto do projeto
- Todas as tarefas das Fases 0–4 e 6 concluídas; Fase 5 concluída com decisão registrada.
- CA01–CA20 verificados.
- Nenhum `PENDENTE:` em produção sem aceite explícito do usuário.
- `README.md` com instruções de atualização e domínio.
