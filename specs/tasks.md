# Tasks — Casa Móveis e Colchões (Landing Page)

> Lista executável derivada do [plan.md](plan.md).
> Formato: `T### [P?] Título` — **[P]** = pode rodar em paralelo com outras [P] da mesma fase.
> Cada tarefa tem: **Dep.** (dependências) · **Arquivos** · **Pronto quando** · **CA** (critérios de aceitação do SPEC).
> Marque `[x]` ao concluir.

---

## Fase 0 — Setup

- [x] **T001 Criar projeto Astro com TypeScript estrito**
  - Dep.: —
  - Arquivos: `package.json`, `astro.config.mjs`, `tsconfig.json`
  - Pronto quando: `npm run dev` sobe; `tsconfig` estende `astro/tsconfigs/strict`; `astro check` sem erros.

- [x] **T002 Instalar dependências de motion**
  - Dep.: T001
  - Arquivos: `package.json`
  - Pronto quando: `gsap` e `lenis` instalados com versões fixas; nenhuma outra dependência de runtime.

- [x] **T003 Repositório Git + CI + deploy de pré-visualização na Vercel**
  - Dep.: T001
  - Arquivos: `.github/workflows/ci.yml`
  - Pronto quando: repositório no GitHub; CI rodando `npm run verify` em push/PR e verde; proteção de branch na `main` exigindo o CI (feito pelo usuário no GitHub); repositório conectado à Vercel pela integração Git com **Production Branch = `producao`** (DA-17, feito pelo usuário no painel da Vercel); URL pública (plano gratuito) servindo a página inicial; nenhum cartão/plano pago envolvido.
  - CA: CA18

## Fase 1 — Fundação

- [x] **T010 [P] Design tokens (paleta A2) e estilos globais**
  - Dep.: T001
  - Arquivos: `src/styles/tokens.css`, `src/styles/global.css`
  - Pronto quando: todos os tokens de design.md §1.2 existem como variáveis CSS; reset/base aplicados; contraste conforme DA-15 (texto marrom sobre laranja; branco só sobre marrom) coberto por teste que calcula a razão a partir de `tokens.css`.
  - CA: CA13

- [x] **T011 [P] Tipografia**
  - Dep.: T001
  - Arquivos: `astro.config.mjs` (API de fontes do Astro, provedor fontsource — sem dependência nova), `src/layouts/Base.astro`, `src/styles/tokens.css`, `src/styles/global.css`, `tests/styles/fonts.test.ts`
  - Pronto quando: Fraunces + Inter auto-hospedadas, `font-display: swap`, subset latino. (Fontes em teste [DA-13] — mostrar ao usuário e trocar se preferir outras.)

- [x] **T012 Layout base + SEO mínimo**
  - Dep.: T010
  - Arquivos: `src/layouts/Base.astro`, `src/pages/index.astro`
  - Pronto quando: `lang="pt-BR"`, title/description com as três cidades, Open Graph, favicon provisório.

- [x] **T013 Schemas de conteúdo**
  - Dep.: T001
  - Arquivos: `src/content.config.ts` (loader `glob()`; **não** `src/content/config.ts`), `tests/content/schemas.test.ts`
  - Pronto quando: coleções `lojas`, `produtos`, `parceiros`, `depoimentos` com schemas Zod conforme design.md §4, em modo estrito; teste automatizado prova que um produto com `preco` é rejeitado pelo schema.
  - CA: CA06

- [x] **T014 Configuração do site**
  - Dep.: T013
  - Arquivos: `src/data/site.ts`
  - Pronto quando: `sobre`, `pagamento`, `servicos`, `whatsappMensagem`, `flags` existentes; valores desconhecidos como `PENDENTE: ...`.

- [x] **T015 Conteúdo inicial das lojas**
  - Dep.: T013
  - Arquivos: `src/content/lojas/{cerqueira-cesar,itai,avare}.json`
  - Pronto quando: três lojas; Instagram de Avaré = `casamoveisecolchoesavare`; demais campos conhecidos preenchidos, o resto `PENDENTE:` (DA-2, DA-5, DA-12).
  - CA: CA02

- [x] **T016 [P] Imagens provisórias**
  - Dep.: T001
  - Arquivos: `src/assets/provisorio/*`
  - Pronto quando: logo, fachadas e alguns produtos tirados dos Instagrams da empresa, nomeados com prefixo `provisorio-` (DA-6).

