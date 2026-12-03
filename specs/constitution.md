# Constitution — Casa Móveis e Colchões (Landing Page)

> Princípios inegociáveis do projeto. Toda decisão de Design, Plan, Tasks e Implement deve respeitá-los.
> Se uma tarefa entrar em conflito com um artigo, **a Constitution prevalece** e o conflito vira uma decisão em aberto.
> Alterações exigem registro no Histórico ao final.

---

## Artigo I — Custo zero
O site deve operar **sem nenhum custo** para a empresa ou para o desenvolvedor.
- Hospedagem gratuita (Vercel ou equivalente).
- Nenhum serviço pago, nenhum backend, nenhum banco de dados.
- Bibliotecas apenas com licença que permita uso comercial gratuito.
- O único custo opcional é o domínio próprio, por decisão da empresa.

## Artigo II — Leve antes de bonito
O site precisa ser **bonito e interativo**, mas nunca à custa de funcionar mal em um **celular simples**.
- Toda animação deve ter um caminho degradado (menos efeitos) em dispositivos fracos ou com "reduzir movimento".
- Nada pesado é carregado na abertura (mapas, vídeos, bibliotecas que não são usadas na primeira dobra).
- Imagens sempre otimizadas.

## Artigo III — Mobile-first
O layout é projetado primeiro para celular e depois ampliado para desktop. Nenhuma funcionalidade pode existir só no desktop.

## Artigo IV — O WhatsApp é o objetivo de conversão
O propósito final da página é levar o visitante a **falar com a loja certa pelo WhatsApp**.
- Todo botão de WhatsApp leva à escolha da loja.
- Cada loja tem seu próprio WhatsApp e Instagram.
- Não há formulário de contato.

## Artigo V — Sem preços, sem e-commerce
Nenhum preço aparece no site ou nos dados. Não há carrinho, checkout ou catálogo completo. A vitrine mostra apenas destaques.

## Artigo VI — Conteúdo verdadeiro
Nenhuma informação da empresa é inventada.
- Endereços, horários, telefones, depoimentos, parceiros e textos vêm da empresa ou de fontes públicas da própria empresa (Instagram).
- Enquanto o dado não existir, usa-se um **marcador de pendência explícito** (ex.: `PENDENTE: horário de Itaí`), nunca um valor plausível falso.
- Depoimentos só com origem identificada.

## Artigo VII — Conteúdo separado do código
Todo conteúdo editável (lojas, produtos, parceiros, depoimentos, textos) vive em **arquivos de dados tipados**, não espalhado em componentes. Atualizar conteúdo não deve exigir mexer em lógica.

## Artigo VIII — Tipagem estrita
O projeto usa **TypeScript em modo estrito**. Os dados de conteúdo são validados por schema no build: dado inválido ou faltante quebra o build, não a página em produção.

## Artigo IX — Identidade da marca
As cores são as da marca (laranja e marrom), aplicadas pela **paleta A2 — laranja dominante** definida no Design. O logo oficial é usado sem alterações.

## Artigo X — Experimentos isolados
Funcionalidades experimentais (ex.: montagem em camadas, feed do Instagram) são desenvolvidas de forma **isolada e desligável**. Só entram na página final após aprovação explícita.

## Artigo XI — Simplicidade
Preferir a solução mais simples que atenda ao requisito. Nada de abstrações, dependências ou funcionalidades além do que está no SPEC.

---

## Histórico
| Data | Versão | Alteração |
|---|---|---|
| 2026-12-03 | 1.0 | Criação a partir da entrevista de requisitos. |
