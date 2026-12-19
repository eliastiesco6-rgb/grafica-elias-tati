# Gráfica e Papelaria Elias & Tati

Aplicativo web (PWA) para controlar vendas, modo balcão, saídas, fiados,
pedidos, agenda de entregas, clientes, fornecedores, compras, orçamentos,
catálogo, precificação de custo/margem, calculadora comum, relatórios de
gestão, metas,
exportações, lixeira/auditoria e o caixa da
Gráfica e
Papelaria Elias & Tati.

**Abrir o app:** https://eliastiesco6-rgb.github.io/grafica-elias-tati/

O app funciona no celular e no computador, pode ser instalado na tela
inicial e continua abrindo sem internet. Os dados ficam salvos no aparelho
e sincronizam com a nuvem quando a conexão volta.

## O que o app faz

- **Início:** resumo do dia e do mês, lucro de 50% sobre o valor recebido,
  caixa de reposição, ações rápidas e acesso à planilha do mês.
- **Vendas:** registra valor, descrição, data e pagamento (Pix, Dinheiro,
  Cartão ou Fiado). Dá para editar tudo depois, pelo mesmo formulário.
  Também tem produtos rápidos para lançar uma venda com um toque.
- **Saídas:** registra valor, descrição, data, categoria (material, contas,
  pessoal, manutenção, outros) e de onde saiu o dinheiro (caixa ou
  Pix / Cartão / Conta). Também dá para editar.
- **Fiados:** quando a venda é em Fiado, pede o nome do cliente e o número
  de parcelas. A página Fiados mostra o saldo que falta por cliente. O valor
  não entra na tabela do mês da venda: cada parcela só entra no mês em que
  for recebida, ao tocar em "Receber parcela" (ou "Pago").
- **Pedidos:** encomenda com cliente, valor, descrição, data de entrega e
  pagamento na entrega (se for Fiado, também o número de parcelas).
  Status: Pendente → Pronto → Entregue. Quando fica pronto, dá para
  avisar o cliente pelo WhatsApp se ele estiver cadastrado com telefone. Ao marcar Entregue, o pedido vira
  venda automaticamente (se for Fiado, entra na lista de Fiados).
- **Agenda de entregas:** pedidos abertos agrupados em atrasados, hoje,
  amanhã, próximos 7 dias, depois de 7 dias e sem data, ordenados por
  data/hora/prioridade, com etapa, restante, atalho para Pedidos e WhatsApp
  do cliente cadastrado; o Início avisa atrasadas/hoje/amanhã.
- **Clientes:** cadastro com nome, telefone/WhatsApp e observações, busca,
  histórico resumido de pedidos/orçamentos/fiados e preenchimento automático
  do nome em fiado, pedido e orçamento.
- **Fornecedores e compras:** cadastro de fornecedor com telefone/WhatsApp,
  materiais e observações; compras com quantidade, valor total, preço por
  unidade, data, pagamento e histórico/último preço por fornecedor. Ao
  registrar, dá para lançar a saída vinculada e dar entrada no estoque de um
  item controlado do catálogo; editar/excluir ajusta ou desfaz esses vínculos
  sem duplicar.
- **Orçamentos:** aba separada para montar e salvar orçamentos por cliente,
  com busca por nome, descrição ou código de barras, scanner pela câmera,
  validade, observações, status, impressão, envio por WhatsApp e conversão de orçamento
  aprovado em pedido com um toque.
- **Catálogo:** aba separada para cadastrar produtos e serviços com preço,
  descrição, código de barras interno gerado pelo app, impressão de
  etiquetas, descontos especiais por quantidade, estoque controlado
  (inclusive compartilhado entre opções, como preto e branco/colorido) e
  **Histórico de estoque** com as últimas movimentações de saldo. Se vender
  mais do que tem, o disponível fica em zero e a falta fica registrada no
  controle (saldo interno negativo) até a próxima entrada cobrir.
- **Precificação:** custo e margem real para impressão por página, foto por
  tamanho, banner por m², adesivo, caneca, camiseta e aproveitamento de
  folha (com rotação opcional). Considera material por unidade, m² ou folha,
  tempo de produção, outros custos, entrega, desconto e taxa do cartão, e
  mostra custo total, preço sugerido pela margem desejada e lucro/margem real
  a partir de um preço de venda opcional. Os valores ficam só no aparelho e
  nenhum preço da loja vem preenchido.
- **Calculadora:** calculadora comum para contas rápidas, com visor de
  expressão/resultado, percentual, troca de sinal, apagar/limpar e suporte
  ao teclado físico quando a aba está aberta. Não grava dados.
- **Modo balcão:** venda rápida com busca no catálogo e nos produtos
  rápidos, carrinho com quantidades, desconto por quantidade, baixa de
  estoque controlado, pagamento em Pix/dinheiro/cartão/fiado (com cliente e
  parcelas), valor recebido e troco em dinheiro. Ao finalizar, cada item do
  carrinho vira uma venda separada e dá para desfazer no aviso.
- **Modo Vendedor:** botão em destaque na barra lateral e no topo do
  Balcão que abre a mesma venda rápida em tela cheia (Fullscreen API
  quando o navegador permite; se não permitir, uma tela fixa ocupando
  100% do aparelho). No PC, produtos/busca ocupam a maior área e o
  carrinho fica ao lado; no celular, busca/produtos vêm primeiro e
  total/Finalizar ficam sempre visíveis embaixo. É o mesmo carrinho,
  pagamento, estoque, desfazer e finalização do Balcão: sair e voltar
  preserva o carrinho, e depois de finalizar ele fica pronto para o
  próximo cliente. Enter na busca adiciona o código de barras exato ou
  o primeiro resultado.
