# Decisões em aberto e pendências

> **Fonte única das decisões.** Tudo que ainda precisa de dado da loja ou aprovação está na tabela **Em aberto** abaixo.
> O que já foi resolvido e aplicado no site fica arquivado em **Já decididas** para consulta.
> Nada aqui é inventado na implementação: enquanto aberto, usa-se `PENDENTE:` ou o provisório indicado.

---

## Em aberto (só o que ainda falta)

| ID | Tema | O que ainda falta | Provisório hoje no site | Bloqueia | Já resolvido | Data |
|---|---|---|---|---|---|---|
| **DA-19** | Smartphones | Confirmar se **Cerqueira César e Itaí** também vendem smartphones (Avaré confirmado pelo letreiro) e onde citar (a seção Sobre saiu — DA-11, 2026-12-09). | Ainda não citado nos textos. | Textos finais | Decidido que o site **vai mencionar** smartphones (2026-12-04). | |
| **DA-10** | Parceiros e destaques | Lista real das **marcas parceiras** (nome + logo) e confirmação dos **produtos em destaque** (confirmar se "Cama com enxoval" fica). | 2 marcas de exemplo (`PENDENTE:`) e 4 produtos (3 fotos reais + 1 do Instagram). | T091 / produção | Usuário vai enviar as marcas na próxima sessão (2026-12-09, T091). **2026-12-10:** usuário mandou 6 fotos novas da loja para os destaques e pediu para **tirar a seção Parceiros por enquanto** (componente e dados ficam no projeto; testes da seção em `skip`). Destaques agora: 6 fotos novas + Camas e colchões. Fotos usadas **originais** (sem IA: o realce deixou-as estranhas/pixeladas) e o usuário decidiu **não borrar as etiquetas de preço que aparecem nas fotos** (Art. V segue valendo para texto e dados do site). | |
| **DA-6** | Fotos e logo oficiais | **Logo e símbolo originais** (SVG/alta resolução), foto própria da fachada de **Cerqueira César** e foto maior da fachada de **Itaí** (hoje 447 px). | Redesenho vetorial fiel ao logo enviado + fotos provisórias (`src/assets/provisorio/`). | T091 | Fotos reais de Avaré, showroom e 3 produtos já estão no site (2026-12-04). Usuário vai enviar fotos melhores para deixar o site em HD na próxima sessão (2026-12-09, T091). | |
| **DA-13** | Revisão visual e textos | **Na T085:** textos provisórios (Hero, "Experimente antes de levar", frase de descontos), WhatsApp no rodapé, peso da fonte dos títulos e fundo do modo simples. | Textos e visual atuais (T089). | T085 | Ordem das seções aprovada (DA-23); quarto no fim de tarde aprovado (2026-12-08); palavra do quarto 3D no topo e rótulos no celular aprovados (2026-12-09, T088); cards modernos de Lojas com cantos suaves e mapa em modal aprovados (2026-12-09, T089: "de resto está top"); T090 aprovada pelo usuário ("boa", 2026-12-09): colchão centralizado no celular, cama subindo sem atravessar o colchão e **Lojas em fundo claro linho** com cards escuros. | |
| **DA-8** | Domínio próprio *(opcional)* | Decidir se a empresa vai comprar domínio próprio ou usar o link gratuito da Vercel. | Subdomínio gratuito da Vercel. | T065 (só guia) | — | |
| **DA-14** | Cobertura de testes *(técnico)* | Definir se quer meta numérica de cobertura. | Todo critério testável tem teste; sem meta numérica. | — | — | |

---

## Já decididas (arquivo)

