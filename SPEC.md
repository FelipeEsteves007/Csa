# SPEC.md — Landing Page Casa Móveis e Colchões

> **Status:** v1.0 — gerado a partir da entrevista de requisitos (2026-12-03)
> **Documentos relacionados:** [Constitution](specs/constitution.md) · [Design](specs/design.md) · [Plan](specs/plan.md) · [Tasks](specs/tasks.md) · [Implement](specs/implement.md) · [Decisões em aberto](specs/open-decisions.md)
>
> Convenção: itens marcados com **(proposta)** são recomendações técnicas feitas durante a entrevista para atender a um requisito declarado, e precisam ser validadas. Itens marcados com **[DA-n]** dependem de uma decisão em aberto.

---

## Problema

A **Casa Móveis e Colchões** é uma loja de móveis e colchões com unidades em **Cerqueira César**, **Itaí** e **Avaré** (SP). Hoje a presença digital da empresa é feita pelo Instagram (um perfil por loja) e por um link do Linktree. Não existe um site que:

- apresente a empresa e as três lojas em um só lugar;
- mostre produtos em destaque e as marcas parceiras;
- leve o cliente direto ao **WhatsApp** ou ao **Instagram** da loja que ele quer.

O objetivo é criar uma **landing page bonita, moderna e interativa** (animações que surgem conforme a rolagem), **sem custo de hospedagem**, que a empresa possa receber pronta e, se quiser, apontar para um domínio próprio.

## Usuários

| Usuário | Descrição | Necessidade principal |
|---|---|---|
| **Cliente da região** | Moradores de Cerqueira César, Itaí, Avaré e arredores. Acessam por celular e por computador, vindos de vários canais. | Conhecer a loja, ver produtos, achar a loja mais próxima e falar com ela pelo WhatsApp. |
| **Mantenedor (desenvolvedor)** | O próprio autor do projeto. A loja não edita o site. | Atualizar produtos, parceiros, lojas e textos de forma simples quando a empresa pedir. |

## Funcionalidades

### Essenciais

| ID | Funcionalidade | Detalhe |
|---|---|---|
| F01 | **Hero / abertura** | Primeira dobra com logo, chamada principal e botão de WhatsApp. |
| F02 | ~~**Sobre a empresa**~~ | **Removida (DA-11, 2026-12-09).** |
| F03 | **Lojas** | Uma entrada por loja (Cerqueira César, Itaí, Avaré) com: endereço, horário de funcionamento, foto da fachada, mapa, botão de WhatsApp e botão de Instagram **próprios de cada loja**. |
| F04 | **Mapa leve** | Google Maps embutido **somente se não pesar a página**: carregamento **só no clique** em "Ver mapa" (DA-16), com imagem/placeholder até lá, além de link "Como chegar". |
| F05 | **Vitrine de destaques** | Seleção de **alguns** produtos (não catálogo completo), com foto, nome e categoria. **Sem preço.** Os produtos aparecem com animação ao rolar. |
| F06 | **Parceiros** | Marcas/fabricantes revendidas: logo + alguns produtos de cada marca. |
| F07 | **Depoimentos de clientes** | Seção de depoimentos. Origem do conteúdo: **[DA-1]**. |
| F08 | **Frete, montagem e descontos** | Frete e montagem grátis (sem condição) e "sempre tem descontos especiais"; cartão/crediário não aparecem (DA-11, 2026-12-08). |
| F09 | **Contato via WhatsApp com escolha de loja** | Todo botão "Chamar no WhatsApp" abre um seletor com as três lojas; ao escolher, abre o WhatsApp daquela loja com **mensagem pré-preenchida**. Texto da mensagem: **[DA-7]**. **Não existe formulário de contato.** |
| F10 | **Links de Instagram** | Botões para o Instagram de cada loja. |
| F11 | **Experiência de rolagem animada** | Seções que se revelam com animação conforme a rolagem, inspiradas nos vídeos de referência (ver [Design](specs/design.md)), adaptadas a uma loja de móveis. |
| F12 | **Responsivo** | Funciona bem em qualquer celular (inclusive modelos simples) e em desktop. |