- **Relatórios de gestão:** período do mês atual, mês anterior, últimos
  30 dias ou datas personalizadas, com entradas recebidas (fiado só no
  recebimento; sinal/restante de pedido sem dupla contagem), lucro e caixa
  de reposição de 50%, saídas, resultado, formas de pagamento, categorias,
  pedidos por status/etapa, fiado em aberto, contas vencidas/a vencer,
  estoque baixo/zerado, compras/fornecedores e rankings de clientes por
  pedidos e de fornecedores por compras no período.
- **Etiqueta de pedido:** botão Etiqueta em cada pedido, com cliente,
  descrição, entrega, status/etapa, prioridade, total, sinal/restante e
  telefone quando o cliente cadastrado correspondente tem telefone.
- **Caixa do dia:** entradas recebidas por forma de pagamento, saídas,
  resultado do dia e conferência do dinheiro da gaveta.
- **Planilha do mês:** botão "Ver planilha do mês" na página inicial.
  Abre um painel com data, tipo, descrição, cliente, pagamento/categoria,
  forma, valor, totais e gráfico de comparação dos últimos 12 meses.
  Entradas são valores recebidos no mês (fiado só quando a parcela é paga).
  O lucro é metade do recebido; a outra metade é o caixa de reposição.
- **Exportações:** em Relatórios, CSV para Excel em português de vendas,
  saídas, pedidos, clientes, catálogo, contas e compras, além de imprimir o
  relatório de gestão do período.
- **Metas:** meta mensal compartilhada de entradas recebidas e de lucro de
  50%, editável em Relatórios e com progresso no Início e em Relatórios.
- **Lixeira e auditoria:** em Ajustes, exclusões normais podem ser
  restauradas ou excluídas definitivamente; a auditoria recente registra
  exclusões, restaurações, exclusão definitiva, meta, restauração de backup
  e fechamento de caixa, com autor e data.
- **Ajustes:** temas azul/roxo/preto, opção para ativar ou desativar as
  animações, taxa de atualização atual do aparelho, instalação do app,
  versão visível (Passo 61), lixeira/auditoria e backup completo em JSON
  com conferência de integridade e lembrete do último backup gerado.

## Visual e animações

O visual usa vidro fosco (glassmorphism) com as paletas azul premium,
Tokyo Night (roxo) e preto. Em **Ajustes > Aparência**, dá para escolher
**Preto** no fundo; os botões e detalhes acompanham automaticamente
a cor do fundo, sem uma opção separada. As barras do celular
acompanham a cor do fundo escolhido. A barra inferior do Android usa
um manifesto do app para cada tema; numa instalação antiga, ela pode
atualizar só quando o Chrome atualizar o app instalado ou após
reinstalar o app com o tema desejado ativo. As animações incluem:

- entrada suave ao trocar de aba, com os cartões aparecendo em cascata;
- menu lateral deslizando com fundo escuro aparecendo aos poucos;
- botões e ícones reagindo ao toque e ao passar o mouse;
- ações rápidas com ícones redondos que se movem ao interagir;
- brilho discreto passando pelo cartão principal da página inicial;
- janelas do painel do mês, scanner e informações do produto abrindo
  com movimento suave;
- aviso "Desfazer" subindo na parte inferior da tela;
- métricas da planilha em cascata e barras do gráfico crescendo;
- itens das listas aparecendo de forma leve.

As animações foram otimizadas com `transform` e `opacity` para rodar
de forma fluida em telas de até 120 Hz, quando o aparelho e a
configuração da tela permitem essa taxa.

Em **Ajustes > Aparência**, a opção **Animações do app** permite ativar
ou desativar os movimentos; a escolha fica salva no aparelho. Logo
abaixo, **Taxa de atualização atual** mede e mostra a taxa aproximada
da tela no aparelho em uso, atualizando enquanto a aba Ajustes estiver
aberta. Se o
aparelho estiver configurado para reduzir movimento
(`prefers-reduced-motion`), as animações também são praticamente
desligadas.

## Como usar

1. Abra o app e entre com o e-mail e a senha da gráfica.
2. Use o menu lateral, organizado em **Vendas** (Início, Vendas, Balcão,
   Pedidos, Agenda, Clientes, Orçamentos, Catálogo, Precificação e
   Calculadora) e **Administração** (Saídas, Fiados, Contas, Fornecedores,
   Relatórios, Caixa do dia e Ajustes). Os grupos podem ser recolhidos ou
   expandidos pelo cabeçalho e a busca **Buscar aba...** filtra pelo nome,
   ignorando maiúsculas e acentos; Enter abre a primeira aba encontrada. No
   celular, o menu abre pelos três tracinhos no topo.
3. Para instalar no celular como aplicativo, abra Ajustes e toque em
   Instalar app (ou use a opção "Adicionar à tela inicial" do navegador).

## Arquivos

- `index.html` — estrutura e visual do aplicativo.
- A lógica do app foi dividida no Passo 47 em scripts clássicos (sem
  módulos), carregados pelo `index.html` **nesta ordem exata** — não
  reordene nem carregue um sem os anteriores, pois eles compartilham o
  mesmo estado e as mesmas funções globais:
  1. `base.js` — configuração, estado, utilitários, inicialização, menu
     lateral e login.
  2. `dados.js` — escutas em tempo real, contas e clientes.
  3. `operacao.js` — agenda de entregas, fornecedores, compras, pedidos,
     pagamento e aviso com desfazer.
  4. `vendas-catalogo.js` — vendas, produtos rápidos, orçamentos,
     catálogo, código de barras e estoque.
  5. `recibos-saidas.js` — recibos, scanner e saídas.
  6. `render-backup.js` — renderização das telas e backup/restauração.
  7. `caixa-balcao.js` — fechamento de caixa, cliques dinâmicos,
     relatórios, etiqueta de pedido e modo balcão.
  8. `app.js` — temas, precificação, calculadora comum, exportações, metas,
     auditoria e
     lixeira.