## Fase 2 — Contato

- [x] **T020 Utilitário de link do WhatsApp**
  - Dep.: T014
  - Arquivos: `src/scripts/whatsapp.ts`
  - Pronto quando: `buildWhatsAppUrl(loja, contexto?)` retorna `https://wa.me/<digitos>?text=<encoded>`; valida que o número tem só dígitos; mensagem vem de `site.whatsappMensagem`.
  - CA: CA03

- [x] **T021 Seletor de loja (modal)**
  - Dep.: T020, T015
  - Arquivos: `src/components/contact/StoreSelector.astro`, `tests/e2e/store-selector.spec.ts` (Playwright — DA-18; instalar `@playwright/test` como dev dependency nesta tarefa e incluir no CI)
  - Pronto quando: lista as três lojas; abre WhatsApp da escolhida em nova aba; foco preso no modal, fecha com Esc e clique fora; no celular aparece como folha inferior.
  - CA: CA03

- [x] **T022 [P] Botões de WhatsApp e Instagram**
  - Dep.: T021
  - Arquivos: `src/components/contact/WhatsAppButton.astro`, `InstagramButton.astro`
  - Pronto quando: botão WhatsApp sem loja definida abre o seletor; com `lojaId` vai direto; botão Instagram abre `instagram.com/<handle>` em nova aba com `rel="noopener"`.
  - CA: CA03, CA04

- [x] **T023 [P] Botão flutuante de WhatsApp**
  - Dep.: T022
  - Arquivos: `src/components/layout/WhatsAppFab.astro`
  - Pronto quando: fixo no canto inferior direito, não cobre conteúdo essencial no celular, abre o seletor.

## Fase 3 — Seções (estático, mobile-first)

- [x] **T030 Header com navegação por âncoras**
  - Dep.: T012
  - Arquivos: `src/components/layout/Header.astro`
  - Pronto quando: menu laranja (A2), links para as seções, menu compacto no celular.

- [x] **T031 [P] Hero**
  - Dep.: T030, T022
  - Pronto quando: logo, chamada, botão WhatsApp, botão "Ver lojas", indicador "role para continuar".
  - CA: CA01

- [x] **T032 [P] Sobre**
  - Dep.: T030, T014
  - Pronto quando: renderiza `site.sobre` (ou `PENDENTE`) + foto.
  - CA: CA01

- [x] **T033 [P] Destaques**
  - Dep.: T030, T013, T016
  - Arquivos: `src/content/produtos/*`, `src/components/sections/Destaques.astro`
  - Pronto quando: lista só produtos da coleção, ordenados, com imagem otimizada, nome e categoria; **sem preço**; sem botão de WhatsApp no card (produtos só para ver — DA-7, revisado em 2026-12-04).
  - CA: CA01, CA05

- [x] **T034 [P] Parceiros**
  - Dep.: T030, T033
  - Arquivos: `src/content/parceiros/*`, `src/components/sections/Parceiros.astro`
  - Pronto quando: logo + ≥ 1 produto por parceiro (DA-10).
  - CA: CA07

- [x] **T035 [P] Pagamento, entrega e montagem**
  - Dep.: T030, T014
  - Pronto quando: cartão, crediário, entrega e montagem exibidos a partir de `site.ts`.
  - CA: CA08

- [x] **T036 [P] Depoimentos**
  - Dep.: T030, T013
  - Pronto quando: renderiza depoimentos com origem; **seção oculta se a coleção estiver vazia** (DA-1).
  - CA: CA01

- [x] **T037 Mapa sob demanda**
  - Dep.: T015
  - Arquivos: `src/components/map/LazyMap.astro`, `src/scripts/lazy-map.ts`
  - Pronto quando: `dist/index.html` não contém `<iframe` nem URL do Google Maps (teste automatizado); iframe só após clique em "Ver mapa" (DA-16); link "Como chegar" funciona sem JS.
  - CA: CA10, CA11

- [x] **T038 Lojas**
  - Dep.: T037, T022
  - Pronto quando: três cards (fundo marrom, cards laranja) com endereço, horário, foto, mapa, WhatsApp direto da loja e Instagram da loja.
  - CA: CA02, CA03, CA04