### Experimentais / Nice-to-have

| ID | Item | Situação |
|---|---|---|
| X01 | **Montagem em camadas** — um colchão (ou um quarto) que se monta camada por camada conforme a rolagem, inspirado no vídeo de referência 3. | Aprovado **para teste**. Entra no site só se o protótipo for aprovado **[DA-4]**. |
| X02 | **Integração automática com o feed do Instagram.** | **Cancelado** pelo usuário em 2026-12-09 **[DA-3]** — ficam só os botões do Instagram das lojas. |

### Fora do escopo

- Carrinho / compra online (e-commerce).
- **Preços** dos produtos.
- Catálogo completo de produtos (apenas destaques).
- Painel administrativo para a loja editar o conteúdo sozinha.
- Blog, novidades ou página de promoções.
- Google Analytics ou qualquer contador de visitas.
- Formulário de contato (substituído pelo botão de WhatsApp com escolha de loja).
- Qualquer serviço pago (hospedagem, CMS, banco de dados, etc.).

## Módulos

| Módulo | Responsabilidade |
|---|---|
| **M01 · Conteúdo (Content Layer)** | Fonte única de dados tipados (lojas, produtos em destaque, parceiros, depoimentos, textos institucionais). Valida o schema em build e **proíbe campo de preço**. |
| **M02 · Layout & Navegação** | Estrutura da página, cabeçalho com menu (âncoras para as seções), rodapé, botão flutuante de WhatsApp. |
| **M03 · Seções** | Componentes de cada seção: Hero, Frete e montagem, Destaques, Parceiros, Depoimentos, Lojas (Sobre e Pagamento saíram — DA-11). |
| **M04 · Contato (WhatsApp/Instagram)** | Seletor de loja, montagem do link `wa.me` com mensagem pré-preenchida, links de Instagram. |
| **M05 · Mapa** | Mapa de cada loja com carregamento sob demanda + link "Como chegar". |
| **M06 · Motion (Animações)** | Rolagem suave e animações guiadas por rolagem (revelação de títulos, entrada em cascata, faixa horizontal, troca de cor de fundo por seção). Respeita dispositivos fracos. |
| **M07 · Experimento de Camadas** | Protótipo isolado da montagem em camadas (X01). **Encerrado:** aprovado como cena 3D do quarto na abertura (DA-4, T082); protótipos removidos na T052. |
| **M08 · Design System** | Tokens de cor (paleta A2), tipografia, espaçamentos e componentes base (botões, cards). |
| **M09 · SEO & Metadados** | Título, descrição, Open Graph (pré-visualização ao compartilhar no WhatsApp), favicon. |
| **M10 · Build & Deploy** | Build estático e publicação na Vercel (plano gratuito); domínio próprio opcional **[DA-8]**. |

## Stack

| Camada | Escolha |
|---|---|
| Framework | **Astro** (geração de site estático) |
| Linguagem | **TypeScript** |
| Animação | **GSAP + ScrollTrigger** |
| Rolagem suave | **Lenis** |
| Dados | Arquivos de conteúdo versionados no repositório, com schema tipado (Astro Content Collections / Zod) **(proposta)** |
| Hospedagem | **Vercel** (plano gratuito) ou equivalente sem custo |
| Domínio | Subdomínio gratuito da Vercel; domínio próprio se a empresa comprar **[DA-8]** |

## Constraints técnicas

1. **Custo zero** de operação: hospedagem gratuita, nenhum serviço pago, nenhum backend próprio.
2. **Site estático**: sem servidor, sem banco de dados, sem formulário.
3. **Leve e moderno**: deve carregar e animar bem em **qualquer celular**, inclusive modelos simples, e em desktop.
4. **Mapa só se não pesar**: nenhum iframe de mapa carregado na abertura da página.
5. **Sem preços** em nenhum lugar do site nem nos dados.
6. **Manutenção pelo desenvolvedor**: atualizar conteúdo = editar arquivos de dados e publicar.
7. **Imagens provisórias do Instagram** podem ser usadas até a chegada do material oficial **[DA-6]**.
8. **Identidade visual**: cores da marca laranja e marrom; paleta escolhida **A2 — laranja dominante** (ver Design).
9. **Sem prazo** definido.