| ID | Tema | Decisão | Data |
|---|---|---|---|
| DA-26 | Header no celular ao rolar | Usuário (2026-12-09, comparando mockups): **no topo da página fica o header atual** (barra café + faixa laranja "Entrega e montagem grátis" embaixo); **ao rolar vira a "opção B"**: a faixa some e fica só a pílula de vidro **compacta** (símbolo ~36px, nome ~1rem, botão menor, barra ~3.5rem), sem a pílula ser cortada pela faixa. A troca é **animada** ("faça uma animação"). Desktop (≥ 900px) não muda. Implementação na T093. | 2026-12-09 |
| DA-3 | Feed do Instagram | **Cancelado** pelo usuário ("cancela ela", 2026-12-09): o site não terá feed do Instagram; ficam só os botões do Instagram de cada loja. T070 e T071 canceladas. | 2026-12-09 |
| DA-1 | Depoimentos | 6 avaliações reais 5★ do Google publicadas em `src/content/depoimentos/` (primeiro nome, 5 estrelas, efeito 3D no mouse) + links "Ver avaliações no Google" das 3 lojas. *(Opcional: confirmar a loja das avaliações dos prints 1 e 4 para exibir o nome da cidade.)* | 2026-12-08 |
| DA-11 | Seção "Sobre" | **Seção Sobre removida do site** (pedido do usuário, 2026-12-09) — não há mais texto institucional pendente. Frete e montagem grátis + "sempre tem descontos especiais" seguem na seção Frete; seção Pagamento já tinha saído (2026-12-08). Remoção na T092. | 2026-12-09 |
| DA-25 | Menu do header | Header ganha o item **"Entrega e montagem grátis"** que leva à seção Frete (`#frete`), além de Destaques e Lojas. Implementação na T092. | 2026-12-09 |
| DA-24 | Crédito de autoria no rodapé | Linha discreta "Feito por Felipe Esteves" no rodapé, com link para o LinkedIn https://www.linkedin.com/in/felipe-esteves-c007/ (abre em nova aba). Sem e-mail (evita spam). | 2026-12-09 |
| DA-2 | Instagram de Itaí | `@casamoveisecolchoes.itai`. | 2026-12-04 |
| DA-4 | Montagem em camadas (X01) | Quarto como **cena 3D de abertura** (colchão em camadas incluso); protótipos T050/T053 removidos na T052. | 2026-12-07 |
| DA-5 | Dados das lojas | **Todas as 3 lojas completas** (zero `PENDENTE:` em `src/content/lojas/`): Cerqueira César (`551437141610`, R. Juvenal Coimbra 145), Itaí (`5514998782028`, R. XV de Novembro 964) e Avaré (`5514998912650`, R. Maranhão 1578), todas com Instagram, Google Maps e o mesmo horário (**Segunda a sexta: 9h às 18h · Sábado: 9h às 17h · Domingo: fechado** — confirmado pelo usuário em 2026-12-09). | 2026-12-09 |
| DA-7 | Mensagem do WhatsApp | Mensagem fixa **"Olá! Vim pelo site."** para todas as lojas; produtos são só para ver (sem botão de WhatsApp nos cards). | 2026-12-04 |
| DA-9 | Meta de desempenho | **Lighthouse mobile ≥ 90** aprovado. | 2026-12-03 |
| DA-12 | Instagram principal | `@casamoveisecolchoes` é o perfil da loja de **Cerqueira César**. | 2026-12-04 |
| DA-15 | Contraste sobre laranja | **Texto marrom/café sobre laranja**; branco/linho só sobre marrom/café. | 2026-12-03 |
| DA-16 | Carregamento do mapa | Google Maps **só no clique** em "Ver mapa" (zero requisições antes). | 2026-12-03 |
| DA-17 | Deploy na Vercel | Integração Git na Vercel: `main` = preview; **`producao` = site no ar** (só com "sim" do usuário e sem `PENDENTE` nas lojas). | 2026-12-03 |
| DA-18 | Testes E2E | **Playwright** (Chromium, desktop + celular + reduced-motion). | 2026-12-03 |
| DA-20 | Degradês | Degradês suaves só em tokens (`linho ↔ papel`); seções escuras e cards sólidos (validar na T085). | 2026-12-07 |
| DA-21 | Distribuição de cores | Substituída pela paleta e visual da referência aprovada (DA-22). | 2026-12-07 |
| DA-22 | Visual premium + 3D | Referência em `specs/referencia/` e **Three.js** aprovados (com carga tardia e versão estática para celular fraco / reduzir movimento / sem JS). | 2026-12-07 |
| DA-23 | Seções e ordem | Ordem **Hero → Sobre → Frete → Destaques → Parceiros → Depoimentos → Lojas** aprovada; Pagamento removida; quarto pronto no fim de tarde aprovado. | 2026-12-08 |

## Decididas na entrevista (registro)

| Tema | Decisão |
|---|---|
| Hospedagem | Custo zero, Vercel ou similar. |
| Stack | Astro + TypeScript + GSAP/ScrollTrigger + Lenis (+ Three.js aprovado na DA-22). |
| Paleta | Identidade laranja e marrom (evoluída na referência DA-22). |
| Contato | Botão com escolha da loja → WhatsApp. **Sem formulário.** |
| Produtos | Apenas destaques, **sem preço**. |
| Parceiros | Logo + alguns produtos. |
| Mapa | Embutido somente se não pesar → carregamento sob demanda. |
| Imagens | Pode usar fotos do Instagram como provisórias. |
| Manutenção | Feita pelo desenvolvedor; sem painel admin. |
| Prazo | Sem prazo. |
| Desempenho (DA-9) | Lighthouse mobile ≥ 90 (2026-12-03). |
| Fora do escopo | E-commerce, preços, catálogo completo, painel admin, blog/promoções, analytics. |