- `sw.js` — service worker: deixa o app abrir offline e mais rápido,
  guardando no cache todos os scripts acima.
- `testes.js` — testes automáticos do Passo 61. Não é carregado pelo
  `index.html` nem entra no cache do PWA; serve só para conferir o código
  no computador, com `node testes.js`.
- `manifest.json`, `icon-192.png`, `icon-512.png` — instalação como app.

## Desempenho, crescimento e testes (Passos 47–53)

- **Paginação visual:** vendas e saídas do mês, pedidos, orçamentos
  salvos, contas, clientes, fornecedores, compras, fechamentos salvos,
  catálogo e fiados desenham no máximo 50 itens por vez, com rodapé
  “Mostrando X de Y” e botão **Mostrar mais** (+50). Busca/filtro/mês
  continuam valendo sobre todos os registros carregados e voltam para os
  primeiros 50 ao mudar. Totais, resumos, alertas e contadores continuam
  calculados sobre todos os registros, não só os visíveis. Em Fiados, a
  paginação é por venda fiada; saldo e contagem de cada cliente continuam
  completos.
- **Escutas sob demanda:** orçamentos, fornecedores, compras e fechamentos
  salvos não começam na abertura. Cada um começa uma única vez por login
  quando a aba correspondente é aberta (Orçamentos; Fornecedores;
  Caixa do dia). Telas que dependem deles também iniciam a escuta:
  Clientes inicia orçamentos para o histórico resumido, e Relatórios
  inicia fornecedores/compras. Enquanto o primeiro carregamento não
  chega, essas telas mostram “carregando” em vez de zero/“nenhum”.
  Sair da conta para todos os listeners e limpa esse estado.
- **O que continua carregando na abertura, e por quê:** vendas/saídas do
  mês e do dia (resumos e caixa), pedidos (agenda/alertas), contas
  (alertas), catálogo/estoque e produtos rápidos (balcão/orçamento),
  clientes (autocomplete/WhatsApp), fiados (saldo/alertas), metas do mês,
  lixeira (100), auditoria (50), movimentações de estoque (100) e o
  lembrete de backup (1 documento).
- **Sem limite cego de consulta:** pedidos, contas, fiados, catálogo e
  clientes continuam sem `limit()` que possa esconder item aberto, saldo,
  estoque ou busca antiga. O backup continua lendo todas as coleções
  diretamente, independente de listeners e paginação. Se um dia essas
  coleções ficarem grandes demais para carregar inteiras, o passo futuro
  é busca/consulta no servidor por período/status, sem esconder registro
  aberto ou antigo importante.
- **Testes automáticos (Passo 61):** na raiz do repositório, rode
  `node testes.js`. Não precisa instalar nada; a saída mostra cada teste
  em português, a contagem de aprovados/falhados e retorna erro se algo
  falhar. Os testes carregam os oito scripts reais na ordem do
  `index.html`, com Firebase e tela falsos, sem rede e sem dados reais.
  Cobrem leitura/formatação de dinheiro, fiado por recebimento (inclusive
  legado quitado), lucro/reposição de 50% com centavo ímpar, estoque
  compartilhado preto e branco/colorido com falta no controle, desconto
  por quantidade, código de barras EAN-13, integridade do backup (aceita
  íntegro, recusa valor/contagem/data alterados e aceita antigo com
  aviso), paginação de 50 com busca de item antigo, escutas sob demanda
  com logout, o cálculo do relatório de gestão e a calculadora comum
  (operações encadeadas, decimal, percentual, sinal, apagar/limpar,
  divisão por zero e presença/renomeação das abas) e o menu lateral do
  Passo 51 (17 abas agrupadas sem duplicar/perder, busca sem acento, grupo
  vazio oculto, sem resultado e primeira aba do Enter) e o Modo Vendedor
  do Passo 52 (botão/tela, mesmo carrinho e pagamento renderizados nas
  duas telas, campos sincronizados, Enter por código exato/primeiro
  resultado e estado de saída da tela cheia) e a quantidade digitável do
  Passo 53 (Vendas e carrinho do Balcão/Modo Vendedor, com limites de
  1 a 999 e total recalculado).
- **Limitações restantes:** as coleções operacionais citadas acima ainda
  são carregadas inteiras porque alimentam alertas, saldos, estoque,
  autocomplete e balcão; a paginação limita o desenho da tela, não essa
  leitura. O arquivo JSON de backup continua sendo baixado só no
  aparelho (o Firebase guarda apenas o lembrete de quando ele foi
  gerado), e ainda não há busca no servidor para históricos muito
  grandes.

## Tecnologia

- HTML, CSS e JavaScript, publicado no GitHub Pages.
- Firebase Authentication para login e Cloud Firestore para os dados,
  com cache offline no aparelho.
- Tailwind CSS e Font Awesome pela CDN.
- `html5-qrcode` para escanear códigos de barras pela câmera.

## Segurança

- Só as contas autorizadas da gráfica entram no app. As regras do
  Firestore liberam as 15 coleções de dados `vendas`, `saidas`, `produtos`,
  `pedidos`, `contas`, `fechamentos`, `clientes`, `fornecedores`, `compras`,
  `catalogo`, `orcamentos`, `movimentacoesEstoque`, `metas`, `auditoria` e
  `lixeira` apenas para essas contas, validam os campos principais e bloqueiam
  qualquer outra coleção. A única exceção operacional é o documento
  `configuracoes/backup`, do lembrete do último backup gerado, também só para
  essas contas e sem permissão de apagar. Ao publicar uma versão que cria
  coleção ou documento novo (como o Passo 46, com `configuracoes/backup`),
  publique primeiro as regras novas no Firebase e só depois o app.
