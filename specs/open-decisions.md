# Decisões em aberto

> Pontos que ficaram ambíguos ou sem resposta na entrevista. **Nada aqui deve ser inventado na implementação**; enquanto aberto, usar `PENDENTE:` ou o comportamento provisório indicado.
> **Fonte única das decisões.** Ao decidir: preencher **Decisão** e **Data** aqui; só edite SPEC/Design/Tasks se a decisão mudar um requisito, critério ou tarefa (os outros documentos apenas apontam para cá).

| ID | Tema | Contexto | Provisório até decidir | Bloqueia | Decisão | Data |
|---|---|---|---|---|---|---|
| **DA-1** | Origem dos depoimentos | Seção entra no escopo, mas não foi definido se vêm do Google, de comentários do Instagram ou de textos da loja. | Seção oculta se não houver depoimentos reais. | T036 | | |
| **DA-2** | Instagram de Itaí | Usuário ainda não tem o perfil; post de inauguração marca `@casamoveisecolchoes.itai` ("provavelmente deve ser"). | `PENDENTE: confirmar @casamoveisecolchoes.itai` | T015, T038 | **`@casamoveisecolchoes.itai`** — confirmado pelo usuário (enviou https://www.instagram.com/casamoveisecolchoes.itai/). `itai.json` atualizado na T031. | 2026-12-04 |
| **DA-3** | Feed automático do Instagram | "Podemos ver." A API do Instagram exige conta profissional e token; precisa respeitar custo zero e leveza. | Fora da página; investigar em T070. | T070–T071 | | |
| **DA-4** | Montagem em camadas (X01) | "Gostei da ideia, podemos testar." Falta decidir: aprova após protótipo? Tema: colchão (molas, espuma, pillow top, tecido) ou quarto (cama, colchão, criado-mudo…)? | Protótipo atrás de flag desligada. | T050–T052 | | |
| **DA-5** | Dados das lojas | Endereço, horário de funcionamento e número de WhatsApp das três lojas não foram fornecidos. | `PENDENTE:` em cada campo. Fonte indicada pelo usuário para **Avaré** (2026-12-04): ficha da loja no Google (busca "casa moveis e colchoes avare"). A leitura automática foi bloqueada pelo Google — dados ainda não extraídos; nada preenchido. | **Deploy de produção** | Parcial — **Cerqueira César** (usuário enviou ficha do Google + link do Maps, 2026-12-04): endereço R. Juvenal Coimbra, 145 - Centro, Cerqueira César - SP, 18760-039; horário seg–sex 09:00–18:00, sáb 09:00–17:00, dom fechado; WhatsApp (14) 3714-1610 (fixo, usuário confirmou que é WhatsApp) → `551437141610`; Como chegar: https://maps.app.goo.gl/NBThbCU9XS2pXBWM6. **Avaré** (2026-12-04): endereço R. Maranhão, 1578 - Centro, Avaré - SP, 18705-060; WhatsApp (14) 99891-2650 (usuário confirmou) → `5514998912650`; Como chegar: https://maps.app.goo.gl/u5xEfcrFbuC8mKAh7; horário **não informado** no Google → segue PENDENTE. **Itaí** segue toda PENDENTE (usuário: "vai ficar faltando por enquanto"). | 2026-12-04 |
| **DA-6** | Assets oficiais | Logo em arquivo (ideal SVG), fotos de produtos, fachadas e logos de parceiros serão enviados ao longo do processo. | Imagens do Instagram com prefixo `provisorio-`; cores aproximadas da paleta A2. | Ajuste final de cores (T010) | Parcial: o usuário achou as logos enviadas (PNG 167/150 px) "bem estranhas" no site e pediu para melhorar → redesenho vetorial (SVG) fiel ao logo e ao símbolo enviados, ainda `provisorio-`, até chegarem os arquivos originais. Fotos reais (2026-12-04): o usuário mandou 10 fotos próprias (2 fachadas, ambas **de Avaré**, + interior/showroom); fachadas de Cerqueira César e Itaí vêm a seguir. Fotos com etiqueta de preço, placa de carro ou pessoa identificável só entram recortadas. Demais assets seguem em aberto. | 2026-12-04 |
| **DA-7** | Mensagem pré-preenchida do WhatsApp | Texto exato não definido (ex. sugerido na entrevista: "Olá, vim pelo site…"). Também: citar o produto quando o clique vem de um card de produto? | `PENDENTE:` texto genérico marcado. | T020 | **Mensagem fixa "Olá! Vim pelo site."** para todas as lojas, sem citar loja nem produto (usuário: "a ideia é só chamar a loja que a pessoa quer"). **Produtos são só para ver**: os cards de produto não têm botão de WhatsApp (usuário: "os produtos deixar apenas pra ir vendo"); o contexto de produto no link sai do código. | 2026-12-04 |
| **DA-8** | Domínio próprio | "Deixar o domínio se eles quiserem comprar." Empresa ainda não decidiu. | Subdomínio gratuito da Vercel. | T065 (só instruções) | | |
| **DA-9** | Meta numérica de desempenho | Requisito declarado: "leve e moderno, bom pra qualquer celular". Meta Lighthouse ≥ 90 é **proposta**. | Usar ≥ 90 mobile como referência. | T062 | **Lighthouse mobile ≥ 90 — aprovado.** | 2026-12-03 |
| **DA-10** | Parceiros e produtos em destaque | Quais marcas parceiras e quais produtos aparecem não foi definido. | Itens de exemplo marcados `PENDENTE:`. | T033, T034 | | |
| **DA-11** | Textos institucionais | Texto da seção Sobre/história e detalhes de pagamento (cartão, crediário — bio do Instagram está truncada), entrega e montagem. | `PENDENTE:` | T032, T035 | | |
| **DA-12** | Perfil principal do Instagram | `@casamoveisecolchoes` é o perfil geral da empresa ou o da loja de Cerqueira César? | Tratar como perfil geral; botão da loja de Cerqueira César `PENDENTE:`. | T015 | **`@casamoveisecolchoes` é o perfil da loja de Cerqueira César** (usuário: "tudo de cerqueira cesar", com o link do perfil). | 2026-12-04 |
| **DA-13** | Propostas técnicas a validar | Itens marcados **(proposta)** nos documentos: tipografia Fraunces + Inter, ordem das seções, comportamento com "reduzir movimento", dados estruturados de SEO. | Seguir a proposta. | — | Parcial: tipografia e ordem das seções ficam **em teste** — validar visualmente durante as Fases 1 e 3 e ajustar conforme o resultado. Demais itens seguem como proposta. | 2026-12-03 |
| **DA-14** | Cobertura mínima de testes | CLAUDE.md dizia "a definir"; nunca virou decisão. | Todo CA testável tem teste; sem meta numérica. | — | | |
| **DA-15** | Contraste da cor principal | Branco sobre `#E8741A` = 3,0:1 e sobre `#C85A0C` = 4,27:1 (corrigido em 2026-12-03; antes constava 3,7:1) — ambos abaixo de WCAG AA (4,5:1) para texto normal. Afeta o botão de WhatsApp (Art. IV). Opções: escurecer o laranja dos botões; texto marrom sobre laranja; ou só texto grande sobre laranja. | Texto sobre laranja só grande/negrito. | T010, CA21 | **Texto marrom `#3A2318` sobre laranja** (4,84:1 em `#E8741A`; 6,70:1 em `#F59A4A`). Branco só sobre marrom (14,65:1). O laranja da marca não muda. | 2026-12-03 |
| **DA-16** | Quando o mapa carrega | SPEC aceita "clique **ou** seção visível". Carregar por visibilidade instala cookies do Google sem ação do visitante (LGPD) e gasta dados no celular. | Só no clique. | T037 | **Só no clique** ("Ver mapa"). Nada do Google é carregado sem ação do visitante. | 2026-12-03 |
| **DA-17** | Como gerar o deploy | Integração Git da Vercel (preview automático por branch/PR, produção ao entrar na `main`) **ou** CLI `npx vercel deploy` pelo agente. | — | T003 | **Integração Git da Vercel, com produção na branch `producao`** (revisado no mesmo dia: antes era `main`). `main` = preview; publicar = fast-forward de `main` para `producao`, só com "sim" do usuário; a Vercel pula o build de `producao` sem dados das lojas ou com PENDENTE neles (`ignoreCommand` no `vercel.json`), e o CI avisa. Agente `deploy` removido. | 2026-12-03 |
| **DA-18** | Ferramenta de teste E2E | CA03 (clique → seletor → WhatsApp) precisa de navegador; Vitest em node não clica. | — | T021 | **Playwright** (dev dependency; Chromium; emula celular e reduced motion). Instalar na T021. | 2026-12-03 |
| **DA-19** | Venda de smartphones | O letreiro atual da loja de Avaré diz "Casa Móveis – Colchões e Smartphones". O site deve mencionar? | — | T032, T035, T038 (textos) | **Sim, mencionar** que a loja também vende smartphones. Confirmado para Avaré (letreiro); se as outras lojas também vendem, ainda não foi dito. Onde e como entra no texto fica para quando o usuário mandar os textos (DA-11). | 2026-12-04 |

## Decididas na entrevista (registro)

| Tema | Decisão |
|---|---|
| Hospedagem | Custo zero, Vercel ou similar. |
| Stack | Astro + TypeScript + GSAP/ScrollTrigger + Lenis. |
| Paleta | A2 — laranja dominante. |
| Contato | Botão com escolha da loja → WhatsApp. **Sem formulário.** |
| Produtos | Apenas destaques, **sem preço**. |
| Parceiros | Logo + alguns produtos. |
| Mapa | Embutido somente se não pesar → carregamento sob demanda. |
| Imagens | Pode usar fotos do Instagram como provisórias. |
| Manutenção | Feita pelo desenvolvedor; sem painel admin. |
| Prazo | Sem prazo. |
| Desempenho (DA-9) | Lighthouse mobile ≥ 90 (2026-12-03). |
| Fora do escopo | E-commerce, preços, catálogo completo, painel admin, blog/promoções, analytics. |