- [x] **T039 Rodapé + montagem da página**
  - Dep.: T031–T038
  - Arquivos: `src/components/layout/Footer.astro`, `src/pages/index.astro`
  - Pronto quando: todas as seções na ordem do design §2.2; nenhum `<form>` na página; sem rolagem horizontal de 360 a 1920 px.
  - CA: CA01, CA09, CA14

## Fase 4 — Motion

- [x] **T040 Inicialização de motion com degradação**
  - Dep.: T039
  - Arquivos: `src/scripts/motion.ts` (+ carga em `src/layouts/Base.astro`, CSS do Lenis em `src/styles/global.css`, fechamento do menu em `src/scripts/menu.ts`)
  - Pronto quando: Lenis + ScrollTrigger sincronizados; com `prefers-reduced-motion` nada de Lenis/pin; abaixo de um breakpoint móvel, pins/horizontal desativados; página continua legível com JS desligado.
  - CA: CA15

- [x] **T041 [P] Revelação de títulos e entradas em cascata**
  - Dep.: T040
  - Arquivos: `src/scripts/motion.ts` (ou módulo de animações registrado por `registrarAnimacao`), CSS de estado inicial em `src/styles/global.css`
  - Pronto quando: títulos revelam por linha (R2), cards/ícones entram em cascata; foto da Sobre com leve parallax (`data-anim="parallax"`, design §2.2 — incluído em 2026-12-07, não tinha tarefa); usa só `transform`/`opacity`; com reduced-motion ou sem JS tudo visível e parado.
  - CA: CA12

- [x] **T042 [P] Faixa horizontal dos destaques (desktop)**
  - Dep.: T040
  - Pronto quando: no desktop a rolagem vertical move a faixa horizontal (pin); no celular vira lista/carrossel simples.
  - CA: CA12

- [x] **T043 [P] Transições de fundo entre seções**
  - Dep.: T040
  - Pronto quando: fundo transiciona pêssego → creme → marrom ao chegar em Lojas, conforme A2.
  - Nota (2026-12-07, na T044): o palco fixo só mistura pêssego ↔ creme; o marrom entra como "cortina" (a própria `#lojas` tem fundo marrom sólido), porque o palco marrom deixava os títulos marrons da Pagamento invisíveis.
  - CA: CA12, CA13

- [x] **T044 [P] Acabamento visual com degradês (DA-20)**
  - Dep.: T040 (usuário escolheu fazer junto com as animações, 2026-12-04)
  - Arquivos: `src/styles/tokens.css`, componentes de `src/components/**`
  - Pronto quando: degradês **só como tokens** em `tokens.css` (`--cm-degrade-*`, combinando apenas cores da paleta A2) e aplicados de forma suave nos fundos das seções, no Hero e nos destaques laranja (botões/pílulas/cards); texto sobre degradê mantém contraste AA medido no **pior ponto** do degradê (sobre laranja, texto marrom — DA-15); nenhum degradê animado em propriedade que force repintura pesada (sem animar `background`); visual aprovado pelo usuário no preview.
  - CA: CA13, CA21

## Fase 5 — Experimento X01 (montagem em camadas)

- [x] **T050 Protótipo isolado**
  - Dep.: T040
  - Arquivos: `src/components/experiments/LayersBuild.astro`, flag `site.flags.experimentoCamadas`
  - Pronto quando: seção com pin monta 4–6 camadas com contador `01 / 0N` e troca de fundo; com a flag desligada, nada do experimento é carregado.
  - CA: CA20

- [x] **T053 Protótipo 2 — quarto se montando ao longo do site (DA-4)**
  - Dep.: T050
  - Arquivos: `src/components/experiments/QuartoBuild.astro` (+ partes em `experiments/`), `src/scripts/quarto.ts`, flag `site.flags.experimentoQuarto` (`CM_EXPERIMENTO_QUARTO=1`); o protótipo do colchão (T050) fica intacto atrás da flag dele, para comparar.
  - Pronto quando: quarto ilustrado em SVG (cores só por tokens) se enche de móveis conforme a rolagem — vazio (piso, parede, janela) → cama → colchão montando em camadas (reaproveita as 5 da T050) → criado-mudo e luminária → guarda-roupa → tapete e quadro, luminária acende (quarto completo). **Computador (modo completo, ≥ 48rem):** ilustração no palco fixo do fundo, tom sobre tom, avançando um móvel por seção do Hero até Depoimentos (Lojas cobre como cortina); texto de todas as seções mantém AA medido sobre o ponto mais escuro do desenho. **Celular, reduced-motion e sem JS:** nada fixo; seção própria entre Destaques e Parceiros (celular: móveis entram em cascata ao rolar; reduzido/sem JS: quarto completo estático). Só `transform`/`opacity` animados; módulo carregado por `import()` só com a flag. Com a flag desligada, nada do experimento no HTML/CSS/JS.
  - CA: CA20