- As regras ficam no Firebase Console (Firestore Database > Regras),
  não neste repositório. Depois de mudar as regras, clique em Publicar.
- Nunca coloque senhas, chaves ou UIDs neste repositório — ele é público.

## Backup

- **GitHub:** Code > Download ZIP, de tempos em tempos.
- **Dados:** use o backup completo em JSON nos Ajustes e guarde o arquivo.
  Ele inclui as 15 coleções de dados: vendas, saídas, produtos, pedidos,
  contas, fechamentos, clientes, fornecedores, compras, catálogo, orçamentos,
  movimentações de estoque, metas, auditoria e lixeira. O nome do arquivo
  leva data e hora, para não sobrescrever outro backup do mesmo dia.
- **Integridade (Passo 46):** backups novos saem com `versaoFormato: 2` e
  `integridade` SHA-256. O hash cobre `app`, `exportadoEm`, `versaoFormato`
  e as 15 coleções exatamente como exportadas, com chaves de objetos
  ordenadas recursivamente (arrays mantêm a ordem), junto das contagens por
  coleção. Antes da prévia, o app verifica hash e contagens no JSON bruto;
  se algo divergir, recusa o arquivo como alterado/corrompido. Backups
  antigos sem integridade continuam aceitos após a validação normal, mas a
  prévia mostra aviso visível. Se o aparelho não tiver Web Crypto, o app
  avisa: só exporta sem integridade após confirmação explícita e recusa
  importar arquivo protegido que não consegue verificar.
- **Lembrete compartilhado:** ao gerar um backup manual ou o backup de
  segurança antes de restaurar, o app registra data/hora, autor, tipo e total
  de registros em `configuracoes/backup`. Ajustes mostra o último backup
  **gerado pelo app** e o Início avisa quando nunca houve registro ou quando
  ele tem 7 dias ou mais. Isso não garante que o arquivo continua guardado.
  `configuracoes` é estado operacional do lembrete: não entra no JSON de
  backup e não é substituída na restauração.
- **Restauração mais segura:** depois de validar, mostrar a prévia, confirmar
  e baixar o backup de segurança dos dados atuais, o app primeiro
  grava/atualiza todos os registros do arquivo escolhido e só depois apaga
  os registros atuais que não existem nele. Assim, uma falha no meio não
  deixa o banco vazio; pode ficar uma mistura parcial, recuperável pelo
  backup de segurança. Backups antigos sem coleções novas continuam aceitos;
  ao restaurar um deles, essas coleções ficam vazias (e um evento da
  restauração é registrado na auditoria).

## Atualizações recentes

- **Passo 19:** fiado por recebimento, com parcelas na venda e no pedido.
  Cada parcela só entra na tabela do mês em que é paga.
- **Passo 20:** animações mais suaves em abas, cartões, menu, botões,
  janelas, aviso, listas e gráfico do mês, com README atualizado.
- **Passo 21:** opção em Ajustes para ativar ou desativar as animações,
  com a escolha salva no aparelho.
- **Passo 22:** animações otimizadas para telas de até 120 Hz, com
  movimentos leves e vidro menos pesado no celular.
- **Passo 23:** Ajustes mostra a taxa de atualização atual medida no
  aparelho.
- **Passo 24:** cor preta disponível no fundo e nos ícones/detalhes da
  Aparência.
- **Passo 25:** barras do celular acompanham a cor do tema escolhido.
- **Passo 26:** manifesto do app por tema para a barra inferior do
  Android acompanhar também a cor escolhida.
- **Passo 27:** botões e detalhes acompanham automaticamente o fundo;
  a opção separada de cor dos botões foi removida.
- **Passo 28:** o primeiro manifesto carregado já usa a cor do tema
  salvo, para a barra inferior do Android nascer na cor certa ao
  reinstalar o app.
- **Passo 29:** todos os manifestos de tema usam o mesmo `id` e URLs
  estáveis, para o Chrome reconhecer a troca de tema e atualizar a
  barra inferior do app instalado na sua verificação de manifesto.
  A barra de cima e os botões mudam na hora; a barra inferior do
  Android pode levar até a próxima atualização do app instalado pelo
  Chrome (app fechado, carregando e no Wi-Fi) ou uma reinstalação.

- **Passo 30:** aba Clientes com telefone/WhatsApp, busca, histórico resumido
  e preenchimento automático em fiado, pedido e orçamento.

- **Passo 31:** orçamento aprovado vira pedido com um toque; botões de
  WhatsApp para enviar orçamento, avisar pedido pronto e lembrar saldo de fiado.

- **Passo 32:** pedidos de produção com etapa, prioridade, hora de entrega,
  sinal já recebido e restante; o sinal entra como venda e a entrega registra
  somente o restante.

- **Passo 33:** estoque opcional por item do catálogo, com mínimo, alerta,
  entrada/saída manual e baixa automática ao converter orçamento aprovado em
  pedido; cancelar/excluir pedido aberto devolve a baixa.

- **Passo 34:** restauração de backup JSON com validação, prévia das
  quantidades, confirmação e download automático de um backup de segurança
  dos dados atuais antes de substituir as coleções.

- **Passo 35:** produtos rápidos unificados com o catálogo: item do
  catálogo pode ser marcado como rápido, novo botão rápido entra no catálogo,
  venda rápida aplica desconto por quantidade e baixa estoque controlado, e
  produtos rápidos antigos continuam aparecendo até serem migrados ao editar.

- **Passo 36:** aba Contas para contas a pagar/receber com vencimento,
  filtros, alerta no Início para vencidas/hoje e baixa automática lançando em
  Saídas ou Vendas; contas entram no backup JSON.

- **Passo 37:** fechamento de caixa salvo por dia, com esperado/contado/
  diferença, observação e histórico na aba Caixa do dia; fechamentos entram
  no backup JSON.

