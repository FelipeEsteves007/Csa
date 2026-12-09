# Design — Casa Móveis e Colchões (Landing Page)

> Como o sistema será construído: identidade visual, experiência de rolagem, arquitetura e modelo de dados.
> Base: [SPEC.md](../SPEC.md) · Regras: [constitution.md](constitution.md)
> **(proposta)** = recomendação técnica a validar. **[DA-n]** = depende de decisão em aberto.

---

## 1. Identidade visual

### 1.1 Referência da marca (observada no Instagram)
- **Logo:** casa com telhado em traço, contendo abajur, sofá e mesinha; texto "CASA MÓVEIS e colchões".
- **Cores da marca:** laranja vibrante (fachadas, uniformes, ícones dos destaques do Instagram) e marrom‑chocolate (letreiro das fachadas), com texto branco.
- **Categorias usadas no Instagram:** Cozinha, Painéis, Poltronas, Penteadeiras, Roupeiros, Mesas, Estofados (lista não exaustiva).

### 1.2 Paleta escolhida — A2 "laranja dominante"
Valores aproximados extraídos das imagens do Instagram; ajustar quando chegar o logo oficial **[DA-6]**.

| Token | Hex | Uso |
|---|---|---|
| `--cm-creme` | `#F7F0E6` | Fundo de seções neutras |
| `--cm-pessego` | `#FCE3CB` | Fundo base / hero |
| `--cm-laranja-claro` | `#F59A4A` | Superfícies secundárias, hovers |
| `--cm-laranja` | `#E8741A` | **Cor principal**: menu, cards, botões de WhatsApp |
| `--cm-laranja-queimado` | `#C85A0C` | Rótulos/eyebrows, ênfases, estados ativos |
| `--cm-marrom` | `#3A2318` | Texto principal, seção de lojas, botões secundários |
| `--cm-branco` | `#FFFFFF` | Texto sobre laranja/marrom |

> **Substituído pela Fase 8 (DA-22, 2026-12-07; atualizado na T089, 2026-12-09):** a aplicação abaixo é a do mockup A2. Hoje vale a página de referência aprovada (`specs/referencia/`) com o ajuste das Lojas (T089): header/footer café, Destaques em cacau com texto linho, Lojas em linho com título café e cards em café com detalhes laranja (T090), Depoimentos em papel, Parceiros em linho com cards papel; laranja em pílulas/destaques com texto marrom/café (DA-15 mantida).

Aplicação (conforme mockup A2 aprovado — histórico):
- Menu superior em laranja com **texto marrom** (DA-15).
- Hero em pêssego, título marrom com destaque em laranja.
- Botão principal (WhatsApp) laranja com **texto marrom**; secundário marrom com texto branco.
- Cards de produto em laranja com texto marrom.
- Seção de lojas em fundo marrom com cards laranja.

> **Contraste (DA-15, decidida):** sobre laranja o texto é sempre **marrom `#3A2318`** (4,84:1 em `#E8741A`, 6,70:1 em `#F59A4A`); branco só sobre marrom (14,65:1). Branco sobre laranja (3,0:1) é proibido.

### 1.3 Tipografia (proposta — em teste, ver DA-13)
Usada nos mockups e sujeita a validação:
- **Títulos:** Fraunces (serifada, com itálico para palavras de destaque — estilo da referência 3).
- **Texto/UI:** Inter.
- **Rótulos técnicos** ("01 / 05 — LOJAS"): monoespaçada do sistema.
- Fontes auto‑hospedadas e com `font-display: swap` para não bloquear a renderização.

### 1.4 Elementos recorrentes
- **Eyebrow numerado:** `01 / 0N — NOME DA SEÇÃO` (padrão das referências 1 e 3).
- **Indicador "role para continuar"** na primeira dobra (referência 1).
- **Botões em pílula** (cantos totalmente arredondados).
- **Botão flutuante de WhatsApp** fixo no canto inferior direito.

---

## 2. Experiência de rolagem

### 2.1 Referências analisadas (vídeos do usuário)
| Ref. | Estilo | Padrões aproveitáveis |
|---|---|---|
| **R1 — Oryzo** | Escuro, quente | Seções em tela cheia; tipografia gigante; imagens que se abrem e deslizam na horizontal; indicador "scroll to continue". |
| **R2 — Hyperiux** | Preto + laranja | Título revelado linha a linha; cards entrando em cascata; FAQ em acordeão; fundo com brilho. |
| **R3 — Ember & Crumb** | Bege/marrom, serifada | **Produto montado em camadas pela rolagem**; contador "01 / 06"; cor de fundo muda a cada etapa; seta de navegação entre variações. |

A adaptação para loja de móveis usa a **base clara/acolhedora de R3** com a **paleta A2**, e empresta padrões de movimento de R1 e R2.