## Critérios de aceitação

### Conteúdo e funcionalidades
- **CA01** — A página exibe as seções: Hero, Frete e montagem, Destaques, Parceiros, Depoimentos e Lojas (Pagamento saiu em 2026-12-08 e Sobre em 2026-12-09 — DA-11).
- **CA02** — Existem exatamente três lojas cadastradas (Cerqueira César, Itaí, Avaré), cada uma com endereço, horário, foto, mapa, WhatsApp e Instagram próprios. Campos ainda não fornecidos aparecem como pendência no conteúdo, nunca como dado inventado.
- **CA03** — Dado um visitante que clica em qualquer botão "Chamar no WhatsApp", quando ele escolhe uma loja, então abre-se em nova aba `https://wa.me/<whatsapp daquela loja>?text=<mensagem codificada>`, com o número da loja escolhida (só dígitos, com 55) e a mensagem de `site.whatsappMensagem`.
- **CA04** — Cada botão de Instagram abre o perfil correto da respectiva loja em nova aba.
- **CA05** — A vitrine mostra apenas produtos marcados como destaque; nenhum preço aparece na página.
- **CA06** — O schema de produto **rejeita** um campo de preço (o build falha se alguém adicionar).
- **CA07** — Cada parceiro exibe seu logo e ao menos um produto associado.
- **CA08** — A página menciona frete e montagem grátis e descontos especiais, sem condição e sem citar cartão/crediário (DA-11).
- **CA09** — Não existe nenhum formulário de contato na página.

### Mapa
- **CA10** — Ao abrir a página, nenhuma requisição ao Google Maps é feita; o mapa carrega somente após o clique do usuário em "Ver mapa" (DA-16).
- **CA11** — Cada loja tem link "Como chegar" funcional mesmo sem o mapa carregado.

### Experiência e visual
- **CA12** — Cada seção listada no Design §2.2 tem a animação indicada lá, declarada por atributo `data-anim` e executada por `motion.ts`; animações usam só `transform`/`opacity`.
- **CA13** — As cores usadas correspondem aos tokens da paleta A2.
- **CA14** — Layout funcional sem rolagem horizontal indesejada em larguras de 360 px até 1920 px.
- **CA15** — Com `prefers-reduced-motion: reduce`, o Lenis não é iniciado, nenhuma seção usa pin nem rolagem horizontal, e todo o conteúdo fica visível **(proposta)**.

### Desempenho
- **CA16** — Lighthouse (mobile) com Performance ≥ 90 (decidido em 2026-12-03).
- **CA17** — Imagens servidas em formato otimizado (WebP/AVIF) e com carregamento preguiçoso fora da primeira dobra.

### Deploy
- **CA18** — O site é publicado na Vercel (ou equivalente) sem nenhum custo e acessível por uma URL pública.
- **CA19** — O site pode receber um domínio próprio sem alteração de código.

### Acessibilidade (DA-15)
- **CA21** — Texto e botões atendem contraste WCAG 2.1 AA (4,5:1 texto normal; 3:1 texto grande ≥ 24 px ou ≥ 18,5 px negrito).
- **CA22** — Tudo é operável por teclado (inclusive o seletor de loja), com foco visível.

### Experimento X01
- **CA20** — O protótipo de montagem em camadas roda isolado, pode ser desligado por configuração, e é apresentado para aprovação antes de ir para a página final. *(Cumprido nas T050/T053/T051; protótipos removidos na T052.)*

---

## Decisões em aberto

Fonte única: [specs/open-decisions.md](specs/open-decisions.md). Itens marcados **[DA-n]** neste documento dependem delas.