- **Passo 38:** recibo de venda e de pedido para imprimir, com botão de
  WhatsApp (direto para cliente cadastrado com telefone ou compartilhamento).

- **Passo 39:** aba de custo/margem real (hoje **Precificação**) para impressão, foto,
  banner por m², adesivo, caneca, camiseta e aproveitamento de folha,
  incluindo material, tempo, entrega, desconto, taxa do cartão e preço
  sugerido; valores salvos apenas no aparelho.
- **Correção do Passo 39:** botões de pedidos e das listas de vendas/saídas
  quebram dentro do cartão no celular, sem estourar a tela; quando os
  clientes carregam ou são atualizados, pedidos, vendas, orçamentos e fiados
  são redesenhados para o recibo/WhatsApp reconhecer o telefone cadastrado.
- **Passo 40:** agenda de entregas derivada dos pedidos abertos, com alerta no
  Início; aba Fornecedores e compras com WhatsApp, histórico e último preço,
  saída vinculada opcional e entrada opcional no estoque controlado, com
  ajuste dos vínculos ao editar/excluir; fornecedores e compras entram no
  backup JSON.
- **Passo 41:** relatórios de gestão por período (mês atual, mês anterior,
  últimos 30 dias ou datas personalizadas) sem coleção nova, com entradas
  recebidas sem dupla contagem de fiado/sinal/restante, lucro/reposição de
  50%, pagamentos, categorias, pedidos, fiado, contas, estoque, compras e
  rankings; etiqueta compacta de pedido para imprimir; e modo balcão com
  carrinho do catálogo/produtos rápidos, desconto por quantidade, baixa de
  estoque, fiado com cliente/parcelas, troco em dinheiro e desfazer.
- **Correção do Passo 41:** no PC, o texto dos cartões de pedidos e das
  listas de vendas/saídas/fiados tem largura mínima útil; valor e botões
  ficam numa área limitada e quebram para a linha seguinte quando necessário,
  sem espremer cliente/descrição e sem alterar o layout aprovado no celular.

- **Passo 42:** exportações CSV para Excel em português (vendas, saídas,
  pedidos, clientes, catálogo, contas e compras) e relatório de gestão
  imprimível; meta mensal compartilhada de entradas recebidas/lucro de 50%
  com progresso no Início e em Relatórios; lixeira e auditoria em Ajustes;
  versão visível do app; metas, auditoria e lixeira incluídas no backup JSON.
  Exclusões normais de vendas, saídas, produtos antigos, pedidos, contas,
  fechamentos, clientes, fornecedores, compras, catálogo e orçamentos gravam
  snapshot na lixeira e evento de auditoria no mesmo lote da exclusão.
  Restaurar só acontece se o ID original estiver livre. Lançamento vinculado
  de conta/compra que também estiver na lixeira é restaurado junto; estoque
  de pedido/compra é reaplicado quando o item controlado ainda existe, ou o
  app pergunta antes de restaurar sem esse efeito. Limitações: desfazer venda
  rápida/balcão, migração de produto antigo para o catálogo, remoção de
  vínculo ao editar e restauração de backup não colocam itens individuais na
  lixeira; a auditoria não registra todas as edições, apenas exclusões,
  restaurações da lixeira, exclusão definitiva, alteração de meta,
  restauração de backup e fechamento de caixa. Como a restauração completa de
  backup substitui todas as coleções, Elias/Tati também podem atualizar/apagar
  auditoria e lixeira pelas regras; não é uma trilha imutável contra as contas
  autorizadas.
- **Passo 43:** atalho de Orçamentos na aba Início, junto aos demais atalhos.
- **Passo 44:** estoque compartilhado no catálogo para o mesmo papel com
  preços diferentes (preto e branco/colorido, fotográfico, ofício, 60k etc.).
  Exemplo de uso: cadastre “Papel fotográfico preto e branco” com o preço do
  preto e branco e o estoque controlado; depois cadastre “Papel fotográfico
  colorido” com o preço do colorido e, em **Compartilhar estoque com**,
  escolha o item preto e branco. Cada opção mantém preço, código de barras,
  descontos e produto rápido próprios, mas venda rápida, balcão e orçamento
  aprovado baixam do mesmo estoque físico do item principal (somando as duas
  opções quando aparecem juntas). Alertas de estoque contam esse estoque uma
  só vez, e o item principal não pode ser excluído, deixar de controlar
  estoque nem compartilhar o estoque de outro enquanto houver opções ligadas
  a ele.
- **Passo 45:** estoque protegido. Toda mudança de saldo (venda rápida e
  desfazer, balcão e desfazer, orçamento aprovado virando pedido, cancelar/
  excluir pedido, compra criar/editar/excluir, restaurar compra/pedido da
  lixeira, ajuste manual e ajuste no cadastro) usa incremento atômico no
  item principal e grava a movimentação no mesmo lote da operação, na nova
  coleção `movimentacoesEstoque`. A aba Catálogo mostra o **Histórico de
  estoque** recente (data/hora, item, +/− quantidade, origem, descrição e
  autor). Vender sem saldo não esconde o problema: o disponível fica em zero
  e a tela avisa “faltam N no controle” até uma entrada cobrir a falta;
  relatórios e CSV mostram disponível e falta. O backup JSON passa a incluir
  as movimentações (15 coleções) e backups antigos sem elas continuam
  aceitos. **Antes de publicar o app do Passo 45, publique as regras novas
  do Firestore** (coleção `movimentacoesEstoque` e validação reforçada do
  catálogo), senão as movimentações serão barradas.

