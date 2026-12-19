        // ---------- RECIBOS DE VENDA E PEDIDO ----------
        function linkWhatsAppRecibo(nome, texto) {
            var direto = linkWhatsAppCliente(nome, texto, 'Recibo');
            if (direto) return direto;
            return '<a href="https://api.whatsapp.com/send?text=' + encodeURIComponent(texto) + '" target="_blank" rel="noopener" class="no-print bg-emerald-600 text-white text-xs font-bold px-3 py-2 rounded-xl inline-flex items-center gap-1"><i class="fa-brands fa-whatsapp"></i> Recibo</a>';
        }
        function textoReciboVenda(v) {
            var linhas = [
                'Gráfica e Papelaria Elias & Tati',
                'Recibo de venda',
                'Data: ' + formatarDataHora(v.data),
                'Descrição: ' + (v.obs || ''),
                'Pagamento: ' + nomePagamento(v.pagamento)
            ];
            if (v.cliente) linhas.push('Cliente: ' + v.cliente);
            if (taxaFiadoRegistroCent(v) > 0) {
                linhas.push('Valor sem a taxa: ' + formatarReais(valorSemTaxaFiadoCent(v)));
                linhas.push('Taxa do fiado: ' + formatarReais(taxaFiadoRegistroCent(v)));
            }
            if (v.pagamento === 'fiado') {
                linhas.push('Parcelas pagas: ' + parcelasPagasFiado(v) + '/' + parcelasTotalFiado(v));
                linhas.push('Saldo a receber: ' + formatarReais(saldoFiadoCent(v)));
            }
            linhas.push('Total: ' + formatarReais(toCentavos(v.valor)));
            linhas.push('Muito obrigado pela preferência!');
            return linhas.join('\n');
        }
        function textoReciboPedido(p) {
            var linhas = [
                'Gráfica e Papelaria Elias & Tati',
                'Recibo de pedido',
                'Cliente: ' + (p.cliente || ''),
                'Pedido: ' + (p.obs || ''),
                'Data do pedido: ' + formatarDataHora(p.data),
                'Entrega: ' + formatarEntrega(p.entrega) + (p.horaEntrega ? ' às ' + p.horaEntrega : ''),
                'Status: ' + nomeStatusPedido(p.status) + ' · ' + nomeEtapaPedido(p.etapa),
                'Pagamento: ' + nomePagamento(p.pagamento) + (p.pagamento === 'fiado' ? ' em ' + parcelasTotalFiado({ parcelasTotal: p.parcelasFiado }) + 'x' : '')
            ];
            if (taxaFiadoRegistroCent(p) > 0) {
                linhas.push('Valor sem a taxa: ' + formatarReais(valorSemTaxaFiadoCent(p)));
                linhas.push('Taxa do fiado: ' + formatarReais(taxaFiadoRegistroCent(p)));
            }
            if (sinalPedidoCent(p) > 0) {
                linhas.push('Sinal recebido: ' + formatarReais(sinalPedidoCent(p)));
                linhas.push('Restante: ' + formatarReais(restantePedidoCent(p)));
            }
            linhas.push('Total: ' + formatarReais(toCentavos(p.valor)));
            linhas.push('Muito obrigado pela preferência!');
            return linhas.join('\n');
        }
        function htmlRecibo(titulo, linhas, totalCent) {
            return '<div style="max-width:150mm;margin:0 auto">' +
                '<h1 style="text-align:center">Gráfica e Papelaria Elias &amp; Tati</h1>' +
                '<h2 style="text-align:center">' + escapeHtml(titulo) + '</h2>' +
                '<table><tbody>' + linhas.map(function (l) {
                    return '<tr><td><strong>' + escapeHtml(l[0]) + '</strong></td><td style="text-align:left">' + escapeHtml(l[1]) + '</td></tr>';
                }).join('') + '</tbody></table>' +
                '<div class="total">Total: ' + formatarReais(totalCent) + '</div>' +
                '<p style="text-align:center;margin-top:18px">Muito obrigado pela preferência!</p></div>';
        }
        function imprimirReciboVenda(id) {
            var v = vendasMes.find(function (x) { return x.id === id; }) || vendasHoje.find(function (x) { return x.id === id; }) || vendasFiadoTodas.find(function (x) { return x.id === id; });
            if (!v) return;
            var linhas = [['Data', formatarDataHora(v.data)], ['Descrição', v.obs || ''], ['Pagamento', nomePagamento(v.pagamento)]];
            if (v.cliente) linhas.push(['Cliente', v.cliente]);
            if (taxaFiadoRegistroCent(v) > 0) {
                linhas.push(['Valor sem a taxa', formatarReais(valorSemTaxaFiadoCent(v))]);
                linhas.push(['Taxa do fiado', formatarReais(taxaFiadoRegistroCent(v))]);
            }
            if (v.pagamento === 'fiado') {
                linhas.push(['Parcelas pagas', parcelasPagasFiado(v) + '/' + parcelasTotalFiado(v)]);
                linhas.push(['Saldo a receber', formatarReais(saldoFiadoCent(v))]);
            }
            abrirJanelaImpressao('Recibo de venda', htmlRecibo('Recibo de venda', linhas, toCentavos(v.valor)));
        }
        function imprimirReciboPedido(id) {
            var p = pedidos.find(function (x) { return x.id === id; });
            if (!p) return;
            var linhas = [
                ['Cliente', p.cliente || ''], ['Pedido', p.obs || ''],
                ['Data do pedido', formatarDataHora(p.data)],
                ['Entrega', formatarEntrega(p.entrega) + (p.horaEntrega ? ' às ' + p.horaEntrega : '')],
                ['Status', nomeStatusPedido(p.status) + ' · ' + nomeEtapaPedido(p.etapa)],
                ['Pagamento', nomePagamento(p.pagamento) + (p.pagamento === 'fiado' ? ' em ' + parcelasTotalFiado({ parcelasTotal: p.parcelasFiado }) + 'x' : '')]
            ];
            if (taxaFiadoRegistroCent(p) > 0) {
                linhas.push(['Valor sem a taxa', formatarReais(valorSemTaxaFiadoCent(p))]);
                linhas.push(['Taxa do fiado', formatarReais(taxaFiadoRegistroCent(p))]);
            }
            if (sinalPedidoCent(p) > 0) {
                linhas.push(['Sinal recebido', formatarReais(sinalPedidoCent(p))]);
                linhas.push(['Restante', formatarReais(restantePedidoCent(p))]);
            }
            abrirJanelaImpressao('Recibo de pedido - ' + (p.cliente || ''), htmlRecibo('Recibo de pedido', linhas, toCentavos(p.valor)));
        }
        function imprimirOrcamento(id) {
            var o = orcamentos.find(function (x) { return x.id === id; });
            if (!o) return;
            var linhas = (o.itens || []).map(function (i) {
                return '<tr><td>' + escapeHtml(i.nome) + (i.descricao ? '<div class="muted">' + escapeHtml(i.descricao) + '</div>' : '') + '<div class="muted">' + escapeHtml(i.codigoBarras || '') + '</div></td>' +
                    '<td>' + Number(i.quantidade || 0) + '</td><td>' + formatarReais(toCentavos(i.precoUnitario)) + '</td>' +
                    '<td>' + Number(i.descontoPercentual || 0).toLocaleString('pt-BR') + '%</td>' +
                    '<td>' + formatarReais(toCentavos(i.total)) + '</td></tr>';
            }).join('');
            abrirJanelaImpressao('Orçamento - ' + o.cliente,
                '<h1>Gráfica e Papelaria Elias &amp; Tati</h1>' +
                '<div class="muted">Orçamento para ' + escapeHtml(o.cliente || '') + ' · ' + escapeHtml(dataCSV(o.data)) + ' · validade ' + escapeHtml(formatarEntrega(o.validade)) + '</div>' +
                '<h2>Itens</h2><table><thead><tr><th>Produto/Serviço</th><th>Qtd.</th><th>Unitário</th><th>Desconto</th><th>Total</th></tr></thead><tbody>' + linhas + '</tbody></table>' +
                '<div class="muted" style="text-align:right;margin-top:10px">Subtotal: ' + formatarReais(toCentavos(o.subtotal)) + '<br>Descontos: - ' + formatarReais(toCentavos(o.descontoTotal)) + '</div>' +
                '<div class="total">Total: ' + formatarReais(toCentavos(o.total)) + '</div>' +
                (o.obs ? '<p><strong>Observações:</strong> ' + escapeHtml(o.obs) + '</p>' : ''));
        }

        // ---------- SCANNER E INFORMAÇÕES DO PRODUTO ----------
        var scannerCodigo = null;
        var scannerAtivo = false;
        var scannerLendo = false;
        var scannerBibliotecaPromise = null;
        function carregarBibliotecaScanner() {
            if (window.Html5Qrcode) return Promise.resolve();
            if (scannerBibliotecaPromise) return scannerBibliotecaPromise;
            scannerBibliotecaPromise = new Promise(function (resolve, reject) {
                var urls = [
                    'https://cdn.jsdelivr.net/npm/html5-qrcode@2.3.8/html5-qrcode.min.js',
                    'https://unpkg.com/html5-qrcode@2.3.8/html5-qrcode.min.js'
                ];
                function tentar(indice) {
                    if (indice >= urls.length) { reject(new Error('Não foi possível carregar o scanner. Verifique a internet e tente de novo.')); return; }
                    var script = document.createElement('script');
                    script.src = urls[indice];
                    script.async = true;
                    script.onload = function () { window.Html5Qrcode ? resolve() : tentar(indice + 1); };
                    script.onerror = function () { tentar(indice + 1); };
                    document.head.appendChild(script);
                }
                tentar(0);
            });
            return scannerBibliotecaPromise;
        }
        function definirStatusScanner(texto) {
            var status = document.getElementById('statusScanner');
            if (status) status.textContent = texto;
        }
        function abrirScannerCodigo() {
            var modal = document.getElementById('scannerCodigo');
            modal.classList.remove('hidden-app');
            definirStatusScanner('Carregando a câmera...');
            carregarBibliotecaScanner().then(function () {
                if (modal.classList.contains('hidden-app')) return;
                if (!scannerCodigo) {
                    var formatos = window.Html5QrcodeSupportedFormats ? [
                        window.Html5QrcodeSupportedFormats.EAN_13,
                        window.Html5QrcodeSupportedFormats.EAN_8,
                        window.Html5QrcodeSupportedFormats.UPC_A,
                        window.Html5QrcodeSupportedFormats.UPC_E,
                        window.Html5QrcodeSupportedFormats.CODE_128,
                        window.Html5QrcodeSupportedFormats.CODE_39,
                        window.Html5QrcodeSupportedFormats.QR_CODE
                    ] : undefined;
                    scannerCodigo = new window.Html5Qrcode('leitorCodigoBarras', { formatsToSupport: formatos, verbose: false });
                }
                definirStatusScanner('Aponte a câmera para o código de barras do produto.');
                return scannerCodigo.start(
                    { facingMode: 'environment' },
                    {
                        fps: 10,
                        qrbox: { width: 280, height: 160 },
                        aspectRatio: 1.777778,
                        experimentalFeatures: { useBarCodeDetectorIfSupported: true }
                    },
                    function (codigoLido) { aoEscanearCodigo(codigoLido); },
                    function () { /* quadros sem código são normais durante a leitura */ }
                );
            }).then(function () {
                scannerAtivo = true;
            }).catch(function (err) {
                scannerAtivo = false;
                var mensagem = String(err && err.message ? err.message : err || '');
                if (/permission|notallowed|denied/i.test(mensagem)) {
                    definirStatusScanner('A câmera não foi autorizada. Permita o uso da câmera para o app e tente de novo.');
                } else {
                    definirStatusScanner(mensagem || 'Não foi possível abrir a câmera neste aparelho.');
                }
            });
        }
        function fecharScannerCodigo() {
            var modal = document.getElementById('scannerCodigo');
            function esconder() {
                scannerAtivo = false;
                scannerLendo = false;
                if (scannerCodigo) { try { scannerCodigo.clear(); } catch (e) {} }
                modal.classList.add('hidden-app');
            }
            if (scannerCodigo && scannerAtivo) {
                scannerCodigo.stop().then(esconder).catch(esconder);
            } else {
                esconder();
            }
        }
        function aoEscanearCodigo(codigoLido) {
            if (scannerLendo) return;
            scannerLendo = true;
            var codigo = String(codigoLido || '').replace(/\D/g, '');
            fecharScannerCodigo();
            mostrarInformacoesProdutoPorCodigo(codigo || String(codigoLido || '').trim());
        }
        function linhaInformacaoProduto(rotulo, valor) {
            return '<div class="flex justify-between gap-4 py-2 border-b border-subtle">' +
                '<span class="text-xs font-bold text-subtle">' + escapeHtml(rotulo) + '</span>' +
                '<span class="text-sm font-bold text-right break-words">' + escapeHtml(valor || '-') + '</span></div>';
        }
        function mostrarInformacoesProduto(item, codigoLido) {
            var modal = document.getElementById('infoProduto');
            var conteudo = document.getElementById('infoProdutoConteudo');
            if (!item) {
                conteudo.innerHTML =
                    '<div class="text-center py-4">' +
                    '<div class="text-4xl mb-3">🔎</div>' +
                    '<h3 class="text-lg font-black">Produto não encontrado</h3>' +
                    '<p class="text-sm text-subtle mt-2">O código <span class="font-mono font-bold">' + escapeHtml(codigoLido || '') + '</span> não está cadastrado no catálogo.</p>' +
                    '<button type="button" class="btn-info-fechar accent-bg text-white text-sm font-bold px-4 py-2.5 rounded-xl mt-5">Fechar</button></div>';
                modal.classList.remove('hidden-app');
                return;
            }
            conteudo.innerHTML =
                '<div class="flex items-start justify-between gap-3">' +
                    '<div class="min-w-0"><h3 class="text-xl font-black break-words">' + escapeHtml(item.nome) + '</h3>' +
                    '<p class="text-xs text-subtle font-bold mt-1">' + nomeTipoCatalogo(item.tipo) + '</p></div>' +
                    '<div class="font-mono font-black text-lg accent-text whitespace-nowrap">' + formatarReais(toCentavos(item.preco)) + '</div>' +
                '</div>' +
                (item.descricao ? '<div class="input-bg border rounded-2xl p-3 mt-4"><div class="text-[11px] font-black uppercase tracking-wider text-subtle mb-1">Descrição</div><p class="text-sm whitespace-pre-wrap break-words">' + escapeHtml(item.descricao) + '</p></div>' : '') +
                '<div class="catalogo-codigo my-4">' + codigoBarrasSVG(item.codigoBarras) + '</div>' +
                linhaInformacaoProduto('Código de barras', item.codigoBarras) +
                linhaInformacaoProduto('Preço unitário', formatarReais(toCentavos(item.preco))) +
                linhaInformacaoProduto('Descontos por quantidade', textoDescontos(item)) +
                linhaInformacaoProduto('Estoque', textoEstoqueItem(item)) +
                linhaInformacaoProduto('Cadastrado em', item.criado ? dataCSV(item.criado) : '-') +
                '<div class="flex flex-wrap gap-2 mt-5">' +
                    '<button type="button" data-id="' + escapeHtml(item.id) + '" class="btn-info-adicionar accent-bg text-white text-sm font-bold px-4 py-2.5 rounded-xl"><i class="fa-solid fa-plus"></i> Adicionar ao orçamento</button>' +
                    '<button type="button" data-id="' + escapeHtml(item.id) + '" class="btn-catalogo-etiqueta input-bg border text-sm font-bold px-4 py-2.5 rounded-xl"><i class="fa-solid fa-print"></i> Etiqueta</button>' +
                    '<button type="button" data-id="' + escapeHtml(item.id) + '" class="btn-info-editar input-bg border text-sm font-bold px-4 py-2.5 rounded-xl"><i class="fa-solid fa-pen"></i> Editar</button>' +
                    '<button type="button" class="btn-info-fechar input-bg border text-sm font-bold px-4 py-2.5 rounded-xl">Fechar</button>' +
                '</div>';
            modal.classList.remove('hidden-app');
        }
        function mostrarInformacoesProdutoPorCodigo(codigo) {
            var item = catalogo.find(function (p) { return String(p.codigoBarras || '') === String(codigo || ''); });
            mostrarInformacoesProduto(item, codigo);
        }
        function fecharInformacoesProduto() {
            document.getElementById('infoProduto').classList.add('hidden-app');
        }

        // ---------- SAÍDAS ----------
        function registrarSaida(event) {
            event.preventDefault();
            const valor = parseValor(document.getElementById('saidaValor').value);
            const obs = document.getElementById('saidaObs').value.trim();
            if (!isFinite(valor) || valor <= 0 || !obs) {
                alert('Informe um valor válido (ex: 45,90) e a descrição.');
                return;
            }
            const dataISO = inputParaData(document.getElementById('saidaData').value);
            if (editandoSaidaId) {
                db.collection('saidas').doc(editandoSaidaId).update({
                    valor: Math.round(valor * 100) / 100,
                    obs: obs,
                    categoria: document.getElementById('saidaCategoria').value,
                    forma: document.getElementById('saidaForma').value,
                    data: dataISO
                }).catch(function (err) {
                    alert('Erro ao editar a saída: ' + err.message);
                });
                editandoSaidaId = null;
            } else {
                db.collection('saidas').add({
                    valor: Math.round(valor * 100) / 100,
                    obs: obs,
                    categoria: document.getElementById('saidaCategoria').value,
                    forma: document.getElementById('saidaForma').value,
                    data: dataISO,
                    autor: (auth.currentUser && auth.currentUser.email) || ''
                }).catch(function (err) {
                    alert('Erro ao guardar a saída: ' + err.message);
                });
            }
            document.getElementById('saidaValor').value = '';
            document.getElementById('saidaObs').value = '';
            document.getElementById('saidaData').value = hojeInput();
            document.getElementById('saidaValor').focus();
            const btn = document.getElementById('btnSalvarSaida');
            btn.innerHTML = '<i class="fa-solid fa-check"></i> <span>Salvo!</span>';
            setTimeout(function () { btn.innerHTML = '<span>Adicionar Saída</span>'; }, 1200);
        }

        function removerDoc(colecao, id) {
            const rotulo = colecao === 'saidas' ? 'saída' : 'entrada';
            if (!confirm('Tem certeza que deseja apagar esta ' + rotulo + '? Ela vai para a lixeira.')) return;
            var lista = colecao === 'saidas' ? saidasMes : vendasMes;
            var registro = lista.find(function (x) { return x.id === id; });
            var promessa = registro ? Promise.resolve(registro) : obterDocumentoVinculado(colecao, id);
            promessa.then(function (doc) {
                if (!doc) throw new Error('registro não encontrado para guardar na lixeira');
                return excluirRegistroComLixeira(colecao, doc);
            }).catch(function (err) {
                alert('Erro ao apagar: ' + err.message);
            });
        }

