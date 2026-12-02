# Lista Fácil

Aplicativo de gerenciamento doméstico: controle o que você tem em casa (**Minha Casa**) e organize suas compras no mercado (**Supermercado**) — tudo em um único app, sem backend.

## Executar localmente
Basta abrir `index.html` no navegador. Não há dependências nem etapa de build.

## Publicar na Vercel
1. Suba os arquivos desta pasta (`index.html`, `style.css`, `app.js`, `vercel.json`) substituindo os atuais no repositório GitHub, no caminho `lista-facil-vercel/lista-facil`.
2. A Vercel vai detectar o push e gerar um novo deploy automaticamente (Root Directory já configurado como `lista-facil-vercel/lista-facil`).
3. Nenhuma configuração nova é necessária: continua sendo um site estático, sem Build Command nem Output Directory.

## Ambientes

### 🏠 Minha Casa
- Cadastre produtos com categoria, unidade (un, kg, g, L, ml, pacote, caixa) e quantidade.
- Cada produto tem uma bolinha de status clicável: 🟢 Tem → 🟡 Está acabando → 🔴 Não tem → 🟢 Tem (ciclo de 1 clique/toque).
- Botão "Enviar faltantes p/ lista" manda de uma vez todos os produtos 🟡/🔴 para uma lista de compras (existente ou nova), sem duplicar itens.
- Compartilhar, imprimir e exportar como imagem (PNG).

### 🛒 Supermercado
- Várias listas de compras, com categoria, unidade, quantidade e preço por item.
- Cada item tem 3 bolinhas de status clicáveis: 🟢 Comprado → 🔵 Comprei um semelhante → 🔴 Não tinha → ⬜ Pendente (ciclo de 1 clique/toque).
- Ao marcar "comprado" um item que veio da Minha Casa, o produto correspondente no estoque volta automaticamente para 🟢 Tem.
- Quantidade com botões +/- (passo inteligente por unidade) e preço com máscara em R$.
- Total gasto (soma do que já foi marcado como comprado/semelhante) e total estimado (todos os itens).
- Compartilhar, imprimir e exportar como imagem (PNG).

### Tema
- Alternância entre modo claro e escuro (identidade visual em laranja), com preferência salva no navegador.

## Persistência dos dados
- Os dados ficam no `localStorage` do navegador/dispositivo, na chave `lista-facil-v2`.
- **Migração automática:** se o navegador já tinha dados do formato antigo (`lista-facil-v1`), eles são convertidos automaticamente para o novo formato na primeira visita após a atualização, sem perda de listas ou itens. O dado antigo não é apagado (fica como backup silencioso).
- Não há login nem sincronização entre dispositivos — é um app local ao navegador. O compartilhamento (texto, impressão, imagem) é a forma de levar a informação para outra pessoa ou dispositivo.

## O que foi testado
- Sintaxe do JavaScript validada (`node --check`).
- Todos os seletores de ID usados no `app.js` conferidos contra os IDs existentes no `index.html` (nenhum ausente).
- Balanceamento de chaves do CSS e de tags do HTML.
- Lógica de negócio testada isoladamente em Node: migração v1→v2, ciclo de status da Minha Casa, ciclo de status do Supermercado com sincronização reversa para a Minha Casa, cálculo de total gasto/estimado, dedupe no envio de itens (case-insensitive) e incrementos de quantidade por unidade.
- **Não foi possível testar em um navegador real neste ambiente** (sem acesso a um navegador gráfico/headless aqui). Recomendo testar manualmente após publicar: cadastro de produtos, impressão, exportação de imagem e compartilhamento nativo no celular, que dependem de APIs do navegador (`window.print`, `canvas.toBlob`, `navigator.share`).