- **Passo 46:** backup protegido. Backups novos (manual e de segurança
  antes de restaurar) saem com `versaoFormato: 2`, nome com data/hora e
  integridade SHA-256 sobre `app`, `exportadoEm`, `versaoFormato` e as 15
  coleções de dados, com contagens por coleção; a prévia verifica o arquivo
  bruto antes de normalizar e recusa divergência. Backups antigos sem
  integridade continuam aceitos com aviso visível. O lembrete compartilhado
  em `configuracoes/backup` mostra em Ajustes o último backup gerado pelo app
  e avisa no Início quando ele nunca existiu ou tem 7 dias ou mais;
  `configuracoes` fica fora do JSON e da restauração. A restauração grava
  primeiro os registros do arquivo e só depois apaga os atuais que não estão
  nele, sem esvaziar o banco numa falha. **Antes de publicar o app do Passo
  46, publique as regras novas do Firestore** (documento
  `configuracoes/backup`), senão o lembrete compartilhado será barrado; o
  restante do app e o download do backup continuam funcionando e o app avisa
  se só o lembrete não atualizar.


- **Passo 47:** divisão do código grande, sem mudança de comportamento.
  O antigo `app.js` único (6.100 linhas) foi repartido nos oito scripts
  clássicos listados em **Arquivos**, na mesma ordem de execução e sem
  alterar função, cálculo, visual, dado, listener, backup ou regra do
  Firestore. Concatenar os oito arquivos na ordem do `index.html`
  reproduz o `app.js` do Passo 46 byte a byte. Para testar: atualizar o
  app (Ajustes deve mostrar Passo 47), entrar normalmente e conferir
  Início, uma venda/produto rápido, Catálogo/estoque, Balcão, Caixa do
  dia e Ajustes/backup; depois fechar e reabrir sem internet para
  confirmar que abre offline com todos os scripts em cache.

- **Passo 48:** crescimento e listas limitados sem esconder informação.
  Listas longas desenham 50 itens por vez com “Mostrar mais”, mantendo
  busca/filtro sobre todos os registros e totais/alertas completos.
  Orçamentos, fornecedores, compras e fechamentos salvos só começam a
  escutar quando a aba correspondente (ou uma tela dependente, como
  Clientes/Relatórios) é aberta, uma única vez por login, com estado de
  carregamento honesto. Nenhuma consulta ganhou `limit()` cego e o backup
  continua lendo tudo diretamente. Para testar: atualizar o app (Ajustes
  deve mostrar Passo 48), conferir Início/Catálogo/Caixa, abrir
  Orçamentos, Fornecedores e Caixa do dia e confirmar que carregam, e
  numa lista com mais de 50 itens usar **Mostrar mais** e uma busca por
  item antigo.

- **Passo 49:** testes automáticos e revisão final do trabalho de
  crescimento/código grande, sem mudar o comportamento do app. O novo
  `testes.js` roda com `node testes.js`, sem instalar nada, e exercita o
  código real dos oito scripts com Firebase/tela falsos: dinheiro, fiado
  por recebimento, lucro/reposição de 50%, estoque compartilhado,
  desconto por quantidade, EAN-13, integridade do backup, paginação,
  escutas sob demanda e relatório de gestão. Para testar no app:
  atualizar (Ajustes deve mostrar Passo 49) e conferir abertura e uso
  normal; os testes em si rodam no computador, não no celular.
- **Passo 50:** a antiga aba **Calculadoras** foi renomeada para
  **Precificação**, mantendo comportamento, campos e valores salvos no
  aparelho, e foi criada a aba **Calculadora**, logo depois dela, com uma
  calculadora comum (expressão e resultado no visor, C, apagar, %,
  ÷, ×, −, +, +/−, vírgula e =), suporte ao teclado físico só com a aba
  aberta e aviso claro ao dividir por zero. Não cria coleção nem altera
  regras do Firestore ou dados da loja. Para testar: atualizar (Ajustes
  deve mostrar Passo 50), conferir **Precificação** com os valores de
  antes e fazer contas encadeadas, com vírgula e percentual na
  **Calculadora**, no celular e no PC.
- **Passo 51:** a barra lateral foi organizada em dois grupos recolhíveis,
  **Vendas** e **Administração**, mantendo as 17 abas, os IDs internos, as
  páginas e os dados. O grupo da aba ativa abre automaticamente e a busca
  **Buscar aba...** no topo filtra pelo nome ignorando maiúsculas e acentos,
  mostra resultados mesmo em grupo recolhido, avisa **Nenhuma aba
  encontrada** quando não há resultado e abre a primeira aba encontrada ao
  pressionar Enter. Não altera Firebase, regras, dados, temas ou manifestos.
  Para testar: atualizar (Ajustes deve mostrar Passo 51), recolher/expandir
  os dois grupos, buscar `orcamentos` e `precificacao`, limpar a busca e
  conferir no PC e no menu do celular.
- **Passo 52:** botão **Modo Vendedor** em destaque na barra lateral e no
  topo do Balcão, abrindo a venda local rápida em tela cheia com a mesma
  lógica do Balcão (mesmo carrinho/estado, busca/catálogo/código,
  quantidades, limpar, Pix/dinheiro/cartão/fiado com cliente/parcelas,
  recebido/troco, desconto por quantidade, baixa de estoque, desfazer e
  finalizar). Layout rápido: no PC produtos à esquerda e
  carrinho/resumo fixo ao lado; no celular busca/produtos primeiro,
  toques grandes e total/Finalizar sempre visíveis embaixo. Usa a
  Fullscreen API quando disponível e, se ela for negada/indisponível,
  mantém uma tela fixa de 100%; **Sair**/Esc fecham sem prender o estado.
  Não cria aba nova nem altera Firebase, regras, dados, temas ou
  manifestos. Para testar: atualizar (Ajustes deve mostrar Passo 52),
  abrir pelo botão, adicionar itens, trocar pagamento, finalizar uma
  venda de teste e conferir que ele permanece pronto para o próximo
  cliente; sair e voltar deve preservar um carrinho não finalizado.
