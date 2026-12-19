        // ---------- VENDAS ----------
        // Com o modo offline ligado, o registo aparece na hora e sobe para a nuvem quando houver internet.
        // Por isso não esperamos a confirmação do servidor (offline ela só chegaria depois).
        var editandoVendaId = null;
        var editandoSaidaId = null;

        function hojeInput() {
            var d = new Date();
            var m = ('0' + (d.getMonth() + 1)).slice(-2);
            var dia = ('0' + d.getDate()).slice(-2);
            return d.getFullYear() + '-' + m + '-' + dia;
        }
        function dataParaInput(iso) {
            var d = new Date(iso);
            if (isNaN(d)) return hojeInput();
            var m = ('0' + (d.getMonth() + 1)).slice(-2);
            var dia = ('0' + d.getDate()).slice(-2);
            return d.getFullYear() + '-' + m + '-' + dia;
        }
        function inputParaData(valorCampo) {
            if (!valorCampo) return new Date().toISOString();
            return new Date(valorCampo + 'T12:00:00').toISOString();
        }
        window.addEventListener('load', function () {
            var d = document.getElementById('dataInput');
            if (d && !d.value) d.value = hojeInput();
            var s = document.getElementById('saidaData');
            if (s && !s.value) s.value = hojeInput();
        });

        function iniciarEdicaoVenda(id) {
            var v = vendasMes.find(function (x) { return x.id === id; });
            if (!v) return;
            editandoVendaId = id;
            // Passo 60: o campo Valor é o valor SEM a taxa do fiado; a ajuda
            // mostra valor + taxa = total. Fiado antigo não tem taxa.
            document.getElementById('valorInput').value = (valorSemTaxaFiadoCent(v) / 100).toFixed(2).replace('.', ',');
            document.getElementById('obsInput').value = v.obs || '';
            document.getElementById('clienteInput').value = v.cliente || '';
            document.getElementById('parcelasFiadoInput').value = parcelasTotalFiado(v);
            document.getElementById('dataInput').value = dataParaInput(v.data);
            pagamentoSelecionado = v.pagamento || 'pix';
            if (typeof montarBotoesPagamento === 'function') montarBotoesPagamento();
            atualizarCampoCliente();
            document.getElementById('btnSalvar').innerHTML = '<span>Salvar edição</span>';
            document.getElementById('vendaForm').scrollIntoView({ behavior: 'smooth' });
            document.getElementById('valorInput').focus();
        }
        function iniciarEdicaoSaida(id) {
            var s = saidasMes.find(function (x) { return x.id === id; });
            if (!s) return;
            editandoSaidaId = id;
            document.getElementById('saidaValor').value = Number(s.valor).toFixed(2).replace('.', ',');
            document.getElementById('saidaObs').value = s.obs || '';
            document.getElementById('saidaData').value = dataParaInput(s.data);
            document.getElementById('saidaCategoria').value = s.categoria || 'outros';
            document.getElementById('saidaForma').value = s.forma || 'dinheiro';
            document.getElementById('btnSalvarSaida').innerHTML = '<span>Salvar edição</span>';
            document.getElementById('saidaForm').scrollIntoView({ behavior: 'smooth' });
            document.getElementById('saidaValor').focus();
        }

        function registrarVenda(event) {
            event.preventDefault();
            const valor = parseValor(document.getElementById('valorInput').value);
            const obs = document.getElementById('obsInput').value.trim();
            const cliente = document.getElementById('clienteInput').value.trim();
            if (!isFinite(valor) || valor <= 0 || !obs) {
                alert('Informe um valor válido (ex: 12,50) e a descrição.');
                return;
            }
            if (pagamentoSelecionado === 'fiado' && !cliente) {
                alert('Informe o nome do cliente para o fiado.');
                return;
            }
            const parcelasFiado = pagamentoSelecionado === 'fiado' ? lerParcelasInput('parcelasFiadoInput') : 1;
            if (pagamentoSelecionado === 'fiado' && (!isFinite(parcelasFiado) || parcelasFiado < 1 || parcelasFiado > 60)) {
                alert('Informe as parcelas do fiado entre 1 e 60.');
                return;
            }
            const dataISO = inputParaData(document.getElementById('dataInput').value);
            var recebidoVendaCent = editandoVendaId ? null : lerRecebidoVendaCent();
            var extraVendaCent = 0;
            if ((pagamentoSelecionado === 'dinheiro' || pagamentoSelecionado === 'pix') && recebidoVendaCent !== null) {
                if (!isFinite(recebidoVendaCent)) { alert('Confira o valor recebido.'); return; }
                if (recebidoVendaCent < Math.round(valor * 100)) {
                    alert('O valor recebido é menor que o valor da venda. Falta ' + formatarReais(Math.round(valor * 100) - recebidoVendaCent) + '.');
                    return;
                }
                extraVendaCent = extraSemTrocoCent(pagamentoSelecionado, Math.round(valor * 100), recebidoVendaCent,
                    !!(document.getElementById('vendaSemTroco') && document.getElementById('vendaSemTroco').checked));
            }
            const originalVenda = editandoVendaId ? vendasMes.find(function (x) { return x.id === editandoVendaId; }) : null;
            // Passo 60: taxa do fiado uma vez, sobre o valor digitado (sem taxa).
            var taxaVendaCent = taxaFiadoAoSalvarCent(originalVenda, pagamentoSelecionado);
            var valorFinalCent = valorVendaComExtraCent(Math.round(valor * 100), extraVendaCent) + taxaVendaCent;
            var obsFinal = extraVendaCent > 0 ? (obs + ' (+ extra sem troco ' + formatarReais(extraVendaCent) + ')').slice(0, 200) : obs;
            if (taxaVendaCent === 0) obsFinal = obsFinal.replace(/ \(\+ taxa do fiado R\$ [0-9.,]+\)/, '');
            var pagamentosOriginais = originalVenda ? pagamentosFiadoReais(originalVenda).slice() : [];
            if (originalVenda && originalVenda.pagamento === 'fiado' && originalVenda.quitado && pagamentosOriginais.length === 0) {
                pagamentosOriginais = [{ valor: Number(originalVenda.valor) || 0, data: originalVenda.data, parcela: 1 }];
            }
            var recebidoOriginalCent = pagamentosOriginais.reduce(function (acc, p) { return acc + toCentavos(p.valor); }, 0);
            if (editandoVendaId && recebidoOriginalCent > 0 && pagamentoSelecionado !== 'fiado') {
                alert('Esta venda já tem parcela(s) de fiado recebida(s). Para não duplicar o valor na tabela, ela precisa continuar como Fiado.');
                return;
            }
            if (editandoVendaId && pagamentoSelecionado === 'fiado' && valorFinalCent < recebidoOriginalCent) {
                alert('O valor da venda não pode ficar menor que o já recebido no fiado (' + formatarReais(recebidoOriginalCent) + ').');
                return;
            }
            if (editandoVendaId && pagamentoSelecionado === 'fiado') {
                var minimoParcelas = pagamentosOriginais.length + (valorFinalCent > recebidoOriginalCent ? 1 : 0);
                if (parcelasFiado < minimoParcelas) {
                    alert('As parcelas não podem ser menos que ' + minimoParcelas + ', porque já há pagamento(s) registrado(s).');
                    return;
                }
            }
            if (editandoVendaId) {
                db.collection('vendas').doc(editandoVendaId).update({
                    valor: valorFinalCent / 100,
                    taxaFiado: taxaVendaCent / 100,
                    obs: obs,
                    pagamento: pagamentoSelecionado,
                    cliente: cliente.slice(0, 100),
                    parcelasTotal: parcelasFiado,
                    pagamentosFiado: pagamentoSelecionado === 'fiado' ? pagamentosOriginais : [],
                    quitado: pagamentoSelecionado === 'fiado' ? recebidoOriginalCent >= valorFinalCent : false,
                    data: dataISO
                }).catch(function (err) {
                    alert('Erro ao editar na nuvem: ' + err.message);
                });
                editandoVendaId = null;
            } else {
                db.collection('vendas').add({
                    valor: valorFinalCent / 100,
                    extraSemTroco: extraVendaCent / 100,
                    taxaFiado: taxaVendaCent / 100,
                    obs: obsFinal,
                    pagamento: pagamentoSelecionado,
                    cliente: cliente.slice(0, 100),
                    parcelasTotal: parcelasFiado,
                    pagamentosFiado: [],
                    quitado: false,
                    data: dataISO,
                    autor: (auth.currentUser && auth.currentUser.email) || ''
                }).catch(function (err) {
                    alert('Erro ao guardar na nuvem: ' + err.message);
                });
            }
            document.getElementById('valorInput').value = '';
            document.getElementById('obsInput').value = '';
            if (document.getElementById('vendaRecebido')) document.getElementById('vendaRecebido').value = '';
            if (document.getElementById('vendaSemTroco')) document.getElementById('vendaSemTroco').checked = false;
            document.getElementById('clienteInput').value = '';
            document.getElementById('parcelasFiadoInput').value = '1';
            document.getElementById('dataInput').value = hojeInput();
            atualizarCampoCliente();
            document.getElementById('valorInput').focus();
            const btn = document.getElementById('btnSalvar');
            btn.innerHTML = '<i class="fa-solid fa-check"></i> <span>Salvo!</span>';
            setTimeout(function () { btn.innerHTML = '<span>Adicionar Entrada</span>'; }, 1200);
        }

        function sincronizarQtdValor() {
            var campo = document.getElementById('qtdValor');
            if (campo) campo.value = String(qtd);
        }
        function mudarQtd(delta) {
            qtd = Math.min(999, Math.max(1, qtd + delta));
            sincronizarQtdValor();
        }
        function definirQtdDigitada(campo) {
            var valor = Math.floor(Number(campo && campo.value));
            qtd = Math.min(999, Math.max(1, isFinite(valor) && valor > 0 ? valor : 1));
            sincronizarQtdValor();
        }

        function produtosRapidosUnificados() {
            var rapidosCatalogo = catalogo.filter(function (p) { return p.produtoRapido; })
                .map(function (p) { return Object.assign({}, p, { origemRapido: 'catalogo' }); });
            var nomesRapidos = {};
            rapidosCatalogo.forEach(function (p) { nomesRapidos[normalizarBusca(p.nome)] = true; });
            var legados = produtos.filter(function (p) { return !nomesRapidos[normalizarBusca(p.nome)]; })
                .map(function (p) { return Object.assign({}, p, { origemRapido: 'legado' }); });
            return rapidosCatalogo.concat(legados)
                .sort(function (a, b) { return String(a.nome).localeCompare(String(b.nome), 'pt-BR'); });
        }
        function venderRapido(id, origem) {
            var p = origem === 'catalogo'
                ? catalogo.find(function (x) { return x.id === id; })
                : produtos.find(function (x) { return x.id === id; });
            if (!p) return;
            var q = qtd;
            var donoEstoqueRapido = origem === 'catalogo' ? itemEstoqueCompartilhado(p) : null;
            if (donoEstoqueRapido && estoqueAtualItem(donoEstoqueRapido) < q &&
                !confirm('Estoque insuficiente de "' + p.nome + '": tem ' + estoqueAtualItem(donoEstoqueRapido) + ' disponível' +
                    (faltaEstoqueItem(donoEstoqueRapido) ? ' e já faltam ' + faltaEstoqueItem(donoEstoqueRapido) + ' no controle' : '') +
                    ', e a venda é de ' + q + '. Registrar mesmo assim? O disponível fica em zero e a falta fica registrada no controle até a próxima entrada cobrir.')) return;
            var centavos = origem === 'catalogo' ? calcularItemOrcamento(p, q).total : toCentavos(p.preco) * q;
            var recebidoRapidoCent = lerRecebidoVendaCent();
            var extraRapidoCent = 0;
            if ((pagamentoSelecionado === 'dinheiro' || pagamentoSelecionado === 'pix') && recebidoRapidoCent !== null) {
                if (!isFinite(recebidoRapidoCent)) { alert('Confira o valor recebido.'); return; }
                if (recebidoRapidoCent < centavos) {
                    alert('O valor recebido é menor que o valor da venda. Falta ' + formatarReais(centavos - recebidoRapidoCent) + '.');
                    return;
                }
                extraRapidoCent = extraSemTrocoCent(pagamentoSelecionado, centavos, recebidoRapidoCent,
                    !!(document.getElementById('vendaSemTroco') && document.getElementById('vendaSemTroco').checked));
            }
            // Passo 60: produto rápido fiado soma a taxa uma vez (mesmo com
            // quantidade maior que 1) e confirma mostrando o total com taxa.
            var taxaRapidoCent = pagamentoSelecionado === 'fiado' ? TAXA_FIADO_CENT : 0;
            if (taxaRapidoCent > 0) {
                if (centavos <= 0) { alert('Este produto está com valor zerado; confira o preço/desconto antes de vender fiado.'); return; }
                if (!confirm('Venda fiada de ' + p.nome + (q > 1 ? ' (' + q + 'x)' : '') + ': ' +
                    textoTaxaFiado(centavos, taxaRapidoCent) + '. Registrar o fiado?')) return;
            }
            var obs = q > 1 ? (q + 'x ' + p.nome) : p.nome;
            if (extraRapidoCent > 0) obs = (obs + ' (+ extra sem troco ' + formatarReais(extraRapidoCent) + ')').slice(0, 200);
            var ref = db.collection('vendas').doc();
            var batchVenda = db.batch();
            batchVenda.set(ref, {
                valor: (valorVendaComExtraCent(centavos, extraRapidoCent) + taxaRapidoCent) / 100,
                extraSemTroco: extraRapidoCent / 100,
                taxaFiado: taxaRapidoCent / 100,
                obs: obs,
                pagamento: pagamentoSelecionado,
                cliente: '',
                parcelasTotal: 1,
                pagamentosFiado: [],
                quitado: false,
                data: new Date().toISOString(),
                autor: (auth.currentUser && auth.currentUser.email) || ''
            });
            if (donoEstoqueRapido) {
                adicionarMovimentacaoEstoqueBatch(batchVenda, donoEstoqueRapido, -q, 'venda-rapida', ref.id, 'Venda rápida: ' + obs);
            }
            batchVenda.commit().catch(function (err) {
                alert('Erro ao guardar na nuvem: ' + err.message);
            });
            mostrarToast('✓ ' + obs + ' · ' + formatarReais(valorVendaComExtraCent(centavos, extraRapidoCent) + taxaRapidoCent) + ' · ' + nomePagamento(pagamentoSelecionado) +
                (taxaRapidoCent > 0 ? ' · inclui taxa do fiado ' + formatarReais(taxaRapidoCent) : '') +
                (extraRapidoCent > 0 ? ' · extra sem troco ' + formatarReais(extraRapidoCent) : ''), function () {
                var desfazer = db.batch();
                desfazer.delete(ref);
                if (donoEstoqueRapido) {
                    var atual = itemEstoqueCompartilhado(itemCatalogoPorId(p.id) || p) || itemCatalogoPorId(donoEstoqueRapido.id);
                    if (atual && atual.controlarEstoque && !estoqueCompartilhadoIdItem(atual)) {
                        adicionarMovimentacaoEstoqueBatch(desfazer, atual, q, 'desfazer-venda-rapida', ref.id, 'Desfazer venda rápida: ' + obs);
                    }
                }
                desfazer.commit().catch(function (err) { alert('Erro ao desfazer: ' + err.message); });
            });
            if (recebidoRapidoCent !== null) {
                if (document.getElementById('vendaRecebido')) document.getElementById('vendaRecebido').value = '';
                if (document.getElementById('vendaSemTroco')) document.getElementById('vendaSemTroco').checked = false;
                atualizarExtraVenda();
            }
            qtd = 1;
            sincronizarQtdValor();
        }

        // ---------- PRODUTOS RÁPIDOS (UNIFICADOS COM O CATÁLOGO) ----------
        function alternarPainelProdutos() {
            document.getElementById('painelProdutos').classList.toggle('hidden-app');
        }
        function dadosCatalogoRapido(nome, preco) {
            return {
                nome: nome,
                descricao: '',
                tipo: 'produto',
                preco: Math.round(preco * 100) / 100,
                codigoBarras: gerarCodigoBarras(),
                descontosQuantidade: [],
                produtoRapido: true,
                controlarEstoque: false,
                estoqueAtual: 0,
                estoqueMinimo: 0,
                estoqueCompartilhadoId: '',
                criado: new Date().toISOString(),
                autor: (auth.currentUser && auth.currentUser.email) || ''
            };
        }
        function adicionarProduto(event) {
            event.preventDefault();
            var nome = document.getElementById('prodNome').value.trim();
            var preco = parseValor(document.getElementById('prodPreco').value);
            if (!nome || !isFinite(preco) || preco <= 0) {
                alert('Informe o nome e um preço válido (ex: 0,80).');
                return;
            }
            var existente = catalogo.find(function (p) { return normalizarBusca(p.nome) === normalizarBusca(nome); });
            var operacao = existente
                ? db.collection('catalogo').doc(existente.id).update({ preco: Math.round(preco * 100) / 100, produtoRapido: true })
                : db.collection('catalogo').add(dadosCatalogoRapido(nome, preco));
            operacao.catch(function (err) { alert('Erro ao guardar o produto: ' + err.message); });
            document.getElementById('prodNome').value = '';
            document.getElementById('prodPreco').value = '';
            document.getElementById('prodNome').focus();
        }
        function adicionarSugestoes() {
            var operacoes = [['Impressão', 3], ['Xerox', 0.8], ['Impressão + plastificação', 5]].map(function (s) {
                var existente = catalogo.find(function (p) { return normalizarBusca(p.nome) === normalizarBusca(s[0]); });
                return existente
                    ? db.collection('catalogo').doc(existente.id).update({ produtoRapido: true })
                    : db.collection('catalogo').add(dadosCatalogoRapido(s[0], s[1]));
            });
            Promise.all(operacoes).catch(function (err) { alert('Erro ao adicionar sugestões: ' + err.message); });
        }
        function editarProduto(id, origem) {
            if (origem === 'catalogo') { editarCatalogo(id); return; }
            var p = produtos.find(function (x) { return x.id === id; });
            if (!p) return;
            var nome = prompt('Nome do produto:', p.nome);
            if (nome === null) return;
            var txt = prompt('Preço (R$):', Number(p.preco).toFixed(2).replace('.', ','));
            if (txt === null) return;
            var preco = parseValor(txt);
            if (!nome.trim() || !isFinite(preco) || preco <= 0) {
                alert('Nome ou preço inválido.');
                return;
            }
            var existente = catalogo.find(function (x) { return normalizarBusca(x.nome) === normalizarBusca(nome.trim()); });
            var operacao = existente
                ? db.collection('catalogo').doc(existente.id).update({ preco: Math.round(preco * 100) / 100, produtoRapido: true })
                : db.collection('catalogo').add(dadosCatalogoRapido(nome.trim(), preco));
            operacao.then(function () { return db.collection('produtos').doc(id).delete(); })
                .catch(function (err) { alert('Erro ao migrar o produto para o catálogo: ' + err.message); });
        }
        function excluirProduto(id, origem) {
            if (origem === 'catalogo') {
                var item = itemCatalogoPorId(id);
                if (!item) return;
                if (confirm('Remover "' + item.nome + '" dos botões rápidos? Ele continua no catálogo.')) {
                    db.collection('catalogo').doc(id).update({ produtoRapido: false })
                        .catch(function (err) { alert('Erro ao remover: ' + err.message); });
                }
                return;
            }
            var p = produtos.find(function (x) { return x.id === id; });
            if (!p) return;
            if (confirm('Remover o produto "' + p.nome + '" dos botões rápidos? (As vendas já registadas não mudam.)')) {
                excluirRegistroComLixeira('produtos', p).catch(function (err) { alert('Erro ao remover: ' + err.message); });
            }
        }
        function renderProdutos() {
            var grade = document.getElementById('gradeProdutos');
            if (!grade) return;
            var lista = produtosRapidosUnificados();
            document.getElementById('semProdutos').classList.toggle('hidden-app', lista.length !== 0);
            grade.innerHTML = lista.map(function (p) {
                return '<button type="button" data-id="' + escapeHtml(p.id) + '" data-origem="' + p.origemRapido + '" class="btn-prod input-bg border rounded-xl px-3 py-3 text-left active:scale-95 transition-transform">' +
                    '<div class="text-sm font-bold leading-tight">' + escapeHtml(p.nome) + '</div>' +
                    '<div class="text-xs font-mono font-bold accent-text mt-0.5">' + formatarReais(toCentavos(p.preco)) + '</div>' +
                    (p.origemRapido === 'catalogo' && usaEstoqueItem(p) ? '<div class="text-[11px] font-bold mt-0.5">' + escapeHtml(textoEstoqueItem(p)) + '</div>' : '') +
                    '</button>';
            }).join('');
            document.getElementById('listaProdutos').innerHTML = lista.map(function (p) {
                return '<div class="flex items-center justify-between gap-2 py-1.5 border-b border-subtle text-sm">' +
                    '<span class="font-semibold truncate">' + escapeHtml(p.nome) + (p.origemRapido === 'legado' ? ' <span class="text-[10px] text-subtle">(antigo)</span>' : '') + '</span>' +
                    '<span class="flex items-center gap-3 shrink-0">' +
                    '<span class="font-mono text-xs text-subtle">' + formatarReais(toCentavos(p.preco)) + '</span>' +
                    '<button type="button" data-id="' + escapeHtml(p.id) + '" data-origem="' + p.origemRapido + '" class="btn-prod-edit text-subtle p-1" title="Editar"><i class="fa-solid fa-pen"></i></button>' +
                    '<button type="button" data-id="' + escapeHtml(p.id) + '" data-origem="' + p.origemRapido + '" class="btn-prod-del text-subtle hover:text-red-500 p-1" title="Remover dos rápidos"><i class="fa-solid fa-trash-can"></i></button>' +
                    '</span></div>';
            }).join('');
        }

        // ---------- ORÇAMENTOS, CATÁLOGO E CÓDIGO DE BARRAS ----------
        function normalizarBusca(texto) {
            return String(texto || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
        }
        function digitoVerificadorEAN13(base12) {
            var soma = 0;
            for (var i = 0; i < 12; i++) soma += Number(base12[i]) * (i % 2 === 0 ? 1 : 3);
            return String((10 - (soma % 10)) % 10);
        }
        function gerarCodigoBarras() {
            var codigo = '';
            do {
                var base = '789' + String(Date.now()).slice(-6) + String(Math.floor(Math.random() * 1000)).padStart(3, '0');
                codigo = base + digitoVerificadorEAN13(base);
            } while (catalogo.some(function (p) { return p.codigoBarras === codigo; }));
            return codigo;
        }
        function codigoBarrasSVG(codigo) {
            codigo = String(codigo || '').replace(/\D/g, '');
            if (!/^\d{13}$/.test(codigo)) return '<div class="text-xs font-bold text-subtle">Código de barras inválido</div>';
            var L = ['0001101','0011001','0010011','0111101','0100011','0110001','0101111','0111011','0110111','0001011'];
            var G = ['0100111','0110011','0011011','0100001','0011101','0111001','0000101','0010001','0001001','0010111'];
            var R = ['1110010','1100110','1101100','1000010','1011100','1001110','1010000','1000100','1001000','1110100'];
            var paridades = ['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG','LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'];
            var bits = '101';
            var paridade = paridades[Number(codigo[0])];
            for (var i = 1; i <= 6; i++) bits += (paridade[i - 1] === 'L' ? L : G)[Number(codigo[i])];
            bits += '01010';
            for (var j = 7; j <= 12; j++) bits += R[Number(codigo[j])];
            bits += '101';
            var barras = '';
            for (var x = 0; x < bits.length; x++) {
                if (bits[x] !== '1') continue;
                var guarda = x < 3 || (x >= 45 && x <= 49) || x >= 92;
                barras += '<rect x="' + (9 + x) + '" y="2" width="1" height="' + (guarda ? 52 : 46) + '" fill="#111827"/>';
            }
            return '<svg class="codigo-barras-svg" viewBox="0 0 113 72" role="img" aria-label="Código de barras ' + codigo + '" xmlns="http://www.w3.org/2000/svg">' +
                '<rect width="113" height="72" fill="#ffffff"/>' + barras +
                '<text x="56.5" y="68" text-anchor="middle" font-family="monospace" font-size="9" letter-spacing="1.5" fill="#111827">' + codigo + '</text></svg>';
        }
        function nomeTipoCatalogo(tipo) { return tipo === 'servico' ? 'Serviço' : 'Produto'; }
        function descontosDoItem(item) {
            return (Array.isArray(item && item.descontosQuantidade) ? item.descontosQuantidade : [])
                .filter(function (d) { return Number(d.quantidadeMinima) > 0 && Number(d.percentual) > 0; })
                .sort(function (a, b) { return Number(a.quantidadeMinima) - Number(b.quantidadeMinima); });
        }
        function textoDescontos(item) {
            var descontos = descontosDoItem(item);
            if (!descontos.length) return 'Sem desconto por quantidade';
            return descontos.map(function (d) {
                return Number(d.quantidadeMinima) + '+ un.: ' + Number(d.percentual).toLocaleString('pt-BR') + '% off';
            }).join(' · ');
        }
        function descontoAplicavel(item, quantidade) {
            var aplicaveis = descontosDoItem(item).filter(function (d) { return quantidade >= Number(d.quantidadeMinima); });
            if (!aplicaveis.length) return 0;
            aplicaveis.sort(function (a, b) {
                if (Number(b.quantidadeMinima) !== Number(a.quantidadeMinima)) return Number(b.quantidadeMinima) - Number(a.quantidadeMinima);
                return Number(b.percentual) - Number(a.percentual);
            });
            return Math.min(100, Math.max(0, Number(aplicaveis[0].percentual) || 0));
        }
        function calcularItemOrcamento(item, quantidade) {
            var qtdItem = Math.max(1, Math.floor(Number(quantidade) || 1));
            var unitario = toCentavos(item.preco);
            var bruto = unitario * qtdItem;
            var percentual = descontoAplicavel(item, qtdItem);
            var desconto = Math.round(bruto * percentual / 100);
            return { quantidade: qtdItem, unitario: unitario, bruto: bruto, percentual: percentual, desconto: desconto, total: bruto - desconto };
        }
        function itemCatalogoPorId(id) {
            return catalogo.find(function (p) { return p.id === id; });
        }
        function filtrarCatalogo(termo) {
            var busca = normalizarBusca(termo);
            var digitos = String(termo || '').replace(/\D/g, '');
            if (!busca) return catalogo.slice();
            return catalogo.filter(function (p) {
                return normalizarBusca(p.nome).indexOf(busca) !== -1 ||
                    normalizarBusca(p.descricao).indexOf(busca) !== -1 ||
                    (digitos && String(p.codigoBarras || '').indexOf(digitos) !== -1);
            });
        }
        // Passo 56: sub-abas dentro da aba Catálogo (Produtos, Cadastrar,
        // Ajuste de preços e Estoque). Só organização: nenhum dado muda.
        // Passo 57: quinta sub-aba, Descrições (editar várias de uma vez).
        var SUBABAS_CATALOGO = ['produtos', 'cadastrar', 'ajuste', 'descricoes', 'estoque'];
        var subabaCatalogoAtual = 'produtos';
        function trocarSubabaCatalogo(nome) {
            if (SUBABAS_CATALOGO.indexOf(nome) === -1) nome = 'produtos';
            subabaCatalogoAtual = nome;
            SUBABAS_CATALOGO.forEach(function (sub) {
                var painel = document.getElementById('subabaCatalogoPainel-' + sub);
                if (painel) painel.classList.toggle('hidden-app', sub !== nome);
                var btn = document.getElementById('subabaCatalogoBtn-' + sub);
                if (btn) {
                    var ativo = sub === nome;
                    btn.classList.toggle('accent-bg', ativo);
                    btn.classList.toggle('text-white', ativo);
                    btn.classList.toggle('text-subtle', !ativo);
                    btn.setAttribute('aria-selected', ativo ? 'true' : 'false');
                }
            });
            if (nome === 'ajuste') { atualizarPainelAjustePrecos(); renderListaAjustePrecos(); }
            if (nome === 'descricoes') { renderListaDescricoes(); renderEditorDescricoes(); }
            if (nome === 'estoque' && typeof renderHistoricoEstoque === 'function') renderHistoricoEstoque();
        }
        function renderListaAjustePrecos() {
            var alvo = document.getElementById('listaAjustePrecos');
            if (!alvo) return;
            var campoBusca = document.getElementById('buscaAjustePreco');
            var lista = filtrarCatalogo(campoBusca ? campoBusca.value : '').slice().sort(function (a, b) {
                return String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR');
            });
            alvo.innerHTML = lista.length === 0
                ? '<div class="py-6 text-center text-subtle text-xs italic">Nenhum produto/serviço encontrado para selecionar.</div>'
                : lista.map(function (p) {
                    return '<label class="flex items-center gap-3 input-bg border rounded-2xl px-3 py-2.5 cursor-pointer">' +
                        '<input type="checkbox" class="check-ajuste-preco w-4 h-4 shrink-0" data-id="' + escapeHtml(p.id) + '"' +
                        (ajustePrecoSelecionados[p.id] ? ' checked' : '') +
                        ' onchange="alternarSelecaoAjustePreco(this)">' +
                        '<span class="min-w-0 flex-1"><span class="block font-bold text-sm break-words">' + escapeHtml(p.nome) + '</span>' +
                        '<span class="block text-[11px] text-subtle font-bold">' + nomeTipoCatalogo(p.tipo) + '</span></span>' +
                        '<span class="font-mono font-black accent-text whitespace-nowrap">' + formatarReais(toCentavos(p.preco)) + '</span></label>';
                }).join('');
        }
        // Passo 55: ajuste de preços do catálogo (um por vez ou vários com
        // o mesmo novo preço). Só o campo preco é atualizado.
        var ajustePrecoSelecionados = {};
        function precoAjusteCentavos(texto) {
            var valor = parseValor(texto);
            if (!isFinite(valor) || valor <= 0) return 0;
            return Math.round(valor * 100);
        }
        function idsAjustePrecoSelecionados() {
            return Object.keys(ajustePrecoSelecionados).filter(function (id) {
                return ajustePrecoSelecionados[id] && itemCatalogoPorId(id);
            });
        }
        function atualizarPainelAjustePrecos() {
            var select = document.getElementById('ajustePrecoItem');
            if (select) {
                var atual = select.value;
                var ordenado = catalogo.slice().sort(function (a, b) {
                    return String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR');
                });
                select.innerHTML = '<option value="">Escolha um produto/serviço...</option>' + ordenado.map(function (item) {
                    return '<option value="' + escapeHtml(item.id) + '">' + escapeHtml(item.nome) + ' — ' +
                        formatarReais(toCentavos(item.preco)) + '</option>';
                }).join('');
                if (atual && itemCatalogoPorId(atual)) select.value = atual;
            }
            var contador = document.getElementById('ajustePrecoContador');
            if (contador) {
                var qtd = idsAjustePrecoSelecionados().length;
                contador.textContent = qtd + ' selecionado(s) para ajuste em lote';
            }
        }
        function alternarSelecaoAjustePreco(checkbox) {
            if (!checkbox) return;
            if (checkbox.checked) ajustePrecoSelecionados[checkbox.dataset.id] = true;
            else delete ajustePrecoSelecionados[checkbox.dataset.id];
            atualizarPainelAjustePrecos();
        }
        function selecionarVisiveisAjustePreco() {
            var campoBusca = document.getElementById('buscaAjustePreco');
            filtrarCatalogo(campoBusca ? campoBusca.value : '').forEach(function (item) { ajustePrecoSelecionados[item.id] = true; });
            atualizarPainelAjustePrecos();
            renderListaAjustePrecos();
        }
        function limparSelecaoAjustePreco() {
            ajustePrecoSelecionados = {};
            atualizarPainelAjustePrecos();
            renderListaAjustePrecos();
        }
        function aplicarAjustePrecoIndividual() {
            var id = document.getElementById('ajustePrecoItem').value;
            var item = itemCatalogoPorId(id);
            if (!item) { alert('Escolha o produto/serviço que vai mudar de preço.'); return; }
            var centavos = precoAjusteCentavos(document.getElementById('ajustePrecoIndividual').value);
            if (!centavos) { alert('Informe um novo preço válido, maior que zero. Ex: 35,00'); return; }
            if (!confirm('Mudar o preço de "' + item.nome + '" de ' + formatarReais(toCentavos(item.preco)) +
                ' para ' + formatarReais(centavos) + '?')) return;
            db.collection('catalogo').doc(item.id).update({ preco: centavos / 100 }).then(function () {
                document.getElementById('ajustePrecoIndividual').value = '';
                mostrarToast('Preço de "' + item.nome + '" atualizado para ' + formatarReais(centavos) + '.');
            }).catch(function (err) { alert('Erro ao ajustar o preço: ' + err.message); });
        }
        function aplicarAjustePrecoVarios() {
            var ids = idsAjustePrecoSelecionados();
            if (!ids.length) { alert('Marque pelo menos um produto na lista para ajustar em lote.'); return; }
            var centavos = precoAjusteCentavos(document.getElementById('ajustePrecoVarios').value);
            if (!centavos) { alert('Informe um novo preço válido, maior que zero. Ex: 35,00'); return; }
            if (!confirm('Colocar o preço de ' + formatarReais(centavos) + ' em ' + ids.length +
                ' produto(s) selecionado(s)? Todos ficarão com esse mesmo preço.')) return;
            var batch = db.batch();
            ids.forEach(function (id) {
                batch.update(db.collection('catalogo').doc(id), { preco: centavos / 100 });
            });
            batch.commit().then(function () {
                ajustePrecoSelecionados = {};
                document.getElementById('ajustePrecoVarios').value = '';
                atualizarPainelAjustePrecos();
                renderListaAjustePrecos();
                renderCatalogo();
                mostrarToast(ids.length + ' produto(s) atualizado(s) para ' + formatarReais(centavos) + '.');
            }).catch(function (err) { alert('Erro ao ajustar os preços: ' + err.message); });
        }
// Passo 57: sub-aba Descrições — editar a descrição de vários
        // produtos ao mesmo tempo e salvar todas de uma vez (batch, só o
        // campo descricao). Seleção e rascunhos ficam em memória e
        // sobrevivem à busca/re-renderização enquanto estiver na sub-aba.
        var LIMITE_DESCRICAO = 500;
        var descricoesSelecionados = {};
        var descricoesRascunhos = {};
        function descricaoAtualItem(item) { return String((item && item.descricao) || ''); }
        function textoRascunhoDescricao(id) {
            if (Object.prototype.hasOwnProperty.call(descricoesRascunhos, id)) return descricoesRascunhos[id];
            return descricaoAtualItem(itemCatalogoPorId(id));
        }
        function idsDescricoesSelecionados() {
            return Object.keys(descricoesSelecionados).filter(function (id) {
                return descricoesSelecionados[id] && itemCatalogoPorId(id);
            });
        }
        function descricoesAlteradas() {
            return idsDescricoesSelecionados().map(function (id) {
                var item = itemCatalogoPorId(id);
                return { id: id, item: item, descricao: textoRascunhoDescricao(id).trim().slice(0, LIMITE_DESCRICAO) };
            }).filter(function (d) {
                return d.descricao !== descricaoAtualItem(d.item).trim();
            });
        }
        function atualizarPainelDescricoes() {
            var contador = document.getElementById('descricoesContador');
            if (contador) contador.textContent = idsDescricoesSelecionados().length + ' selecionado(s) para editar descrição';
            var resumo = document.getElementById('descricoesResumo');
            if (resumo) {
                var alteradas = descricoesAlteradas().length;
                resumo.textContent = alteradas ? alteradas + ' descrição(ões) alterada(s) para salvar' : 'nenhuma alteração para salvar';
            }
        }
        function renderListaDescricoes() {
            var alvo = document.getElementById('listaDescricoes');
            if (!alvo) return;
            var campoBusca = document.getElementById('buscaDescricoes');
            var lista = filtrarCatalogo(campoBusca ? campoBusca.value : '').slice().sort(function (a, b) {
                return String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR');
            });
            alvo.innerHTML = lista.length === 0
                ? '<div class="py-6 text-center text-subtle text-xs italic">Nenhum produto/serviço encontrado para selecionar.</div>'
                : lista.map(function (p) {
                    var temDescricao = descricaoAtualItem(p).trim() !== '';
                    return '<label class="flex items-center gap-3 input-bg border rounded-2xl px-3 py-2.5 cursor-pointer">' +
                        '<input type="checkbox" class="check-descricao w-4 h-4 shrink-0" data-id="' + escapeHtml(p.id) + '"' +
                        (descricoesSelecionados[p.id] ? ' checked' : '') +
                        ' onchange="alternarSelecaoDescricao(this)">' +
                        '<span class="min-w-0 flex-1"><span class="block font-bold text-sm break-words">' + escapeHtml(p.nome) + '</span>' +
                        '<span class="block text-[11px] text-subtle font-bold">' + nomeTipoCatalogo(p.tipo) + '</span></span>' +
                        '<span class="text-[11px] font-bold whitespace-nowrap ' + (temDescricao ? 'accent-text' : 'text-subtle') + '">' +
                        (temDescricao ? 'Com descrição' : 'Sem descrição') + '</span></label>';
                }).join('');
            atualizarPainelDescricoes();
        }
        function renderEditorDescricoes() {
            var alvo = document.getElementById('editorDescricoes');
            if (!alvo) return;
            var itens = idsDescricoesSelecionados().map(itemCatalogoPorId).sort(function (a, b) {
                return String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR');
            });
            alvo.innerHTML = itens.length === 0
                ? '<div class="py-4 text-center text-subtle text-xs italic">Marque pelo menos um produto na lista acima para escrever a descrição dele aqui.</div>'
                : itens.map(function (p) {
                    var texto = textoRascunhoDescricao(p.id);
                    return '<div class="card-bg border rounded-2xl p-3 space-y-2">' +
                        '<div class="font-black text-sm break-words">' + escapeHtml(p.nome) + '</div>' +
                        '<textarea rows="4" maxlength="' + LIMITE_DESCRICAO + '" data-id="' + escapeHtml(p.id) + '"' +
                        ' oninput="atualizarRascunhoDescricao(this)"' +
                        ' placeholder="Ex: Caneca de cerâmica 325 ml, personalizada com foto e nome. Prazo de produção: 2 dias úteis."' +
                        ' class="w-full input-bg border rounded-xl px-3 py-2 text-sm">' + escapeHtml(texto) + '</textarea>' +
                        '<div class="text-[11px] text-subtle text-right">' + texto.length + '/' + LIMITE_DESCRICAO + ' caracteres</div></div>';
                }).join('');
            atualizarPainelDescricoes();
        }
        function atualizarRascunhoDescricao(textarea) {
            if (!textarea || !textarea.dataset) return;
            var texto = String(textarea.value || '').slice(0, LIMITE_DESCRICAO);
            descricoesRascunhos[textarea.dataset.id] = texto;
            var contador = textarea.nextElementSibling;
            if (contador) contador.textContent = texto.length + '/' + LIMITE_DESCRICAO + ' caracteres';
            atualizarPainelDescricoes();
        }
        function alternarSelecaoDescricao(checkbox) {
            if (!checkbox) return;
            var id = checkbox.dataset.id;
            if (checkbox.checked) {
                descricoesSelecionados[id] = true;
                if (!Object.prototype.hasOwnProperty.call(descricoesRascunhos, id)) {
                    descricoesRascunhos[id] = descricaoAtualItem(itemCatalogoPorId(id));
                }
            } else {
                delete descricoesSelecionados[id];
            }
            renderEditorDescricoes();
        }
        function selecionarVisiveisDescricoes() {
            var campoBusca = document.getElementById('buscaDescricoes');
            filtrarCatalogo(campoBusca ? campoBusca.value : '').forEach(function (item) {
                descricoesSelecionados[item.id] = true;
                if (!Object.prototype.hasOwnProperty.call(descricoesRascunhos, item.id)) {
                    descricoesRascunhos[item.id] = descricaoAtualItem(item);
                }
            });
            renderListaDescricoes();
            renderEditorDescricoes();
        }
        function limparSelecaoDescricoes() {
            descricoesSelecionados = {};
            renderListaDescricoes();
            renderEditorDescricoes();
        }
        function salvarTodasDescricoes() {
            if (!idsDescricoesSelecionados().length) { alert('Marque pelo menos um produto na lista para editar a descrição.'); return; }
            var alteradas = descricoesAlteradas();
            if (!alteradas.length) { alert('Nenhuma descrição foi alterada. Escreva ou apague o texto de pelo menos um produto selecionado.'); return; }
            if (!confirm('Salvar ' + alteradas.length + ' descrição(ões) alterada(s) de uma vez? ' +
                'Só a descrição desses produtos muda.')) return;
            var batch = db.batch();
            alteradas.forEach(function (d) {
                batch.update(db.collection('catalogo').doc(d.id), { descricao: d.descricao });
            });
            batch.commit().then(function () {
                alteradas.forEach(function (d) {
                    d.item.descricao = d.descricao;
                    descricoesRascunhos[d.id] = d.descricao;
                });
                renderListaDescricoes();
                renderEditorDescricoes();
                renderCatalogo();
                mostrarToast(alteradas.length + ' descrição(ões) salva(s) com sucesso.');
            }).catch(function (err) { alert('Erro ao salvar as descrições: ' + err.message); });
        }
        function adicionarLinhaDesconto(quantidade, percentual) {
            var alvo = document.getElementById('descontosQuantidade');
            if (!alvo) return;
            var linha = document.createElement('div');
            linha.className = 'desconto-linha grid grid-cols-[1fr_1fr_auto] gap-2 items-end';
            linha.innerHTML =
                '<label class="block"><span class="block text-[11px] font-bold text-subtle mb-1">A partir de (un.)</span>' +
                '<input type="number" min="1" step="1" inputmode="numeric" data-campo="quantidade" value="' + escapeHtml(quantidade || '') + '" placeholder="Ex: 10" class="w-full input-bg border rounded-xl px-3 py-2 text-sm"></label>' +
                '<label class="block"><span class="block text-[11px] font-bold text-subtle mb-1">Desconto (%)</span>' +
                '<input type="number" min="0" max="100" step="0.01" inputmode="decimal" data-campo="percentual" value="' + escapeHtml(percentual || '') + '" placeholder="Ex: 5" class="w-full input-bg border rounded-xl px-3 py-2 text-sm"></label>' +
                '<button type="button" class="btn-remover-desconto input-bg border rounded-xl px-3 py-2 text-sm font-bold" title="Remover desconto" aria-label="Remover desconto"><i class="fa-solid fa-trash-can"></i></button>';
            alvo.appendChild(linha);
        }
        function lerDescontosFormulario() {
            var descontos = [];
            var linhas = document.querySelectorAll('.desconto-linha');
            for (var i = 0; i < linhas.length; i++) {
                var qtdTxt = linhas[i].querySelector('[data-campo="quantidade"]').value.trim();
                var percTxt = linhas[i].querySelector('[data-campo="percentual"]').value.trim();
                if (!qtdTxt && !percTxt) continue;
                var quantidade = Math.floor(Number(qtdTxt));
                var percentual = parseValor(percTxt);
                if (!quantidade || quantidade < 1 || !isFinite(percentual) || percentual <= 0 || percentual > 100) return null;
                descontos.push({ quantidadeMinima: quantidade, percentual: Math.round(percentual * 100) / 100 });
            }
            descontos.sort(function (a, b) { return a.quantidadeMinima - b.quantidadeMinima; });
            return descontos;
        }

        // Passo 44: estoque compartilhado. O item principal guarda o estoque
        // físico; opções (ex.: preto e branco/colorido do mesmo papel) apontam
        // para ele em estoqueCompartilhadoId e não guardam estoque próprio.
        function estoqueCompartilhadoIdItem(item) {
            return item && typeof item.estoqueCompartilhadoId === 'string' ? item.estoqueCompartilhadoId.trim() : '';
        }
        function itemEstoqueCompartilhado(item, lista) {
            if (!item) return null;
            var compartilhadoId = estoqueCompartilhadoIdItem(item);
            if (!compartilhadoId) return item.controlarEstoque ? item : null;
            if (compartilhadoId === item.id) return null;
            var principal = (lista || catalogo).find(function (x) { return x && x.id === compartilhadoId; });
            if (!principal || estoqueCompartilhadoIdItem(principal) || !principal.controlarEstoque) return null;
            return principal;
        }
        function usaEstoqueItem(item, lista) {
            return !!itemEstoqueCompartilhado(item, lista);
        }
        function dependentesEstoque(id) {
            return catalogo.filter(function (item) { return estoqueCompartilhadoIdItem(item) === id; });
        }
        // Passo 45: o saldo interno pode ficar negativo (falta no controle).
        // estoqueSaldoItem é o saldo bruto; estoqueAtualItem é o disponível
        // mostrado na tela (nunca abaixo de zero) e faltaEstoqueItem é o
        // déficit que as próximas entradas cobrem primeiro.
        function estoqueSaldoItem(item, lista) {
            var dono = itemEstoqueCompartilhado(item, lista);
            return dono ? Math.floor(Number(dono.estoqueAtual) || 0) : 0;
        }
        function estoqueAtualItem(item, lista) {
            return Math.max(0, estoqueSaldoItem(item, lista));
        }
        function faltaEstoqueItem(item, lista) {
            return Math.max(0, -estoqueSaldoItem(item, lista));
        }
        var ORIGENS_MOVIMENTACAO_ESTOQUE = ['venda-rapida', 'desfazer-venda-rapida', 'balcao', 'desfazer-balcao',
            'orcamento-pedido', 'devolver-pedido', 'compra', 'compra-edicao', 'compra-exclusao',
            'compra-restauracao', 'pedido-restauracao', 'ajuste-manual', 'cadastro', 'ajuste-cadastro'];
        function nomeOrigemMovimentacaoEstoque(origem) {
            return {
                'venda-rapida': 'Venda rápida',
                'desfazer-venda-rapida': 'Desfazer venda rápida',
                'balcao': 'Balcão',
                'desfazer-balcao': 'Desfazer balcão',
                'orcamento-pedido': 'Orçamento virou pedido',
                'devolver-pedido': 'Devolução de pedido',
                'compra': 'Compra',
                'compra-edicao': 'Edição de compra',
                'compra-exclusao': 'Exclusão de compra',
                'compra-restauracao': 'Compra restaurada',
                'pedido-restauracao': 'Pedido restaurado',
                'ajuste-manual': 'Ajuste manual',
                'cadastro': 'Cadastro',
                'ajuste-cadastro': 'Ajuste no cadastro'
            }[origem] || origem || 'Movimentação';
        }
        // Única porta de alteração operacional de saldo: increment atômico no
        // item principal + registro do histórico, sempre no mesmo batch da
        // operação principal. Delta zero nunca gera movimentação.
        function adicionarMovimentacaoEstoqueBatch(batch, dono, delta, origem, referenciaId, descricao) {
            var deltaInteiro = Math.trunc(Number(delta) || 0);
            if (!batch || !dono || !dono.id || !deltaInteiro) return false;
            if (ORIGENS_MOVIMENTACAO_ESTOQUE.indexOf(origem) === -1) return false;
            batch.update(db.collection('catalogo').doc(dono.id), {
                estoqueAtual: firebase.firestore.FieldValue.increment(deltaInteiro)
            });
            batch.set(db.collection('movimentacoesEstoque').doc(), {
                catalogoId: String(dono.id).slice(0, 128),
                itemNome: String(dono.nome || 'Item do catálogo').slice(0, 100),
                delta: deltaInteiro,
                saldoConhecidoAntes: Math.floor(Number(dono.estoqueAtual) || 0),
                origem: origem,
                referenciaId: String(referenciaId || '').slice(0, 128),
                descricao: String(descricao || '').slice(0, 300),
                autor: autorAtualEmail().slice(0, 200),
                criado: new Date().toISOString()
            });
            return true;
        }
        // Só o registro do histórico, para o cadastro inicial (o item nasce
        // com o saldo inicial gravado no próprio documento, no mesmo batch).
        function adicionarRegistroMovimentacaoEstoqueBatch(batch, dono, delta, origem, referenciaId, descricao, saldoConhecidoAntes) {
            var deltaInteiro = Math.trunc(Number(delta) || 0);
            if (!batch || !dono || !dono.id || !deltaInteiro) return false;
            if (ORIGENS_MOVIMENTACAO_ESTOQUE.indexOf(origem) === -1) return false;
            batch.set(db.collection('movimentacoesEstoque').doc(), {
                catalogoId: String(dono.id).slice(0, 128),
                itemNome: String(dono.nome || 'Item do catálogo').slice(0, 100),
                delta: deltaInteiro,
                saldoConhecidoAntes: Math.floor(Number(saldoConhecidoAntes) || 0),
                origem: origem,
                referenciaId: String(referenciaId || '').slice(0, 128),
                descricao: String(descricao || '').slice(0, 300),
                autor: autorAtualEmail().slice(0, 200),
                criado: new Date().toISOString()
            });
            return true;
        }
        function estoqueMinimoItem(item, lista) {
            var dono = itemEstoqueCompartilhado(item, lista);
            return dono ? Math.max(0, Math.floor(Number(dono.estoqueMinimo) || 0)) : 0;
        }
        function textoEstoqueItem(item, lista) {
            if (!item) return 'Estoque não controlado';
            var compartilhadoId = estoqueCompartilhadoIdItem(item);
            var dono = itemEstoqueCompartilhado(item, lista);
            if (compartilhadoId && !dono) return '⚠️ Estoque compartilhado indisponível: o item principal não foi encontrado ou não controla estoque';
            if (!dono) return 'Estoque não controlado';
            var atual = estoqueAtualItem(item, lista);
            var falta = faltaEstoqueItem(item, lista);
            var minimo = estoqueMinimoItem(item, lista);
            var prefixo = compartilhadoId ? 'Estoque compartilhado com ' + (dono.nome || 'item principal') : 'Estoque';
            if (falta > 0) return '⚠️ ' + prefixo + ' zerado · faltam ' + falta + ' no controle · mínimo ' + minimo;
            if (atual <= 0) return '⚠️ ' + prefixo + ' zerado · mínimo ' + minimo;
            if (atual <= minimo) return '⚠️ ' + prefixo + ' baixo: ' + atual + ' · mínimo ' + minimo;
            return prefixo + ': ' + atual + ' · mínimo ' + minimo;
        }
        // Soma quantidades por item principal: preto e branco + colorido do
        // mesmo papel viram uma baixa só no estoque compartilhado.
        function agregarBaixasEstoque(entradas) {
            var porPrincipal = {};
            var ordem = [];
            (entradas || []).forEach(function (entrada) {
                if (!entrada) return;
                var dono = itemEstoqueCompartilhado(entrada.item);
                var qtd = Math.max(0, Math.floor(Number(entrada.quantidade) || 0));
                if (!dono || !qtd) return;
                if (!porPrincipal[dono.id]) {
                    porPrincipal[dono.id] = { catalogoId: dono.id, item: dono, quantidade: 0 };
                    ordem.push(porPrincipal[dono.id]);
                }
                porPrincipal[dono.id].quantidade += qtd;
            });
            return ordem;
        }
        function faltasEstoqueAgregadas(entradas) {
            return agregarBaixasEstoque(entradas)
                .filter(function (baixa) { return estoqueAtualItem(baixa.item) < baixa.quantidade; })
                .map(function (baixa) {
                    var falta = faltaEstoqueItem(baixa.item);
                    return baixa.item.nome + ' (tem ' + estoqueAtualItem(baixa.item) + ' disponível' +
                        (falta ? ', já faltam ' + falta + ' no controle' : '') + ', precisa ' + baixa.quantidade + ')';
                });
        }
        function atualizarOpcoesEstoqueCompartilhado(selecionado) {
            var select = document.getElementById('catalogoEstoqueCompartilhado');
            if (!select) return;
            var atual = selecionado != null ? selecionado : select.value;
            var principais = catalogo.filter(function (item) {
                return item.controlarEstoque && !estoqueCompartilhadoIdItem(item) && item.id !== editandoCatalogoId;
            });
            var html = '<option value="">Nenhum — estoque próprio ou sem controle</option>' + principais.map(function (item) {
                return '<option value="' + escapeHtml(item.id) + '">' + escapeHtml(item.nome || '') + ' · ' + escapeHtml(textoEstoqueItem(item)) + '</option>';
            }).join('');
            if (atual && !principais.some(function (item) { return item.id === atual; })) {
                html += '<option value="' + escapeHtml(atual) + '">Item principal indisponível — escolha outro ou nenhum</option>';
            }
            select.innerHTML = html;
            select.value = atual || '';
            atualizarCamposEstoqueCatalogo();
        }
        function atualizarCamposEstoqueCatalogo() {
            var select = document.getElementById('catalogoEstoqueCompartilhado');
            var controlar = document.getElementById('catalogoControlarEstoque');
            var atualEl = document.getElementById('catalogoEstoqueAtual');
            var minimoEl = document.getElementById('catalogoEstoqueMinimo');
            if (!select || !controlar || !atualEl || !minimoEl) return;
            var compartilhado = !!select.value;
            if (compartilhado) {
                controlar.checked = false;
                atualEl.value = '';
                minimoEl.value = '';
            }
            controlar.disabled = compartilhado;
            atualEl.disabled = compartilhado;
            minimoEl.disabled = compartilhado;
        }
        function ajustarEstoqueCatalogo(id, sinal) {
            var item = itemCatalogoPorId(id);
            var dono = itemEstoqueCompartilhado(item);
            if (!item || !dono) return;
            var rotulo = sinal > 0 ? 'entrada' : 'saída';
            var nomeEstoque = dono.id === item.id ? item.nome : item.nome + ' (estoque compartilhado com ' + dono.nome + ')';
            var resposta = prompt('Quantidade de ' + rotulo + ' de estoque para "' + nomeEstoque + '":', '1');
            if (resposta === null) return;
            var qtd = Math.floor(Number(String(resposta).replace(',', '.')));
            if (!isFinite(qtd) || qtd <= 0 || qtd > 1000000) { alert('Informe uma quantidade entre 1 e 1.000.000.'); return; }
            if (sinal < 0 && estoqueAtualItem(dono) < qtd &&
                !confirm('Estoque insuficiente de "' + nomeEstoque + '": tem ' + estoqueAtualItem(dono) + ' disponível' +
                    (faltaEstoqueItem(dono) ? ' e já faltam ' + faltaEstoqueItem(dono) + ' no controle' : '') +
                    ', e a saída é de ' + qtd + '. Registrar mesmo assim? O disponível fica em zero e a falta fica registrada até a próxima entrada cobrir.')) return;
            var batch = db.batch();
            adicionarMovimentacaoEstoqueBatch(batch, dono, sinal * qtd, 'ajuste-manual', item.id,
                (sinal > 0 ? 'Entrada manual: ' : 'Saída manual: ') + nomeEstoque);
            var saldoPrevisto = estoqueSaldoItem(dono) + sinal * qtd;
            batch.commit()
                .then(function () {
                    mostrarToast(saldoPrevisto < 0
                        ? 'Estoque de ' + dono.nome + ': 0 disponível · faltam ' + (-saldoPrevisto) + ' no controle.'
                        : 'Estoque de ' + dono.nome + ': ' + saldoPrevisto + ' disponível.');
                })
                .catch(function (err) { alert('Erro ao ajustar estoque: ' + err.message); });
        }
        function baixasEstoqueOrcamento(orcamento) {
            return agregarBaixasEstoque((orcamento.itens || []).map(function (i) {
                return { item: itemCatalogoPorId(i.catalogoId), quantidade: i.quantidade };
            }));
        }
        // Devolução da baixa de um pedido aberto, no batch de quem chama
        // (cancelar/excluir). Não devolve duas vezes: respeita estoqueDevolvido.
        function adicionarDevolucaoEstoquePedidoBatch(batch, pedido, descricao) {
            if (!pedido || pedido.estoqueDevolvido || !Array.isArray(pedido.estoqueBaixado) || !pedido.estoqueBaixado.length) {
                return [];
            }
            var baixas = agregarBaixasEstoque(pedido.estoqueBaixado.map(function (baixa) {
                return { item: itemCatalogoPorId(baixa.catalogoId), quantidade: baixa.quantidade };
            }));
            baixas.forEach(function (baixa) {
                adicionarMovimentacaoEstoqueBatch(batch, baixa.item, baixa.quantidade, 'devolver-pedido', pedido.id, descricao);
            });
            return baixas;
        }
        function limparFormularioCatalogo() {
            editandoCatalogoId = null;
            document.getElementById('catalogoNome').value = '';
            document.getElementById('catalogoDescricao').value = '';
            document.getElementById('catalogoTipo').value = 'produto';
            document.getElementById('catalogoPreco').value = '';
            document.getElementById('catalogoProdutoRapido').checked = false;
            document.getElementById('catalogoControlarEstoque').checked = false;
            document.getElementById('catalogoEstoqueAtual').value = '';
            document.getElementById('catalogoEstoqueMinimo').value = '';
            atualizarOpcoesEstoqueCompartilhado('');
            document.getElementById('descontosQuantidade').innerHTML = '';
            adicionarLinhaDesconto('', '');
            document.getElementById('catalogoCodigoPreview').innerHTML = '<span class="text-xs text-subtle font-medium">O código de barras será criado automaticamente ao salvar.</span>';
            document.getElementById('btnSalvarCatalogo').innerHTML = '<i class="fa-solid fa-barcode"></i> Cadastrar e gerar código';
            document.getElementById('btnCancelarCatalogo').classList.add('hidden-app');
        }
        function cancelarEdicaoCatalogo() {
            limparFormularioCatalogo();
            trocarSubabaCatalogo('produtos');
        }
        function salvarCatalogo(event) {
            event.preventDefault();
            var nome = document.getElementById('catalogoNome').value.trim();
            var descricao = document.getElementById('catalogoDescricao').value.trim();
            var tipo = document.getElementById('catalogoTipo').value;
            var preco = parseValor(document.getElementById('catalogoPreco').value);
            var produtoRapido = document.getElementById('catalogoProdutoRapido').checked;
            var controlarEstoque = document.getElementById('catalogoControlarEstoque').checked;
            var estoqueAtual = Math.floor(Number(document.getElementById('catalogoEstoqueAtual').value) || 0);
            var estoqueMinimo = Math.floor(Number(document.getElementById('catalogoEstoqueMinimo').value) || 0);
            var estoqueCompartilhadoId = document.getElementById('catalogoEstoqueCompartilhado').value || '';
            var descontos = lerDescontosFormulario();
            if (!nome || !isFinite(preco) || preco <= 0) { alert('Informe o nome e um preço válido.'); return; }
            if (descontos === null) { alert('Confira os descontos por quantidade: informe quantidade e percentual de 0 a 100.'); return; }
            if (estoqueAtual < -1000000 || estoqueAtual > 1000000) { alert('Estoque atual precisa ficar entre -1.000.000 e 1.000.000. Valor negativo significa falta no controle.'); return; }
            if (estoqueMinimo < 0 || estoqueMinimo > 1000000) { alert('Estoque mínimo precisa ficar entre 0 e 1.000.000.'); return; }
            var duplicado = catalogo.some(function (p) {
                return p.id !== editandoCatalogoId && normalizarBusca(p.nome) === normalizarBusca(nome);
            });
            if (duplicado) { alert('Já existe um produto/serviço com esse nome no catálogo.'); return; }
            var existente = editandoCatalogoId ? itemCatalogoPorId(editandoCatalogoId) : null;
            var dependentes = editandoCatalogoId ? dependentesEstoque(editandoCatalogoId) : [];
            if (dependentes.length && (estoqueCompartilhadoId || !controlarEstoque)) {
                alert('Este item é o estoque principal de ' + dependentes.length + ' opção(ões) (' +
                    dependentes.map(function (d) { return d.nome; }).join(', ') +
                    '). Para mudar isso, primeiro remova ou altere as opções ligadas a ele.');
                return;
            }
            if (estoqueCompartilhadoId) {
                var principal = itemCatalogoPorId(estoqueCompartilhadoId);
                if (estoqueCompartilhadoId === editandoCatalogoId || !principal ||
                    estoqueCompartilhadoIdItem(principal) || !principal.controlarEstoque) {
                    alert('Escolha um item principal válido para compartilhar o estoque: ele precisa existir, controlar estoque e não compartilhar o estoque de outro item.');
                    return;
                }
                controlarEstoque = false;
                estoqueAtual = 0;
                estoqueMinimo = 0;
            }
            var codigo = existente && existente.codigoBarras ? existente.codigoBarras : gerarCodigoBarras();
            var dados = {
                nome: nome,
                descricao: descricao,
                tipo: tipo === 'servico' ? 'servico' : 'produto',
                preco: Math.round(preco * 100) / 100,
                codigoBarras: codigo,
                descontosQuantidade: descontos,
                produtoRapido: produtoRapido,
                controlarEstoque: controlarEstoque,
                estoqueMinimo: controlarEstoque ? estoqueMinimo : 0,
                estoqueCompartilhadoId: estoqueCompartilhadoId,
                criado: existente && existente.criado ? existente.criado : new Date().toISOString(),
                autor: (auth.currentUser && auth.currentUser.email) || ''
            };
            var batch = db.batch();
            if (existente) {
                // Edição: o saldo só muda por increment da diferença para o
                // valor informado (ligar/desligar controle ou virar opção
                // compartilhada zera o saldo próprio). Sem diferença, o campo
                // nem é gravado, preservando o saldo do servidor.
                var saldoAntes = Math.floor(Number(existente.estoqueAtual) || 0);
                var saldoDestino = controlarEstoque ? estoqueAtual : 0;
                var deltaCadastro = saldoDestino - saldoAntes;
                if (deltaCadastro) dados.estoqueAtual = firebase.firestore.FieldValue.increment(deltaCadastro);
                batch.update(db.collection('catalogo').doc(editandoCatalogoId), dados);
                if (deltaCadastro) {
                    adicionarRegistroMovimentacaoEstoqueBatch(batch,
                        { id: editandoCatalogoId, nome: nome }, deltaCadastro, 'ajuste-cadastro', editandoCatalogoId,
                        'Ajuste de saldo no cadastro: ' + nome, saldoAntes);
                }
            } else {
                // Cadastro novo: o item nasce com o saldo inicial (pode ser
                // negativo = falta) e o histórico entra no mesmo batch.
                var refNovo = db.collection('catalogo').doc();
                dados.estoqueAtual = controlarEstoque ? estoqueAtual : 0;
                batch.set(refNovo, dados);
                if (controlarEstoque && estoqueAtual) {
                    adicionarRegistroMovimentacaoEstoqueBatch(batch,
                        { id: refNovo.id, nome: nome }, estoqueAtual, 'cadastro', refNovo.id,
                        'Estoque inicial no cadastro: ' + nome, 0);
                }
            }
            batch.commit().then(function () {
                alert((existente ? 'Item atualizado. ' : 'Item cadastrado. ') + 'Código de barras: ' + codigo);
                limparFormularioCatalogo();
                trocarSubabaCatalogo('produtos');
            }).catch(function (err) { alert('Erro ao salvar no catálogo: ' + err.message); });
        }
        function editarCatalogo(id) {
            var item = itemCatalogoPorId(id);
            if (!item) return;
            editandoCatalogoId = id;
            document.getElementById('catalogoNome').value = item.nome || '';
            document.getElementById('catalogoDescricao').value = item.descricao || '';
            document.getElementById('catalogoTipo').value = item.tipo || 'produto';
            document.getElementById('catalogoPreco').value = Number(item.preco || 0).toFixed(2).replace('.', ',');
            document.getElementById('catalogoProdutoRapido').checked = !!item.produtoRapido;
            document.getElementById('catalogoControlarEstoque').checked = !!item.controlarEstoque;
            document.getElementById('catalogoEstoqueAtual').value = item.controlarEstoque && !estoqueCompartilhadoIdItem(item) ? estoqueSaldoItem(item) : '';
            document.getElementById('catalogoEstoqueMinimo').value = item.controlarEstoque && !estoqueCompartilhadoIdItem(item) ? estoqueMinimoItem(item) : '';
            atualizarOpcoesEstoqueCompartilhado(estoqueCompartilhadoIdItem(item));
            document.getElementById('descontosQuantidade').innerHTML = '';
            var descontos = descontosDoItem(item);
            if (!descontos.length) adicionarLinhaDesconto('', '');
            descontos.forEach(function (d) { adicionarLinhaDesconto(d.quantidadeMinima, d.percentual); });
            document.getElementById('catalogoCodigoPreview').innerHTML = codigoBarrasSVG(item.codigoBarras);
            document.getElementById('btnSalvarCatalogo').innerHTML = '<i class="fa-solid fa-check"></i> Salvar alterações';
            document.getElementById('btnCancelarCatalogo').classList.remove('hidden-app');
            trocarAba('catalogo');
            trocarSubabaCatalogo('cadastrar');
            var formCatalogoEl = document.getElementById('formCatalogo');
            if (formCatalogoEl.scrollIntoView) formCatalogoEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        function excluirCatalogo(id) {
            var item = itemCatalogoPorId(id);
            if (!item) return;
            var dependentesExcluir = dependentesEstoque(id);
            if (dependentesExcluir.length) {
                alert('Não dá para excluir "' + item.nome + '" porque ele é o estoque principal de ' +
                    dependentesExcluir.map(function (d) { return '"' + d.nome + '"'; }).join(', ') +
                    '. Primeiro remova ou altere as opções ligadas a ele.');
                return;
            }
            if (!confirm('Excluir "' + item.nome + '" do catálogo? Orçamentos já salvos não mudam.')) return;
            excluirRegistroComLixeira('catalogo', item).then(function () {
                itensOrcamento = itensOrcamento.filter(function (i) { return i.catalogoId !== id; });
                if (editandoCatalogoId === id) limparFormularioCatalogo();
                renderItensOrcamento();
            }).catch(function (err) { alert('Erro ao excluir: ' + err.message); });
        }
        function renderCatalogo() {
            var alvo = document.getElementById('listaCatalogo');
            if (!alvo) return;
            atualizarOpcoesEstoqueCompartilhado();
            atualizarPainelAjustePrecos();
            renderListaDescricoes();
            var termo = document.getElementById('buscaCatalogo').value;
            var lista = filtrarCatalogo(termo);
            var emAlerta = catalogo.filter(function (p) {
                return p.controlarEstoque && !estoqueCompartilhadoIdItem(p) && estoqueAtualItem(p) <= estoqueMinimoItem(p);
            }).length;
            document.getElementById('qtdCatalogo').textContent = lista.length + ' item(ns)' + (emAlerta ? ' · ⚠️ ' + emAlerta + ' em alerta de estoque' : '');
            var paginaCatalogo = paginarLista('catalogo', lista, termo);
            alvo.innerHTML = lista.length === 0
                ? '<div class="py-8 text-center text-subtle text-xs italic">Nenhum produto/serviço encontrado. Cadastre o primeiro na sub-aba Cadastrar.</div>'
                : paginaCatalogo.itens.map(function (p) {
                    return '<article class="catalogo-card input-bg border rounded-2xl p-3">' +
                        '<div class="flex flex-wrap justify-between gap-2">' +
                            '<div class="min-w-0"><div class="font-black text-sm break-words">' + escapeHtml(p.nome) + '</div>' +
                            '<div class="text-[11px] text-subtle font-bold mt-0.5">' + nomeTipoCatalogo(p.tipo) + ' · ' + escapeHtml(p.codigoBarras || '') + '</div></div>' +
                            '<div class="font-mono font-black accent-text">' + formatarReais(toCentavos(p.preco)) + '</div>' +
                        '</div>' +
                        (p.descricao ? '<p class="text-xs text-subtle mt-2 whitespace-pre-wrap break-words">' + escapeHtml(p.descricao) + '</p>' : '') +
                        '<div class="catalogo-codigo my-2">' + codigoBarrasSVG(p.codigoBarras) + '</div>' +
                        '<div class="text-[11px] text-subtle font-medium mb-1">' + escapeHtml(textoDescontos(p)) + '</div>' +
                        '<div class="text-xs font-bold mb-3">' + escapeHtml(textoEstoqueItem(p)) + '</div>' +
                        '<div class="flex flex-wrap gap-2">' +
                            '<button type="button" data-id="' + escapeHtml(p.id) + '" class="btn-catalogo-adicionar accent-bg text-white text-xs font-bold px-3 py-2 rounded-xl"><i class="fa-solid fa-plus"></i> Orçamento</button>' +
                            '<button type="button" data-id="' + escapeHtml(p.id) + '" class="btn-catalogo-detalhes input-bg border text-xs font-bold px-3 py-2 rounded-xl"><i class="fa-solid fa-circle-info"></i> Detalhes</button>' +
                            '<button type="button" data-id="' + escapeHtml(p.id) + '" class="btn-catalogo-etiqueta input-bg border text-xs font-bold px-3 py-2 rounded-xl"><i class="fa-solid fa-print"></i> Etiqueta</button>' +
                            (usaEstoqueItem(p) ? '<button type="button" data-id="' + escapeHtml(p.id) + '" class="btn-estoque-entrada input-bg border text-xs font-bold px-3 py-2 rounded-xl">+ Entrada</button><button type="button" data-id="' + escapeHtml(p.id) + '" class="btn-estoque-saida input-bg border text-xs font-bold px-3 py-2 rounded-xl">− Saída</button>' : '') +
                            '<button type="button" data-id="' + escapeHtml(p.id) + '" class="btn-catalogo-rapido input-bg border text-xs font-bold px-3 py-2 rounded-xl">' + (p.produtoRapido ? '⚡ Remover rápido' : '⚡ Produto rápido') + '</button>' +
                            '<button type="button" data-id="' + escapeHtml(p.id) + '" class="btn-catalogo-editar input-bg border text-xs font-bold px-3 py-2 rounded-xl"><i class="fa-solid fa-pen"></i> Editar</button>' +
                            '<button type="button" data-id="' + escapeHtml(p.id) + '" class="btn-catalogo-excluir input-bg border text-xs font-bold px-3 py-2 rounded-xl" style="color:#dc2626"><i class="fa-solid fa-trash-can"></i></button>' +
                        '</div></article>';
                }).join('') + paginaCatalogo.rodape;
            renderResultadosOrcamento();
        }
        function renderResultadosOrcamento() {
            var alvo = document.getElementById('resultadosOrcamento');
            if (!alvo) return;
            var termo = document.getElementById('buscaOrcamento').value.trim();
            if (!termo) { alvo.innerHTML = ''; return; }
            var lista = filtrarCatalogo(termo).slice(0, 12);
            alvo.innerHTML = lista.length === 0
                ? '<div class="text-xs text-subtle italic py-2">Nada encontrado para essa busca.</div>'
                : lista.map(function (p) {
                    return '<div class="flex items-center gap-3 py-2 border-b border-subtle">' +
                        '<div class="min-w-0 flex-1"><div class="font-bold text-sm break-words">' + escapeHtml(p.nome) + '</div>' +
                        '<div class="text-[11px] text-subtle font-mono">' + escapeHtml(p.codigoBarras || '') + ' · ' + escapeHtml(textoDescontos(p)) + ' · ' + escapeHtml(textoEstoqueItem(p)) + '</div>' +
                        (p.descricao ? '<div class="text-[11px] text-subtle mt-0.5 break-words">' + escapeHtml(p.descricao) + '</div>' : '') + '</div>' +
                        '<div class="font-mono font-bold text-sm">' + formatarReais(toCentavos(p.preco)) + '</div>' +
                        '<button type="button" data-id="' + escapeHtml(p.id) + '" class="btn-catalogo-adicionar accent-bg text-white text-xs font-bold px-3 py-2 rounded-xl">Adicionar</button></div>';
                }).join('');
        }
        function buscarCodigoOrcamento(event) {
            if (event.key !== 'Enter') return;
            event.preventDefault();
            var termo = event.target.value.trim();
            var digitos = termo.replace(/\D/g, '');
            var exato = catalogo.find(function (p) { return String(p.codigoBarras || '') === digitos; });
            if (exato) {
                adicionarItemOrcamento(exato.id);
                event.target.value = '';
                renderResultadosOrcamento();
            } else if (digitos.length >= 8) {
                alert('Código de barras não encontrado no catálogo.');
            }
        }
        function adicionarItemOrcamento(id) {
            var item = itemCatalogoPorId(id);
            if (!item) return;
            var existente = itensOrcamento.find(function (i) { return i.catalogoId === id; });
            if (existente) existente.quantidade += 1;
            else itensOrcamento.push({ catalogoId: id, quantidade: 1 });
            renderItensOrcamento();
        }
        function alterarQuantidadeOrcamento(id, quantidade) {
            var item = itensOrcamento.find(function (i) { return i.catalogoId === id; });
            if (!item) return;
            item.quantidade = Math.min(9999, Math.max(1, Math.floor(Number(quantidade) || 1)));
            renderItensOrcamento();
        }
        function removerItemOrcamento(id) {
            itensOrcamento = itensOrcamento.filter(function (i) { return i.catalogoId !== id; });
            renderItensOrcamento();
        }
        function totaisOrcamentoAtual() {
            var subtotal = 0, desconto = 0, total = 0;
            itensOrcamento.forEach(function (i) {
                var item = itemCatalogoPorId(i.catalogoId);
                if (!item) return;
                var calc = calcularItemOrcamento(item, i.quantidade);
                subtotal += calc.bruto;
                desconto += calc.desconto;
                total += calc.total;
            });
            return { subtotal: subtotal, desconto: desconto, total: total };
        }
        function renderItensOrcamento() {
            var alvo = document.getElementById('itensOrcamento');
            if (!alvo) return;
            itensOrcamento = itensOrcamento.filter(function (i) { return itemCatalogoPorId(i.catalogoId); });
            alvo.innerHTML = itensOrcamento.length === 0
                ? '<div class="py-6 text-center text-subtle text-xs italic">Busque pelo nome ou código de barras e adicione itens ao orçamento.</div>'
                : itensOrcamento.map(function (i) {
                    var item = itemCatalogoPorId(i.catalogoId);
                    var calc = calcularItemOrcamento(item, i.quantidade);
                    return '<div class="py-3 border-b border-subtle">' +
                        '<div class="flex items-start justify-between gap-3">' +
                            '<div class="min-w-0"><div class="font-bold text-sm break-words">' + escapeHtml(item.nome) + '</div>' +
                            '<div class="text-[11px] text-subtle font-mono">' + escapeHtml(item.codigoBarras || '') + ' · ' + formatarReais(calc.unitario) + ' un.</div>' +
                            (calc.percentual > 0
                                ? '<div class="text-[11px] font-bold mt-1" style="color:#16a34a">Desconto por quantidade: ' + calc.percentual.toLocaleString('pt-BR') + '% (− ' + formatarReais(calc.desconto) + ')</div>'
                                : '<div class="text-[11px] text-subtle mt-1">' + escapeHtml(textoDescontos(item)) + '</div>') +
                            '</div><div class="font-mono font-black">' + formatarReais(calc.total) + '</div>' +
                        '</div>' +
                        '<div class="flex items-center gap-2 mt-2">' +
                            '<button type="button" data-id="' + escapeHtml(item.id) + '" class="btn-orcamento-menos input-bg border rounded-xl w-9 h-9 font-black" aria-label="Diminuir quantidade">−</button>' +
                            '<input type="number" min="1" max="9999" step="1" value="' + calc.quantidade + '" data-id="' + escapeHtml(item.id) + '" class="input-qtd-orcamento w-24 input-bg border rounded-xl px-3 py-2 text-sm font-bold text-center" aria-label="Quantidade">' +
                            '<button type="button" data-id="' + escapeHtml(item.id) + '" class="btn-orcamento-mais input-bg border rounded-xl w-9 h-9 font-black" aria-label="Aumentar quantidade">+</button>' +
                            '<button type="button" data-id="' + escapeHtml(item.id) + '" class="btn-orcamento-remover ml-auto text-xs font-bold px-3 py-2 rounded-xl border" style="color:#dc2626"><i class="fa-solid fa-trash-can"></i> Remover</button>' +
                        '</div></div>';
                }).join('');
            var totais = totaisOrcamentoAtual();
            document.getElementById('totaisOrcamento').innerHTML =
                linhaCaixa('Subtotal', formatarReais(totais.subtotal)) +
                linhaCaixa('Descontos por quantidade', '- ' + formatarReais(totais.desconto), { cor: '#16a34a' }) +
                linhaCaixa('Total do orçamento', formatarReais(totais.total), { forte: true, cor: '#C724B1' });
            alvo.querySelectorAll('.input-qtd-orcamento').forEach(function (input) {
                input.addEventListener('change', function () { alterarQuantidadeOrcamento(input.dataset.id, input.value); });
            });
        }
        function limparOrcamentoAtual() {
            itensOrcamento = [];
            document.getElementById('orcamentoCliente').value = '';
            document.getElementById('orcamentoObs').value = '';
            document.getElementById('buscaOrcamento').value = '';
            definirValidadeOrcamento();
            renderResultadosOrcamento();
            renderItensOrcamento();
        }
        function definirValidadeOrcamento() {
            var campo = document.getElementById('orcamentoValidade');
            if (!campo) return;
            var d = new Date();
            d.setDate(d.getDate() + 7);
            campo.value = chaveData(d);
        }
        function salvarOrcamento() {
            var cliente = document.getElementById('orcamentoCliente').value.trim();
            if (!cliente) { alert('Informe o nome do cliente.'); return; }
            if (!itensOrcamento.length) { alert('Adicione pelo menos um produto ou serviço.'); return; }
            var itens = itensOrcamento.map(function (i) {
                var item = itemCatalogoPorId(i.catalogoId);
                var calc = calcularItemOrcamento(item, i.quantidade);
                return {
                    catalogoId: item.id,
                    codigoBarras: item.codigoBarras || '',
                    nome: item.nome,
                    descricao: item.descricao || '',
                    tipo: item.tipo || 'produto',
                    precoUnitario: calc.unitario / 100,
                    quantidade: calc.quantidade,
                    descontoPercentual: calc.percentual,
                    subtotal: calc.bruto / 100,
                    desconto: calc.desconto / 100,
                    total: calc.total / 100
                };
            });
            var totais = totaisOrcamentoAtual();
            var dados = {
                cliente: cliente,
                itens: itens,
                subtotal: totais.subtotal / 100,
                descontoTotal: totais.desconto / 100,
                total: totais.total / 100,
                validade: document.getElementById('orcamentoValidade').value || '',
                obs: document.getElementById('orcamentoObs').value.trim(),
                status: 'aberto',
                data: new Date().toISOString(),
                autor: (auth.currentUser && auth.currentUser.email) || ''
            };
            db.collection('orcamentos').add(dados).then(function () {
                alert('Orçamento salvo para ' + cliente + ': ' + formatarReais(totais.total) + '.');
                limparOrcamentoAtual();
            }).catch(function (err) { alert('Erro ao salvar orçamento: ' + err.message); });
        }
        function nomeStatusOrcamento(status) {
            return { aberto: 'Aberto', aprovado: 'Aprovado', recusado: 'Recusado' }[status] || 'Aberto';
        }
        function renderOrcamentos() {
            var alvo = document.getElementById('listaOrcamentos');
            if (!alvo) return;
            var lista = orcamentos.slice().sort(function (a, b) { return new Date(b.data) - new Date(a.data); });
            document.getElementById('qtdOrcamentos').textContent = dadosSobDemandaCarregados.orcamentos
                ? lista.length + ' orçamento(s)' : 'Carregando orçamentos...';
            if (!dadosSobDemandaCarregados.orcamentos) {
                alvo.innerHTML = '<div class="py-8 text-center text-subtle text-xs italic">Carregando orçamentos...</div>';
                return;
            }
            var paginaOrcamentos = paginarLista('orcamentos', lista, '');
            alvo.innerHTML = lista.length === 0
                ? '<div class="py-8 text-center text-subtle text-xs italic">Nenhum orçamento salvo ainda.</div>'
                : paginaOrcamentos.itens.map(function (o) {
                    var resumoItens = (o.itens || []).map(function (i) { return i.quantidade + 'x ' + i.nome; }).join(' · ');
                    return '<article class="input-bg border rounded-2xl p-3 mb-2">' +
                        '<div class="flex flex-wrap justify-between gap-2">' +
                            '<div class="min-w-0"><div class="font-black text-sm break-words">' + escapeHtml(o.cliente || '') + '</div>' +
                            '<div class="text-[11px] text-subtle">' + escapeHtml(dataCSV(o.data)) + ' · validade ' + escapeHtml(formatarEntrega(o.validade)) + ' · ' + escapeHtml(nomeStatusOrcamento(o.status)) + '</div></div>' +
                            '<div class="font-mono font-black accent-text">' + formatarReais(toCentavos(o.total)) + '</div>' +
                        '</div>' +
                        '<div class="text-xs text-subtle mt-2 break-words">' + escapeHtml(resumoItens) + '</div>' +
                        (o.obs ? '<div class="text-xs mt-1 break-words">' + escapeHtml(o.obs) + '</div>' : '') +
                        '<div class="flex flex-wrap items-center gap-2 mt-3">' +
                            '<select data-id="' + escapeHtml(o.id) + '" class="select-status-orcamento input-bg border rounded-xl px-3 py-2 text-xs font-bold" aria-label="Status do orçamento">' +
                                ['aberto','aprovado','recusado'].map(function (s) {
                                    return '<option value="' + s + '"' + (o.status === s ? ' selected' : '') + '>' + nomeStatusOrcamento(s) + '</option>';
                                }).join('') +
                            '</select>' +
                            linkWhatsAppCliente(o.cliente, 'Olá, ' + (o.cliente || '') + '! Segue seu orçamento da Gráfica e Papelaria Elias & Tati: ' + textoItensOrcamento(o) + '. Total: ' + formatarReais(toCentavos(o.total)) + (o.validade ? '. Validade: ' + formatarEntrega(o.validade) + '.' : '.') + (o.obs ? ' Observações: ' + o.obs : ''), 'Enviar') +
                            (o.status === 'aprovado' && !o.pedidoId ? '<button type="button" data-id="' + escapeHtml(o.id) + '" class="btn-orcamento-pedido accent-bg text-white text-xs font-bold px-3 py-2 rounded-xl"><i class="fa-solid fa-clipboard-list"></i> Virar pedido</button>' : '') +
                            (o.pedidoId ? '<span class="text-xs font-bold text-emerald-600 px-2 py-2"><i class="fa-solid fa-check"></i> Pedido criado</span>' : '') +
                            '<button type="button" data-id="' + escapeHtml(o.id) + '" class="btn-orcamento-imprimir input-bg border text-xs font-bold px-3 py-2 rounded-xl"><i class="fa-solid fa-print"></i> Imprimir</button>' +
                            '<button type="button" data-id="' + escapeHtml(o.id) + '" class="btn-orcamento-excluir input-bg border text-xs font-bold px-3 py-2 rounded-xl" style="color:#dc2626"><i class="fa-solid fa-trash-can"></i> Excluir</button>' +
                        '</div></article>';
                }).join('') + paginaOrcamentos.rodape;
            alvo.querySelectorAll('.select-status-orcamento').forEach(function (select) {
                select.addEventListener('change', function () {
                    db.collection('orcamentos').doc(select.dataset.id).update({ status: select.value })
                        .catch(function (err) { alert('Erro ao mudar status: ' + err.message); });
                });
            });
        }

        function converterOrcamentoEmPedido(id) {
            var o = orcamentos.find(function (item) { return item.id === id; });
            if (!o) return;
            if (o.status !== 'aprovado') { alert('Marque o orçamento como Aprovado antes de virar pedido.'); return; }
            if (o.pedidoId || pedidos.some(function (p) { return p.orcamentoId === id; })) {
                alert('Este orçamento já virou pedido.');
                return;
            }
            var descricao = textoItensOrcamento(o);
            if (o.obs) descricao += ' · ' + o.obs;
            if (descricao.length > 200) descricao = descricao.slice(0, 197) + '...';
            var faltas = faltasEstoqueAgregadas((o.itens || []).map(function (i) {
                return { item: itemCatalogoPorId(i.catalogoId), quantidade: i.quantidade };
            }));
            var avisoEstoque = faltas.length ? '\n\n⚠️ Estoque insuficiente: ' + faltas.join(', ') + '. O disponível ficará em zero e a falta ficará registrada no controle até a próxima entrada cobrir.' : '';
            // Passo 60: ao virar pedido, escolhe o pagamento; se for fiado,
            // a taxa de R$ 5 entra uma vez no total do pedido.
            var respostaPagamento = prompt('Pagamento do pedido: digite pix, dinheiro, cartao ou fiado.', 'pix');
            if (respostaPagamento === null) return;
            var pagamentoPedido = String(respostaPagamento).trim().toLowerCase()
                .normalize('NFD').replace(/[\u0300-\u036f]/g, '');
            if (['pix', 'dinheiro', 'cartao', 'fiado'].indexOf(pagamentoPedido) === -1) {
                alert('Pagamento não reconhecido. Digite pix, dinheiro, cartao ou fiado.');
                return;
            }
            var parcelasPedido = 1;
            if (pagamentoPedido === 'fiado') {
                var respostaParcelas = prompt('Em quantas parcelas o fiado será pago? (1 a 60)', '1');
                if (respostaParcelas === null) return;
                parcelasPedido = parseInt(respostaParcelas, 10);
                if (!isFinite(parcelasPedido) || parcelasPedido < 1 || parcelasPedido > 60) {
                    alert('Informe as parcelas do fiado entre 1 e 60.');
                    return;
                }
            }
            var taxaPedidoCent = pagamentoPedido === 'fiado' ? TAXA_FIADO_CENT : 0;
            var totalPedidoCent = toCentavos(o.total) + taxaPedidoCent;
            var textoConfirmacao = taxaPedidoCent > 0
                ? 'Transformar o orçamento de ' + o.cliente + ' em pedido fiado? ' +
                  textoTaxaFiado(toCentavos(o.total), taxaPedidoCent) + ' (total do pedido, em ' + parcelasPedido + 'x).'
                : 'Transformar o orçamento de ' + o.cliente + ' (' + formatarReais(toCentavos(o.total)) + ') em pedido pendente?';
            if (!confirm(textoConfirmacao + avisoEstoque)) return;
            var pedidoRef = db.collection('pedidos').doc();
            var baixas = baixasEstoqueOrcamento(o);
            var batch = db.batch();
            batch.set(pedidoRef, {
                cliente: o.cliente,
                obs: descricao || 'Pedido do orçamento aprovado',
                valor: totalPedidoCent / 100,
                taxaFiado: taxaPedidoCent / 100,
                entrega: '',
                pagamento: pagamentoPedido,
                parcelasFiado: parcelasPedido,
                status: 'pendente',
                etapa: 'aguardando',
                prioridade: 'normal',
                horaEntrega: '',
                sinal: 0,
                sinalPagamento: 'pix',
                sinalVendaId: '',
                vendaId: '',
                orcamentoId: o.id,
                estoqueBaixado: baixas.map(function (baixa) {
                    return { catalogoId: baixa.catalogoId, quantidade: baixa.quantidade };
                }),
                estoqueDevolvido: false,
                data: new Date().toISOString(),
                autor: (auth.currentUser && auth.currentUser.email) || ''
            });
            baixas.forEach(function (baixa) {
                adicionarMovimentacaoEstoqueBatch(batch, baixa.item, -baixa.quantidade, 'orcamento-pedido', pedidoRef.id,
                    'Orçamento aprovado virou pedido: ' + o.cliente);
            });
            batch.update(db.collection('orcamentos').doc(o.id), { pedidoId: pedidoRef.id });
            batch.commit().then(function () {
                mostrarToast('Orçamento virou pedido.');
                trocarAba('pedidos');
            }).catch(function (err) { alert('Erro ao transformar orçamento em pedido: ' + err.message); });
        }
        function excluirOrcamento(id) {
            var orcamento = orcamentos.find(function (o) { return o.id === id; });
            if (!orcamento) return;
            if (!confirm('Excluir o orçamento de "' + orcamento.cliente + '"?')) return;
            excluirRegistroComLixeira('orcamentos', orcamento)
                .catch(function (err) { alert('Erro ao excluir orçamento: ' + err.message); });
        }
        function abrirJanelaImpressao(titulo, corpoHtml, cssExtra) {
            var janela = window.open('', '_blank');
            if (!janela) { alert('O navegador bloqueou a janela de impressão. Permita pop-ups para o app e tente de novo.'); return; }
            janela.document.write('<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8"><title>' + escapeHtml(titulo) + '</title>' +
                '<style>body{font-family:Arial,sans-serif;color:#111827;margin:10mm}h1{font-size:20px;margin:0 0 4px}h2{font-size:15px;margin:18px 0 8px}' +
                'table{width:100%;border-collapse:collapse;font-size:12px}th,td{border-bottom:1px solid #ddd;padding:7px;text-align:left}td:last-child,th:last-child{text-align:right}' +
                '.total{font-size:16px;font-weight:800;text-align:right;margin-top:12px}.muted{color:#64748b;font-size:12px}' + (cssExtra || '') + '</style></head><body>' +
                corpoHtml + '<script>window.onload=function(){window.print();};<\/script></body></html>');
            janela.document.close();
        }
        function imprimirEtiquetas(itens, copias) {
            if (!itens.length) { alert('Não há itens para imprimir.'); return; }
            var etiquetas = '';
            itens.forEach(function (p) {
                for (var i = 0; i < copias; i++) {
                    etiquetas += '<div class="etiqueta"><div class="nome">' + escapeHtml(p.nome) + '</div>' +
                        (p.descricao ? '<div class="descricao">' + escapeHtml(p.descricao) + '</div>' : '') +
                        '<div class="preco">' + formatarReais(toCentavos(p.preco)) + '</div>' +
                        codigoBarrasSVG(p.codigoBarras) + '</div>';
                }
            });
            abrirJanelaImpressao('Etiquetas de código de barras',
                '<div class="grade">' + etiquetas + '</div>',
                '@page{size:A4;margin:8mm}.grade{display:grid;grid-template-columns:repeat(3,1fr);gap:4mm}' +
                '.etiqueta{border:1px dashed #cbd5e1;border-radius:3mm;padding:3mm;text-align:center;break-inside:avoid}' +
                '.nome{font-size:11px;font-weight:800;line-height:1.2;min-height:26px}.descricao{font-size:9px;color:#475569;line-height:1.25;margin-top:2px;white-space:pre-wrap}.preco{font-size:13px;font-weight:800;margin:2px 0}' +
                '.codigo-barras-svg{width:100%;max-width:52mm;height:auto}');
        }
        function imprimirEtiqueta(id) {
            var item = itemCatalogoPorId(id);
            if (!item) return;
            var txt = prompt('Quantas etiquetas de "' + item.nome + '" deseja imprimir?', '1');
            if (txt === null) return;
            var copias = Math.min(100, Math.max(1, Math.floor(Number(txt) || 1)));
            imprimirEtiquetas([item], copias);
        }
        function imprimirTodasEtiquetas() {
            imprimirEtiquetas(catalogo, 1);
        }