- [x] **T051 Revisão com o usuário → DA-4**
  - Dep.: T050, T053
  - Pronto quando: usuário aprova/reprova; decisão (e tema: colchão ou quarto) registrada em `open-decisions.md`.
  - Resultado: quarto como cena 3D de abertura (DA-4, DA-22); segue na Fase 8.

- [x] **T052 Remover os protótipos T050/T053**
  - Dep.: T082
  - Pronto quando: `experiments/`, `quarto.ts`, `FundoPalco` (se só servia ao X01) e as flags `experimentoCamadas`/`experimentoQuarto` saem do código e dos testes; `npm run verify` verde.

## Fase 8 — Visual premium (DA-22)

> Alvo visual: `specs/referencia/` (página aprovada pelo usuário em 2026-12-07; abrir `index.html` com servidor local; imagens vêm de `src/assets/`). Portar o **efeito**, não o código: componentes Astro, TS estrito, cores só em `tokens.css`, textos em `site.ts`/`content`. Three.js aprovado (versão fixa), carregado por `import()` só no navegador, nunca na abertura antes do texto do Hero aparecer.

- [x] **T080 Nova paleta, header, botões e footer**
  - Dep.: —
  - Arquivos: `tokens.css`, `global.css`, `Header.astro`, `Footer.astro`, `ui/`
  - Pronto quando: paleta da referência em tokens (contraste AA medido; DA-15 mantida: nada de branco sobre laranja); header com o símbolo da loja, menu só Destaques + Lojas e botão "Fale com a loja"; footer sem slogan e sem logo gigante; botões no novo estilo. Demais seções continuam funcionando com a nova paleta.

- [x] **T081 Destaques, Lojas e demais seções no novo visual**
  - Dep.: T080
  - Pronto quando: Destaques e Lojas como na referência (Lojas: "Visite uma de nossas lojas." + "Escolha a mais perto de você e fale direto com ela pelo WhatsApp."); Sobre, Parceiros, Pagamento e Depoimentos restilizados no mesmo padrão; CA01–CA14 seguem passando.

- [x] **T082 Cena 3D do quarto (abertura)**
  - Dep.: T080
  - Arquivos: `sections/Hero.astro` (ou `QuartoCena.astro`), `src/scripts/quarto-3d.ts`; `three` em `dependencies` (versão fixa)
  - Pronto quando: quarto vazio → cama → colchão em camadas → criado-mudo e luminária → guarda-roupa → tapete e quadro, luz acende, com paleta por etapa e textos por etapa, como na referência; Three.js por `import()`; **sem WebGL, com "reduzir movimento", sem JS ou celular fraco:** imagem estática do quarto pronto + textos, sem pin. Botão do WhatsApp sempre visível.

- [x] **T083 Seção "Frete e montagem grátis"**
  - Dep.: T082
  - Pronto quando: seção entre a abertura e Destaques; maquete 3D (van sai da loja e para em frente à casa, móvel montado com a luminária por último); texto "Frete e montagem grátis" sem condição (DA-11); mesma regra de versão estática da T082; Three.js compartilhado com a T082 (um só carregamento).

- [x] **T086 Pagamento sai; "descontos especiais" no Frete (DA-11, DA-23)**
  - Dep.: T083
  - Pronto quando: seção Pagamento removida (componente, dados de cartão/crediário em `site.ts`, testes que a exigiam — CA01 passa a não listar Pagamento); frase "sempre tem descontos especiais" (texto em `site.ts`) dentro da seção Frete, junto de "Frete e montagem grátis"; CA08 atualizado com teste; nada de preço ou condição; texto sobre laranja em café/marrom (DA-15).
  - CA: CA01, CA08