- **Passo 53:** a quantidade pode ser digitada diretamente, sem depender
  só dos botões −/+. Na aba **Vendas**, o campo ao lado de Produtos
  rápidos aceita de 1 a 999 unidades; no carrinho do **Balcão** (e no
  mesmo carrinho do **Modo Vendedor**), cada item tem campo de
  quantidade digitável, confirmado com Enter ou ao sair do campo, com
  total e desconto por quantidade recalculados. Valores vazios ou
  inválidos voltam para 1 e valores acima de 999 são limitados a 999.
  Não altera Firebase, regras ou dados da loja. Para testar: atualizar
  (Ajustes deve mostrar Passo 53), digitar uma quantidade grande em
  Vendas e no Balcão e conferir o total no celular e no PC.

- **Passo 54:** quando o cliente paga a mais em **dinheiro ou Pix** e
  não quer o troco, o app registra o extra dentro da venda. No
  **Balcão** (e no **Modo Vendedor**, mesmo carrinho) e na aba
  **Vendas** (lançamento manual e produtos rápidos), o campo **Valor
  recebido** agora aparece para dinheiro e Pix; se o recebido for maior
  que o total, aparece a opção **Cliente não quer o troco**. Marcada, o
  extra entra no valor da venda e divide 50/50 lucro/reposição como o
  resto, fica identificado no campo `extraSemTroco` e na observação
  "(+ extra sem troco R$ ...)", e o aviso de confirmação mostra o
  extra. Sem marcar, o troco é calculado como antes e a venda é só o
  total. Não vale para cartão nem fiado; recebido menor que o total
  continua avisando a falta. As regras do Firestore não restringem
  campos extras em `vendas`, então não precisa mexer no Firebase.
  Para testar: atualizar (Ajustes deve mostrar Passo 54), vender algo
  de R$ 30 no Balcão em dinheiro com recebido R$ 50 e a opção marcada
  (a venda entra R$ 50, com extra de R$ 20), repetir no Pix e na aba
  Vendas, e conferir que sem marcar continua só o troco de R$ 20.

- **Passo 55:** na aba **Catálogo**, novo painel **Ajuste de preços**
  para facilitar os aumentos. No modo **um produto por vez**, escolha o
  item na lista (mostra o preço atual), digite o novo preço e toque em
  **Aplicar neste**. No modo **vários com o mesmo preço**, marque a
  caixinha na lista da sub-aba **Ajuste de preços** (desde o Passo 56;
  a seleção continua mesmo buscando outro nome; há botões para
  selecionar todos da busca atual e limpar a seleção, com contador),
  digite um único novo preço e toque em **Aplicar aos selecionados** —
  todos os marcados ficam com esse mesmo preço, gravados de uma vez em
  batch. Nos dois modos o app pede confirmação mostrando o novo preço
  (e a quantidade, no lote), aceita só preço maior que zero e atualiza
  apenas o campo `preco`: estoque, descontos por quantidade, código de
  barras e descrição não mudam. Não precisa mexer nas regras do
  Firestore. Para testar: atualizar (Ajustes deve mostrar Passo 55),
  ajustar um produto sozinho, depois marcar dois ou três itens na lista, aplicar
  um preço único e conferir nos cards, no Balcão e nos produtos rápidos.

- **Passo 56:** a aba **Catálogo** ganhou 4 sub-abas no topo para
  organizar as informações: **Produtos** (busca e cards com etiquetas,
  orçamento, editar e excluir), **Cadastrar** (formulário completo com
  descrição, estoque/compartilhado, descontos e código de barras),
  **Ajuste de preços** (painel do Passo 55 com lista própria simples e
  buscável para marcar vários itens sem sair da sub-aba) e **Estoque**
  (histórico de movimentações). Ao entrar no Catálogo abre em
  **Produtos**; tocar em **Editar** em qualquer lugar abre direto em
  **Cadastrar** com o formulário preenchido; salvar ou cancelar a
  edição volta para **Produtos**. A caixinha de lote saiu dos cards de
  Produtos para limpar a lista. Só organização: nenhum dado, preço ou
  regra do Firestore muda. Para testar: atualizar (Ajustes deve mostrar
  Passo 56), passar pelas 4 sub-abas no PC e no celular, editar um
  produto a partir de Produtos e do scanner, cancelar, cadastrar um
  item de teste e conferir que volta para Produtos, e marcar itens na
  lista da sub-aba Ajuste de preços sem aplicar em preço real sem querer.

- **Passo 57:** nova sub-aba **Descrições** no Catálogo (agora são 5:
  Produtos, Cadastrar, Ajuste de preços, Descrições e Estoque) para
  editar a descrição de vários produtos ao mesmo tempo. Marque os
  produtos na lista (com busca própria, contador, selecionar todos da
  busca atual e limpar seleção; cada item mostra se já tem descrição ou
  está sem), escreva a descrição de cada um na área que aparece abaixo
  (pré-preenchida com a atual, limite de 500 caracteres com contador) e
  toque em **Salvar todas as descrições**: o app pede confirmação
  mostrando quantas foram alteradas e grava só as que mudaram, de uma
  vez em batch, atualizando apenas o campo `descricao`. Deixar a área
  vazia apaga a descrição. Seleção e textos digitados sobrevivem à
  busca enquanto estiver na sub-aba. Preço, estoque, descontos e código
  de barras não mudam; não precisa mexer nas regras do Firestore. Para
  testar: atualizar (Ajustes deve mostrar Passo 57), marcar dois ou
  três produtos, escrever/alterar as descrições, salvar todas e
  conferir nos cards de Produtos.