### 2.2 Estrutura da página e animações por seção
Ordem das seções **(proposta — em teste, ver DA-13)**:

| # | Seção | Animação | Referência |
|---|---|---|---|
| 01 | **Hero** | Título revelado linha a linha; logo e botões entram em sequência; indicador "role para continuar". | R2, R1 |
| 02 | ~~**Sobre**~~ — **removida (DA-11, 2026-12-09, T092)**. | — |
| 03 | **Destaques** | Faixa horizontal de produtos guiada pela rolagem vertical (pin + scroll horizontal) no desktop; no celular, cards em cascata ou carrossel com arraste. | R1 |
| 03b | **Montagem em camadas** *(experimento X01)* | Seção fixa (pin) onde um colchão — ou quarto — é montado camada por camada; contador `01 / 0N`; fundo muda de tom a cada camada. **[DA-4]** Protótipo 2 (T053): quarto que se enche de móveis ao longo do site (fundo, no computador) / seção própria (celular). | R3 |
| 04 | **Parceiros** | Logos entram em cascata; ao focar um parceiro, seus produtos aparecem. | R2 |
| 05 | ~~**Pagamento, entrega e montagem**~~ — **removida (T086, DA-11, 2026-12-08)**: "frete e montagem grátis" + "sempre tem descontos especiais" ficam na seção Frete (T083). | — |
| 06 | **Depoimentos** | Cards em cascata ou carrossel. **[DA-1]** | R2 |
| 07 | **Lojas** | Fundo claro linho (T090, DA-13; antes cacau na T089) com detalhes em laranja; três cards modernos lado a lado em café com cantos arredondados suaves (sem arco), foto da fachada no topo com cidade sobre véu escuro, infos com ícones, botões alinhados na mesma altura e mapa abrindo em modal (`<dialog>`) sob demanda ao clicar em "Ver mapa" (sem esticar cards vizinhos). | R1, R3 |
| — | **Rodapé** | Estático. | — |

### 2.3 Regras de movimento
- Rolagem suave com **Lenis**, sincronizada com **GSAP ScrollTrigger**.
- Animar apenas `transform` e `opacity` (evitar animar propriedades que forçam relayout).
- **Degradação**:
  - `prefers-reduced-motion: reduce` → sem Lenis, sem pin, conteúdo aparece com fade simples ou estático **(proposta)**.
  - Celular / tela pequena → pins e scroll horizontal substituídos por layout vertical com animações de entrada simples.
- Conteúdo **visível e legível sem JavaScript** (animações são aprimoramento, não requisito para ler a página).

---

## 3. Arquitetura

### 3.1 Visão geral
```
Arquivos de conteúdo (JSON)  ──►  Content Collections (schema Zod)  ──►  Componentes Astro (HTML estático)
                                                                         │
                                                         ilhas de script (TS) mínimas:
                                                         • motion (GSAP/Lenis)
                                                         • seletor de loja (WhatsApp)
                                                         • mapa sob demanda
                                                                         │
                                                        Build estático ──► Vercel (gratuito)
```
- Página única (`/`), gerada estaticamente.
- JavaScript só onde há interação: motion, seletor de loja, mapa, experimento.