- [x] **T087 Cortes de texto e hover das fotos dos Destaques**
  - Dep.: T083
  - Prints do usuário (GPU real, desktop): `specs/referencia/prints/2026-12-08-corte-hero-etapa.png` e `2026-12-08-corte-destaques-titulo.png`.
  - Pronto quando: (1) textos das etapas do quarto (ex. "O fim do dia tem outra cor.") não ficam por baixo/cortados pela parede da cena 3D — reservar a coluna do texto ou enquadrar a câmera fora dela, de 1024 a 1920 px de largura; (2) título "Experimente antes de levar." dos Destaques não é coberto pelo primeiro card da faixa horizontal no início da trava; (3) varrer a página em 360, 768, 1024, 1440 e 1920 px procurando outros cortes/sobreposições (e2e com screenshot onde der); (4) fotos dos cards dos Destaques e cards de avaliações/Depoimentos (DA-1) ganham a animação de mouse da referência (`specs/referencia/main.js` ~l.962–990, `[data-tilt]`: inclinação 3D seguindo o ponteiro + leve zoom/realce da foto quando houver), só com `hover: hover` e sem reduced-motion, só `transform`, script em `src/scripts/` (nada de GSAP em componente).

- [x] **T088 Palavra do quarto 3D no topo + seção Lojas em cards arquitetônicos em arco (DA-13)**
  - Dep.: T087
  - Arquivos: `src/styles/tokens.css`, `src/components/sections/Hero.astro`, `src/scripts/quarto-3d.ts`, `src/scripts/quarto-3d-cena.ts`, `src/components/sections/Lojas.astro`, `src/components/map/LazyMap.astro`, `src/scripts/lazy-map.ts`
  - Pronto quando: (1) palavra de fundo das etapas do quarto 3D sobe para o topo da tela (abaixo do header) em tamanho menor e tom suave transparente (via tokens `--cm-quarto-N-palavra` com `transparent`), cabendo inteira no PC e no celular sem ser tampada pela maquete 3D nem passar atrás dos textos das etapas (inclusive nas transições entre etapas); (2) no celular, os rótulos das camadas do colchão (ex. "Espuma de alta resiliência") não são cortados na borda direita da tela; (3) seção `#lojas` modernizada com **3 cards arquitetônicos em arco lado a lado** no desktop (1 coluna no celular), cidade + numeração sobre faixa escura degradê na base da foto (token em `tokens.css`), informações de endereço e horário com ícones limpos, botões e barra de localização alinhados na mesma altura entre os 3 cards; **mapa abre em gaveta sob demanda** dentro do card apenas ao clicar em "Ver mapa" (sem os 3 quadradões beges antes do clique; CA10/CA11 mantidos: zero requisições ao Google antes do clique; "Como chegar" funciona sem JS); sem rolagem horizontal de 360 a 1920 px; contraste AA e DA-15 mantidos.
  - CA: CA02, CA03, CA04, CA10, CA11, CA13, CA14

- [x] **T089 Refazer seção Lojas (bug do mapa esticando vizinhos) e revisar cores (DA-13)**
  - Dep.: T088
  - Arquivos: `src/styles/tokens.css`, `src/components/sections/Lojas.astro`, `src/components/map/LazyMap.astro`, `src/scripts/lazy-map.ts` (+ outras seções se o usuário quiser ajustar a paleta geral)
  - Pronto quando: (1) alinhado com o usuário o que incomoda nas cores (seção `#lojas` ou paleta geral do site) e novas cores aprovadas e aplicadas só via `tokens.css` (contraste AA e DA-15 mantidos); (2) seção `#lojas` refeita mantendo as 3 lojas lado a lado no desktop (visual mais moderno, aprovado pelo usuário) **sem** o bug da T088 onde abrir "Ver mapa" em uma loja estica os outros 2 cards criando um vão vazio enorme (ex.: abrir o mapa em modal/dialog sob demanda, ou layout sem esticar vizinhos); CA02–CA04, CA10–CA11, CA13–CA14 mantidos e `npm run verify` verde.
  - CA: CA02, CA03, CA04, CA10, CA11, CA13, CA14

