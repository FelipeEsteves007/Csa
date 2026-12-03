# Plan — Casa Móveis e Colchões (Landing Page)

> Estratégia de implementação: fases, ordem, dependências e verificação.
> Base: [SPEC.md](../SPEC.md) · [design.md](design.md) · Regras: [constitution.md](constitution.md)
> Tarefas detalhadas: [tasks.md](tasks.md)

---

## 1. Verificação contra a Constitution

| Artigo | Como o plano atende |
|---|---|
| I — Custo zero | Astro estático + Vercel Hobby; nenhuma dependência paga; sem backend. |
| II — Leve antes de bonito | Fase 4 implementa degradação antes de enriquecer animações; Fase 6 mede desempenho. |
| III — Mobile-first | Todas as seções nascem no layout de celular (Fase 3). |
| IV — WhatsApp é o objetivo | Seletor de loja é construído cedo (Fase 2) e reutilizado em todas as seções. |
| V — Sem preços | Schema `.strict()` sem campo de preço (Fase 1). |
| VI — Conteúdo verdadeiro | Dados desconhecidos entram como `PENDENTE:`; checagem antes do deploy (Fase 6). |
| VII — Conteúdo separado | Content Collections desde a Fase 1. |
| VIII — Tipagem estrita | `tsconfig` strict + `astro check` no fluxo. |
| IX — Identidade | Tokens A2 na Fase 1. |
| X — Experimentos isolados | Fase 5 em componente separado com flag. |
| XI — Simplicidade | Uma página, poucas dependências (astro, gsap, lenis). |

## 2. Fases

```
F0 Setup ─► F1 Fundação ─► F2 Contato ─► F3 Seções ─► F4 Motion ─► F6 Qualidade & Deploy
                                              │                         ▲
                                              └──► F5 Experimento ──────┘ (só se aprovado)
```

### Fase 0 — Setup
Criar o projeto Astro com TypeScript estrito, instalar GSAP e Lenis, configurar repositório Git e deploy de pré‑visualização na Vercel (publicar cedo, com página vazia, para validar o custo zero).
**Saída:** URL pública da Vercel com "hello world".

### Fase 1 — Fundação
- Design tokens da paleta A2 e tipografia.
- Layout base (`Base.astro`) com SEO mínimo.
- Schemas de conteúdo (Loja, Produto, Parceiro, Depoimento) e `site.ts`.
- Conteúdo inicial: as três lojas com os dados conhecidos e `PENDENTE:` no resto; imagens provisórias do Instagram.
**Saída:** build passa com validação de schema; página renderiza tokens.

### Fase 2 — Contato (núcleo de conversão)
- Utilitário de link do WhatsApp.
- Componente seletor de loja (modal acessível).
- Botões de WhatsApp e Instagram; botão flutuante.
**Saída:** de qualquer ponto da página é possível abrir o WhatsApp da loja escolhida.

### Fase 3 — Seções (estático, mobile-first)
Construir todas as seções **sem animação**: Header, Hero, Sobre, Destaques, Parceiros, Pagamento & Entrega, Depoimentos, Lojas (com mapa sob demanda), Rodapé.
**Saída:** página completa, legível e funcional sem JavaScript de animação.

### Fase 4 — Motion
- Inicialização Lenis + ScrollTrigger com degradação (reduced motion, telas pequenas).
- Padrões de animação por seção conforme Design §2.2.
**Saída:** experiência de rolagem completa no desktop, versão leve no celular.

### Fase 5 — Experimento X01: montagem em camadas
- Protótipo isolado (colchão ou quarto) atrás de flag.
- Apresentar ao usuário → decisão **DA-4**.
- Se aprovado: integrar entre Destaques e Parceiros. Se reprovado: remover.
**Saída:** decisão registrada em `open-decisions.md`.

### Fase 6 — Qualidade & Deploy
- Otimização de imagens, auditoria Lighthouse (mobile e desktop), testes em celular real.
- Checklist de critérios de aceitação (CA01–CA20).
- Varredura de `PENDENTE:`: nada pendente vai ao ar sem decisão consciente.
- Deploy de produção; instruções de domínio próprio.
**Saída:** site publicado; relatório de aceitação.

### Fase 7 — Nice-to-have (condicional)
- X02 — Feed do Instagram: investigar viabilidade gratuita (**DA-3**). Só implementar se respeitar os Artigos I e II.

## 3. Dependências externas (bloqueios de conteúdo)

| Bloqueio | Afeta | Pode avançar sem? |
|---|---|---|
| DA-5 Endereços/horários/WhatsApps | Lojas, Contato | Sim, com `PENDENTE:` — **bloqueia deploy de produção** |
| DA-6 Assets oficiais | Todas as seções | Sim, com imagens do Instagram |
| DA-10 Parceiros e destaques | Destaques, Parceiros | Sim, com itens de exemplo marcados `PENDENTE:` |
| DA-11 Textos institucionais | Sobre, Pagamento | Sim, com `PENDENTE:` |
| DA-1 Depoimentos | Depoimentos | Sim; seção fica oculta até haver depoimentos reais |
| DA-7 Mensagem do WhatsApp | Contato | Sim, com texto provisório marcado |
| DA-4 Camadas | Fase 5 | — (a decisão sai da própria fase) |

## 4. Riscos

| Risco | Mitigação |
|---|---|
| Animações pesadas travam celulares simples | Degradação desde o início (Fase 4.1), teste em aparelho real, animar só `transform`/`opacity`. |
| Iframe do Google Maps pesar a página | Mapa sob demanda (CA10). |
| Imagens do Instagram com baixa resolução | Tratadas como provisórias (DA-6); layout não depende de tamanho exato. |
| API do Instagram exigir token/conta comercial | X02 é opcional e isolado. |
| Limites do plano gratuito da Vercel | Site estático pequeno, muito abaixo dos limites de uso. |

## 5. Estratégia de validação
- **Por tarefa:** critério de "pronto" definido em [tasks.md](tasks.md).
- **Automática:** `astro check` (tipos), `astro build` (schemas), Lighthouse.
- **Manual:** teste em celular real (Android simples), Chrome/Safari desktop, links de WhatsApp e Instagram de cada loja.
- **Aceitação final:** checklist CA01–CA20 do SPEC.