### 3.2 Estrutura de diretórios
Canônica no [CLAUDE.md](../CLAUDE.md#estrutura-de-pastas-canônica) (não duplicar aqui). Pontos de design:
- Schemas em `src/content.config.ts` com loader `glob()` — o antigo `src/content/config.ts` é rejeitado pelo Astro 7 (`LegacyContentConfigError`).
- `public/` só contém o que deve ser publicado.

### 3.3 Módulos × componentes
| Módulo (SPEC) | Implementação |
|---|---|
| M01 Conteúdo | `src/content/**`, `src/data/site.ts` |
| M02 Layout & Navegação | `layouts/Base.astro`, `components/layout/*` |
| M03 Seções | `components/sections/*` |
| M04 Contato | `components/contact/*`, `scripts/whatsapp.ts` |
| M05 Mapa | `components/map/LazyMap.astro`, `components/map/MapModal.astro`, `scripts/lazy-map.ts` |
| M06 Motion | `scripts/motion.ts` + atributos `data-anim` nos componentes |
| M07 Experimento | Encerrado (T052): virou a cena 3D do Hero (`sections/Hero.astro` + `scripts/quarto-3d*.ts`) |
| M08 Design System | `styles/tokens.css`, `components/ui/*` |
| M09 SEO | `layouts/Base.astro` |
| M10 Build & Deploy | `astro.config.mjs`, projeto Vercel |

---

## 4. Modelo de dados

> Campos marcados `PENDENTE` podem existir com valor explícito de pendência até a empresa fornecer o dado (Constitution, Art. VI).

### 4.1 Loja
```ts
type Loja = {
  id: 'cerqueira-cesar' | 'itai' | 'avare';
  cidade: string;                 // "Cerqueira César"
  nome: string;                   // "Casa Móveis e Colchões Avaré"
  endereco: string;               // [DA-5]
  horario: string[];              // ex.: ["Seg–Sex 8h–18h", ...] [DA-5]
  whatsapp: string;               // formato internacional, só dígitos: "55DDDNUMERO" [DA-5]
  instagram: string;              // handle sem @  (itai: [DA-2])
  fotoFachada: ImageRef;
  mapa: { linkComoChegar: string; embedUrl?: string };
  ordem: number;
};
```
Perfis conhecidos: `casamoveisecolchoes` (perfil principal — se é o da loja de Cerqueira César: **[DA-12]**), `casamoveisecolchoesavare` (Avaré), `casamoveisecolchoes.itai` (Itaí, a confirmar **[DA-2]**).

### 4.2 Produto em destaque
```ts
type Produto = {
  id: string;
  nome: string;
  categoria: 'Colchões' | 'Estofados' | 'Poltronas' | 'Roupeiros' | 'Penteadeiras'
           | 'Mesas' | 'Cozinha' | 'Painéis' | string;   // lista final [DA-10]
  imagem: ImageRef;
  descricaoCurta?: string;
  parceiroId?: string;            // vínculo opcional com marca
  ordem: number;
};
// Schema em modo .strict(): qualquer campo não declarado (ex.: "preco") quebra o build.
```

### 4.3 Parceiro
```ts
type Parceiro = {
  id: string;
  nome: string;
  logo: ImageRef;
  produtos: string[];             // ids de Produto (≥ 1)
  ordem: number;
};
```

### 4.4 Depoimento
```ts
type Depoimento = {
  id: string;
  autor: string;
  cidade?: string;
  texto: string;
  origem: 'google' | 'instagram' | 'loja';   // [DA-1]
  lojaId?: Loja['id'];
};
```

### 4.5 Configuração do site (`site.ts`)
```ts
type Site = {
  sobre: string;                         // [DA-11]
  // pagamento: removido na T086 (DA-11): cartão/crediário não aparecem; "descontos especiais" fica em freteSecao
  servicos: string[];                    // ["Entrega", "Montagem"] [DA-11]
  whatsappMensagem: (loja: Loja) => string;   // [DA-7]
  linktree?: string;                     // "linktr.ee/casamoveiscolchoes" (observado)
  flags: { feedInstagram: boolean };  // flags dos protótipos X01 removidas na T052
};
```

---

## 5. Fluxos

### 5.1 Contato pelo WhatsApp (F09)
1. Usuário clica em qualquer botão "Chamar no WhatsApp" (hero, flutuante, cards de loja).
2. Abre o **seletor de loja** (modal/folha inferior no celular) com as três lojas.
3. Usuário escolhe a loja.
4. Abre `https://wa.me/<whatsapp>?text=<mensagem codificada>` em nova aba.
- Se o botão estiver **dentro de um card de loja**, pula o seletor e usa aquela loja.
- Cards de produto **não** têm botão de WhatsApp: produtos são só para ver; a mensagem é fixa e não cita produto ([DA-7]).
- Seletor acessível: foco preso no modal, fecha com Esc e clique fora.

### 5.2 Mapa sob demanda (F04)
1. Cada card de loja mostra botão "Ver mapa" (visível com JS) e link "Como chegar" (funciona sem JS).
2. O iframe do Google Maps só é inserido dentro do modal (`<dialog id="mapa-loja">`) ao clicar em "Ver mapa" (**DA-16**, decidida: nada do Google sem ação do visitante; sem esticar os cards vizinhos).
3. Modal acessível: foco vai para o modal, fecha com Esc, botão Fechar ou clique fora, devolve foco ao botão que abriu e pausa o Lenis enquanto aberto.
4. Sem JavaScript: o link "Como chegar" continua funcionando.

---

## 6. Desempenho (estratégia)
- Site 100% estático; HTML pronto no build.
- Imagens via pipeline do Astro: WebP/AVIF, `srcset` responsivo, `loading="lazy"` fora da primeira dobra.
- GSAP/Lenis carregados como módulo, sem bloquear a renderização.
- Fontes auto‑hospedadas, subset latino.
- Nenhum script de terceiros na abertura (sem analytics, sem mapa, sem widgets).

## 7. SEO e compartilhamento
- `<title>` e `meta description` com o nome da empresa e as três cidades.
- Open Graph com imagem da marca (aparece na pré‑visualização ao compartilhar o link no WhatsApp).
- Dados estruturados `LocalBusiness`/`FurnitureStore` por loja **(proposta)**.
- `lang="pt-BR"`.

## 8. Questões de design ligadas a decisões em aberto
Ver [open-decisions.md](open-decisions.md): DA-1, DA-4, DA-6, DA-7, DA-10, DA-11, DA-15, DA-16.