- [x] **T090 Ajustar colchão 3D no celular, colisão cama×colchão e fundo Lojas × Rodapé (DA-13)**
  - Dep.: T089
  - Prints do usuário (2026-12-09): `specs/referencia/prints/2026-12-09-celular-colchao-alto-hero.jpg`, `2026-12-09-celular-colchao-camadas-distante.jpg`, `2026-12-09-cama-passando-dentro-colchao.png`.
  - Arquivos: `src/scripts/quarto-3d.ts`, `src/scripts/quarto-3d-cena.ts`, `src/components/sections/Lojas.astro`, `src/components/layout/FundoPalco.astro` (+ testes)
  - Pronto quando: (1) no celular, o colchão 3D na abertura (Hero) e na etapa 01 ("Descanso", camadas explodidas) fica centralizado e equilibrado no espaço livre entre o topo/palavra e os textos inferiores, sem ficar colado no alto nem deslocado para a esquerda com um buraco vazio no meio; (2) na transição da etapa 01 ("Descanso") → etapa 02 ("Estrutura"), a cama não passa por dentro do colchão (colchão sobe antes de a base entrar ou pousa em cima dela sem intersecção/clipping 3D); (3) fundo da seção `#lojas` ajustado após escolha do usuário (ex.: fundo claro `--cm-linho` ou laranja vibrante atrás dos 3 cards escuros) para eliminar o bloco marrom escuro duplo entre `#lojas` e `<footer>`, mantendo os 3 cards modernos com cantos suaves e o mapa em modal aprovados; contraste AA, DA-15 e `npm run verify` verdes.
  - CA: CA12, CA13, CA14, CA21

- [ ] **T091 Fotos em HD e marcas parceiras reais (DA-6, DA-10)**
  - Dep.: T090 · **depende de material do usuário** (ele vai enviar na próxima sessão, 2026-12-09)
  - Arquivos: `src/assets/**`, `src/content/produtos/`, `src/content/parceiros/`, `src/content/lojas/` (+ testes)
  - **Feito em 2026-12-10 (branch `feat/fotos-produtos-sem-parceiros`):** 6 fotos da loja nos destaques em cards deitados 16:9; seção Parceiros fora da página por enquanto. Falta: fotos maiores/verticais se o usuário conseguir, fachadas, marcas (quando Parceiros voltar).
  - Pronto quando: fotos novas enviadas pelo usuário (produtos/ambientes/fachadas) substituem as provisórias em alta qualidade, via `<Image>`/`<Picture>` do Astro (nítidas em tela retina, sem pesar: AVIF/WebP + `srcset`); marcas parceiras reais (nome + logo) no lugar dos exemplos `PENDENTE:`; destaques confirmados; usuário vê e aprova; `npm run verify` verde.
  - CA: CA17

- [x] **T092 Remover seção Sobre e pôr "Entrega e montagem grátis" no header (DA-11, DA-25)**
  - Dep.: T090
  - Arquivos: `src/components/sections/Sobre.astro`, `src/pages/index.astro`, `src/data/site.ts` (`navegacao`, textos de Sobre), `src/components/layout/Header.astro` (+ testes que citam `#sobre`/CA01)
  - Pronto quando: seção `#sobre` e seus textos/`PENDENTE` saem da página; menu do header (e rodapé, se usar a mesma lista) tem "Entrega e montagem grátis" levando a `#frete`, cabendo bem no celular; CA01 atualizado; `npm run verify` verde.
  - CA: CA01

- [x] **T093 Header do celular compacto ao rolar (DA-26)**
  - Dep.: T092
  - Arquivos: `src/components/layout/Header.astro`, `src/scripts/header-vidro.ts` (se precisar), `src/styles/tokens.css` (alturas), testes de header
  - Pronto quando: abaixo de 900px, no topo (sem `is-glass`) o header é igual ao atual; com `is-glass` a faixa do frete sai com animação (só `transform`/`opacity`, ≤ ~500ms, respeitando `prefers-reduced-motion`) e a barra encolhe para a pílula compacta; o conteúdo da página **não pula** na troca; a faixa escondida não recebe foco/clique; desktop inalterado; `npm run verify` verde.
  - CA: CA01 (header), DA-15 (texto marrom sobre laranja)