- **Passo 58:** calculadora flutuante. Na aba **Calculadora**, o botão
  **Flutuar sobre as abas** transforma a mesma calculadora (conta em
  andamento preservada) numa janela fixa por cima das outras abas
  (Vendas, Balcão, Catálogo etc.), utilizável em qualquer uma. Dá para
  **arrastar pelo cabeçalho** (mouse ou toque, sem sair da tela),
  **minimizar/reabrir**, **fechar voltando para a aba Calculadora** e
  **redimensionar pela alça do canto inferior direito**: visor, fontes,
  teclas e espaçamentos crescem/encolhem juntos, mantendo a proporção,
  com limites mínimo/máximo e nunca maior que a tela. Posição e tamanho
  ficam salvos no aparelho (`grafica_calculadora_flutuante`) e são
  restaurados ao flutuar de novo, recolocados dentro da tela se ela
  mudou. O teclado físico funciona com ela flutuante em qualquer aba,
  sem roubar a digitação de campos de texto. Ela fica abaixo dos
  modais (scanner, painel do mês) e do Modo Vendedor em tela cheia —
  nesses casos some por baixo e volta ao fechar — e não imprime.
  Para testar: atualizar (Ajustes deve mostrar Passo 58), fazer uma
  conta, flutuar, trocar de aba e continuar a conta, arrastar,
  redimensionar maior/menor, minimizar, fechar e flutuar de novo
  conferindo posição/tamanho lembrados.

- **Passo 59:** nome do cliente no lançamento manual. Na aba
  **Vendas**, em **Ou lance manualmente**, o campo **Nome do cliente
  (opcional)** fica sempre visível para qualquer pagamento (Pix,
  dinheiro, cartão e fiado), com autocomplete de clientes. No fiado o
  nome continua obrigatório e as parcelas/ajuda do fiado só aparecem
  nele; nos outros pagamentos pode deixar vazio. O nome é salvo na
  venda (inclusive ao editar), aparece no histórico de entradas e já
  entra na busca e no recibo. Produtos rápidos e Balcão não mudam.
  Para testar: atualizar (Ajustes deve mostrar Passo 59), lançar uma
  venda manual no Pix com nome de cliente e conferir no histórico;
  lançar outra sem nome; e conferir que no fiado sem nome o app pede
  o cliente.

- **Passo 60:** taxa do fiado de R$ 5,00. Toda compra fiada **nova**
  soma R$ 5,00 uma única vez ao valor final: lançamento manual e
  produtos rápidos em **Vendas**, **Balcão/Modo Vendedor** (uma vez no
  checkout inteiro, mesmo com vários itens) e **Pedidos** (inclusive
  orçamento aprovado que vira pedido fiado). A tela mostra antes de
  confirmar (ex.: Valor R$ 30,00 + taxa do fiado R$ 5,00 = R$ 35,00),
  as parcelas são calculadas sobre o total com a taxa e, ao receber,
  o valor entra na regra de 50% lucro / 50% reposição. O registro
  guarda `taxaFiado: 5` e o valor já com a taxa; histórico, Fiados e
  recibo mostram a taxa. Fiados e pedidos **antigos** não ganham taxa
  ao editar mantendo fiado; trocar outro pagamento para fiado na
  edição adiciona a taxa e sair do fiado remove. Na edição, o campo
  Valor é o valor sem a taxa. Entregar pedido fiado gera a venda com
  o total já com a taxa, sem somar de novo.
  Para testar: atualizar (Ajustes deve mostrar Passo 60), lançar um
  fiado manual de R$ 30,00 em 2x e conferir total R$ 35,00 e parcelas
  de cerca de R$ 17,50; vender fiado no Balcão com dois itens e
  conferir a taxa uma vez só; criar pedido fiado de R$ 30,00 com
  sinal de R$ 10,00 e conferir total R$ 35,00 e restante R$ 25,00.

- **Passo 61:** impressão da planilha do mês da aba **Início**. Botão
  **Imprimir planilha** ao lado de **Ver planilha do mês** e também
  dentro do painel do mês, ao lado de Fechar. Abre janela de impressão
  limpa em **A4 paisagem** (a tabela tem 7 colunas): cabeçalho da
  gráfica, mês/ano, data de emissão, resumo (Entradas, Caixa de
  reposição, Lucro, Saídas, Saldo), tabela completa com todos os
  lançamentos do mês selecionado (cabeçalho repetindo em cada página,
  linhas sem quebrar), totais iguais aos do painel e a regra do
  lucro/fiado no rodapé. Sem gráfico, menu ou botões. Usa exatamente
  os mesmos dados e cálculos do painel (fiado só quando a parcela é
  paga); mês vazio imprime resumo zerado com aviso. Se o navegador
  bloquear a janela, o app avisa para permitir pop-ups.
  Para testar: atualizar (Ajustes deve mostrar Passo 61), na aba
  Início clicar **Imprimir planilha** e conferir a prévia (resumo,
  lançamentos e totais batendo com **Ver planilha do mês**); repetir
  pelo botão dentro do painel; trocar o mês e conferir que imprime o
  mês selecionado.

## Revisão final do Passo 42

O sistema cobre a rotina principal da gráfica de ponta a ponta: venda no
balcão e manual, fiado por recebimento, pedidos/produção/agenda, clientes e
WhatsApp, orçamentos/catálogo/estoque, contas, caixa/fechamento, fornecedores/
compras, precificação, calculadora comum, relatórios/exportações, metas,
backup com restauração
e lixeira/auditoria das exclusões principais. A nota de revisão é **9,2/10**
para uso interno de uma loja pequena: pontos fortes são a integração entre
pedido, venda, fiado, estoque e caixa sem dupla contagem conhecida, o uso
offline/PWA e as regras restritas às duas contas. Os limites restantes são
reais: backup continua manual, auditoria não cobre todas as edições nem é
imutável para as contas autorizadas, alguns efeitos vinculados antigos podem
exigir conferência manual ao restaurar, e testes em aparelhos/regras reais
continuam necessários a cada publicação.
