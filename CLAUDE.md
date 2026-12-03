# Landing Page Casa Móveis e Colchões

> Landing page estática, bonita e com animações de rolagem, que apresenta a Casa Móveis e Colchões e suas três lojas (Cerqueira César, Itaí e Avaré), produtos em destaque e parceiros, e leva o cliente direto ao WhatsApp ou Instagram da loja escolhida — sem custo de hospedagem.

**Fontes da verdade** (este arquivo só aponta, não duplica):
- Requisitos e critérios de aceitação → `SPEC.md`
- Regras inegociáveis → `specs/constitution.md`
- Decisões em aberto e decididas → `specs/open-decisions.md` (**único lugar**)
- Tarefas e estado → `specs/tasks.md` + `specs/progress.md`
- Ciclo de trabalho → `specs/implement.md` · orquestração → `/lead`

## Stack

Astro 7 (estático) · TypeScript estrito · GSAP + ScrollTrigger · Lenis · Content Collections (Zod) · Vitest · Vercel (gratuito). Versões fixas no `package.json` (sem `^`).

## Estrutura de pastas (canônica)

```
/
├─ SPEC.md, CLAUDE.md
├─ specs/                     # constitution, design, plan, tasks, implement, open-decisions, progress
├─ .github/workflows/ci.yml   # verify em todo push/PR — portão real
├─ public/                    # servido como está (favicon, imagem OG) — NADA de README aqui: vai para produção
├─ src/
│  ├─ content.config.ts       # schemas Zod + loader glob() (Astro 5+; src/content/config.ts NÃO funciona)
│  ├─ content/                # dados: lojas/, produtos/, parceiros/, depoimentos/ (um JSON por item)
│  ├─ data/site.ts            # textos institucionais, mensagem do WhatsApp, flags
│  ├─ assets/                 # imagens otimizadas pelo Astro
│  ├─ styles/                 # tokens.css (única fonte de cores) e global.css
│  ├─ components/             # layout/, sections/, contact/, map/, ui/, experiments/ (X01)
│  ├─ scripts/                # TS do cliente: motion, whatsapp, lazy-map
│  ├─ layouts/Base.astro      # <head>, SEO, fontes
│  └─ pages/index.astro       # página única
├─ tests/                     # espelha src/; testes de página leem o build em dist/
├─ vercel.json               # ignoreCommand: Vercel NÃO publica producao sem dados das lojas ou com PENDENTE
└─ astro.config.mjs, vitest.config.ts, tsconfig.json
```

## Comandos

Node 22.23.4+ (`.nvmrc`).

```bash
npm run dev       # http://localhost:4321
npm run verify    # check → build → test  (obrigatório antes de concluir tarefa; é o mesmo do CI)
```

## Padrões de código

- Arquivos: componentes `.astro` em PascalCase; scripts TS em kebab-case; conteúdo em kebab-case (`cerqueira-cesar.json`); testes `*.test.ts`.
- Código em camelCase / tipos em PascalCase; campos de conteúdo em português (modelo em `specs/design.md` §4).
- Um componente por seção; experimento X01 isolado e desligável por flag.
- Conteúdo da empresa só em `src/content/**` ou `src/data/site.ts`; cores só em `tokens.css`; animação declarada por `data-anim` e lida por `motion.ts`.

## Testes

- Vitest. Lógica pura (`src/scripts/*`, schemas) → teste unitário. Página → teste sobre o HTML de `dist/` (o build roda antes dos testes).
- Todo critério de aceitação testável tem teste. Cobertura mínima: ver DA-14.
- Testes críticos: **CA06** (schema rejeita preço), **CA03** (link `wa.me` da loja certa com mensagem), **CA10** (nenhum Google Maps no HTML inicial).

## Nunca fazer

- Preço em qualquer lugar (página ou dados). Formulário de contato. Serviço pago ou backend.
- Carregar o Google Maps sem clique do visitante (DA-16).
- Texto branco sobre laranja — sobre laranja o texto é marrom (DA-15).
- Commit direto em `main`/`producao`; merge que não seja `--ff-only` nelas (só entra commit que o CI testou).
- Push em `producao` sem "sim" do usuário: `producao` = site no ar (DA-17).
- Inventar dado da loja — use `PENDENTE: <o que falta>`.
- Alterar a config **global** do git (pertence a outra pessoa desta máquina). Commits usam a identidade local do repo.
- Rotas ou arquivos fora do SPEC (Constitution, Art. XI).