- [x] **T094 Bugs visuais nas cenas 3D do desktop (Frete e Quarto) — achados pelo usuário em 2026-12-10**
  - Dep.: T093 · prints do usuário (Chrome, desktop ~1885 px de largura, modo 3D com GPU real)
  - Arquivos: `src/components/sections/Frete.astro`, `src/scripts/frete-3d*.ts`, `src/components/sections/Hero.astro`, `src/scripts/quarto-3d*.ts` (+ testes)
  - Bugs: (1) **Frete:** o tabuleiro escuro da maquete 3D fica por cima/atrás do texto da esquerda — título "Frete e montagem grátis" escuro sobre o tabuleiro escuro, subtítulo e itens 01 Entrega / 02 Montagem quase invisíveis (texto escuro sobre preto); (2) **Quarto (abertura):** texto da etapa colado/cortado na borda esquerda da tela ("O fim do dia tem outra cor." e o parágrafo perdem as primeiras letras) e a palavra grande da etapa ("Luz") flutua sobre a cena, apagada, no topo.
  - Pronto quando: em desktop com GPU real (1366–1920 px), em todas as etapas das duas cenas, o texto fica inteiro dentro da tela, com margem, e legível (contraste AA; sobre laranja texto marrom — DA-15); a cena 3D não passa por cima do texto; usuário vê e aprova; `npm run verify` verde.
  - CA: CA14, DA-15

- [ ] **T084 Desempenho e celular de verdade**
  - Dep.: T081–T083
  - Pronto quando: Lighthouse mobile ≥ 90 (DA-9) com a cena 3D; testado com emulação de celular fraco e reduced-motion no Playwright; nenhum corte da maquete em 360 px nem em 1440 px.

- [ ] **T085 Revisão visual com o usuário**
  - Dep.: T084
  - Pronto quando: usuário vê o site local e aprova ("é isso") ou pede ajustes.

## Fase 6 — Qualidade & Deploy

- [ ] **T060 [P] Otimização de imagens**
  - Dep.: T039
  - Pronto quando: todas as imagens via `<Image>`/`<Picture>` do Astro, WebP/AVIF, `srcset`, lazy fora da primeira dobra.
  - CA: CA17

- [ ] **T061 [P] SEO completo**
  - Dep.: T039
  - Pronto quando: imagem OG final, dados estruturados por loja (proposta), pré-visualização correta ao colar o link no WhatsApp.

- [ ] **T062 Auditoria de desempenho**
  - Dep.: T060, T043
  - Pronto quando: Lighthouse mobile e desktop registrados; Performance mobile ≥ 90 (DA-9 decidida); teste em celular Android simples real sem travamentos perceptíveis.
  - CA: CA16

- [ ] **T063 Varredura de pendências**
  - Dep.: T039
  - Pronto quando: `grep -r "PENDENTE"` revisado; cada pendência resolvida ou conscientemente aceita pelo usuário antes da produção.

- [ ] **T064 Checklist de aceitação**
  - Dep.: T062, T063
  - Pronto quando: CA01–CA20 verificados e anotados (passou/falhou/n.a.).

- [ ] **T065 Deploy de produção + guia de domínio**
  - Dep.: T064
  - Pronto quando: produção na Vercel; `README.md` com como atualizar conteúdo e como apontar domínio próprio (DA-8).
  - CA: CA18, CA19

## Fase 7 — Nice-to-have (condicional)

- [~] ~~**T070 Investigar feed do Instagram (DA-3)**~~ — **cancelada** (DA-3, 2026-12-09)
  - Dep.: T065
  - Pronto quando: relatório curto: viável sem custo? exige token/conta comercial? impacto em desempenho? Decisão registrada.

- [~] ~~**T071 Implementar feed (somente se T070 aprovar)**~~ — **cancelada** (DA-3, 2026-12-09)
  - Dep.: T070
  - Pronto quando: isolado atrás de `site.flags.feedInstagram`; não carrega nada na abertura da página.

---

## Rastreabilidade CA → Tarefas
| CA | Tarefas |
|---|---|
| CA01 | T031–T036, T039 |
| CA02 | T015, T038 |
| CA03 | T020–T022, T038 |
| CA04 | T022, T038 |
| CA05 | T033 |
| CA06 | T013 |
| CA07 | T034 |
| CA08 | T035 |
| CA09 | T039 |
| CA10, CA11 | T037 |
| CA12 | T041–T043 |
| CA13 | T010, T043, T044 |
| CA14 | T039 |
| CA15 | T040 |
| CA16 | T062 |
| CA17 | T060 |
| CA18 | T003, T065 |
| CA19 | T065 |
| CA20 | T050, T053, T082, T083 |
