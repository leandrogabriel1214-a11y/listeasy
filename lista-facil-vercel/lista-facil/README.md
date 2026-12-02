# Lista Fácil

Aplicativo simples e responsivo para organizar listas de compras.

## Executar localmente
Basta abrir `index.html` no navegador. Não há dependências nem etapa de build.

## Publicar na Vercel
1. Crie um repositório no GitHub e envie todos os arquivos desta pasta.
2. Na Vercel, escolha **Add New → Project** e importe o repositório.
3. Deixe **Framework Preset** como `Other`.
4. Não informe Build Command nem Output Directory (site estático na raiz).
5. Clique em **Deploy**.

## Recursos
- Criar e excluir várias listas.
- Adicionar itens com quantidade e categoria.
- Marcar itens como concluídos e filtrar pendentes/concluídos.
- Indicador de progresso por lista.
- Compartilhar a lista (ou copiar para a área de transferência).
- Salvamento automático no navegador via `localStorage`.

## Observação sobre os dados
Os dados ficam salvos no navegador e dispositivo em que a lista foi criada. Não há login nem sincronização entre dispositivos. Limpar os dados do navegador pode apagar as listas.
