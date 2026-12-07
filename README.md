# Gráfica e Papelaria Elias & Tati

Controle de entradas, saídas e lucro da Gráfica e Papelaria Elias & Tati.
App em um único arquivo, que funciona no celular como aplicativo (PWA) e
também sem internet — os dados ficam salvos no aparelho e sincronizam
quando a conexão volta.

## O que o app faz

- **Vendas:** registra valor, descrição, data e pagamento (Pix, Dinheiro,
  Cartão ou Fiado). Dá para editar tudo depois, pelo mesmo formulário.
- **Saídas:** registra valor, descrição, data, categoria (material, contas,
  pessoal, manutenção, outros) e de onde saiu (dinheiro do caixa ou
  Pix / Cartão / Conta). Também dá para editar.
- **Fiados:** quando a venda é em Fiado, pede o nome do cliente e o número
  de parcelas. A página Fiados mostra o saldo que falta por cliente. O valor
  não entra na tabela do mês da venda: cada parcela só entra no mês em que
  for recebida, ao tocar em "Receber parcela" (ou "Pago").
- **Pedidos:** encomenda com cliente, valor, descrição, data de entrega e
  pagamento na entrega (se for Fiado, também o número de parcelas).
  Status: Pendente → Pronto → Entregue. Ao marcar Entregue, o pedido vira
  venda automaticamente (se for Fiado, entra na lista de Fiados).
- **Caixa do dia:** entradas por forma de pagamento, saídas e resultado
  do dia, com conferência da gaveta.
- **Planilha do mês:** botão "Ver planilha do mês" na página inicial.
  Abre um painel com data, tipo, descrição, cliente, pagamento/categoria,
  forma, valor, totais e gráfico de comparação dos últimos 12 meses.
  Entradas são valores recebidos no mês (fiado só quando a parcela é paga).
  O lucro é metade do recebido; a outra metade é o caixa de reposição.
- **Produtos rápidos:** botões com os produtos mais vendidos para lançar
  a venda com um toque.
- **Orçamentos:** aba separada para montar e salvar orçamentos por cliente,
  com busca por nome/descrição/código e scanner pela câmera mostrando todas
  as informações do produto.
- **Catálogo:** aba separada para cadastrar produtos/serviços com descrição,
  código de barras interno gerado pelo app, impressão de etiquetas e
  descontos especiais por quantidade.

## Como usar

1. Abra o app e entre com o e-mail e a senha da gráfica.
2. Use o menu: Início, Vendas, Saídas, Fiados, Pedidos, Caixa do dia
   e Ajustes.
3. Para instalar no celular como aplicativo, abra Ajustes e toque em
   Instalar app (ou use a opção "Adicionar à tela inicial" do navegador).

## Arquivos

- `index.html` — o aplicativo inteiro.
- `sw.js` — service worker: deixa o app abrir offline e mais rápido.
- `manifest.json`, `icon-192.png`, `icon-512.png` — instalação como app.

## Segurança

- Só as contas autorizadas da gráfica entram no app. As regras do
  Firestore liberam as coleções `vendas`, `saidas`, `produtos` e
  `pedidos` apenas para essas contas, validam valor maior que zero,
  descrição obrigatória e só aceitam os pagamentos, categorias e
  formas que o app usa. Qualquer outra coleção fica bloqueada.
- As regras ficam no Firebase Console (Firestore Database > Regras),
  não neste repositório. Depois de mudar as regras, clique em Publicar.
- Nunca coloque senhas, chaves ou UIDs neste repositório — ele é público.

## Backup

- **GitHub:** Code > Download ZIP, de tempos em tempos.
- **Dados:** use o backup completo em JSON nos Ajustes e guarde o arquivo.
