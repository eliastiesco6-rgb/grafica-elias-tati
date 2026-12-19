        // ---------- FECHAMENTO DE CAIXA ----------
        function linhaCaixa(rotulo, valor, opts) {
            opts = opts || {};
            return '<div class="flex justify-between items-center gap-3 py-2 border-b border-subtle ' + (opts.forte ? 'font-black text-base' : 'font-semibold text-sm') + '">' +
                '<span>' + rotulo + '</span>' +
                '<span class="font-mono whitespace-nowrap"' + (opts.cor ? ' style="color:' + opts.cor + '"' : '') + '>' + valor + '</span></div>';
        }

        function renderCaixa() {
            const ehHoje = (diaCaixa === hojeChave);
            const v = ehHoje ? vendasHoje : vendasDia;
            const s = ehHoje ? saidasHoje : saidasDia;

            const p = diaCaixa.split('-').map(Number);
            const dataTxt = new Date(p[0], p[1] - 1, p[2]).toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: 'long', year: 'numeric' });
            document.getElementById('caixaTitulo').textContent = dataTxt.charAt(0).toUpperCase() + dataTxt.slice(1) + (ehHoje ? ' (hoje)' : '');
            document.getElementById('caixaContagem').textContent = v.length + ' venda(s) · ' + s.length + ' saída(s)';

            const porPag = { pix: 0, dinheiro: 0, cartao: 0, fiado: 0, outro: 0 };
            v.forEach(function (x) {
                if (x.pagamento === 'fiado') return;
                const k = Object.prototype.hasOwnProperty.call(porPag, x.pagamento) ? x.pagamento : 'outro';
                porPag[k] += toCentavos(x.valor);
            });
            porPag.fiado = totalRecebidoFiadoDiaCent(diaCaixa);
            const totalEnt = porPag.pix + porPag.dinheiro + porPag.cartao + porPag.fiado + porPag.outro;
            const fiadoVendidoDiaFalta = v.filter(function (x) { return x.pagamento === 'fiado'; })
                .reduce(function (acc, x) { return acc + saldoFiadoCent(x); }, 0);

            let saiDin = 0, saiOutro = 0;
            s.forEach(function (x) {
                if (x.forma === 'dinheiro') saiDin += toCentavos(x.valor); else saiOutro += toCentavos(x.valor);
            });
            const totalSai = saiDin + saiOutro;
            const resultado = totalEnt - totalSai;

            let html = '<div class="text-xs font-bold uppercase tracking-wider text-subtle mb-1">Entradas por forma de pagamento</div>';
            FORMAS_PAGAMENTO.forEach(function (f) {
                html += linhaCaixa(f.nome + (f.id === 'fiado' ? ' recebido' : ''), formatarReais(porPag[f.id]));
            });
            if (porPag.outro > 0) html += linhaCaixa('Sem forma informada', formatarReais(porPag.outro));
            html += linhaCaixa('Total recebido', formatarReais(totalEnt), { forte: true });
            if (fiadoVendidoDiaFalta > 0) {
                html += '<p class="text-xs text-subtle py-1">Fiado vendido neste dia ainda a receber: ' + formatarReais(fiadoVendidoDiaFalta) + '. Ele só entra no caixa/tabela quando cada parcela for paga.</p>';
            }
            html += '<div class="text-xs font-bold uppercase tracking-wider text-subtle mt-4 mb-1">Saídas</div>';
            html += linhaCaixa('Pagas em dinheiro do caixa', '- ' + formatarReais(saiDin), { cor: '#dc2626' });
            html += linhaCaixa('Pagas por Pix / Cartão / Conta', '- ' + formatarReais(saiOutro), { cor: '#dc2626' });
            html += linhaCaixa('Total de saídas', '- ' + formatarReais(totalSai), { forte: true, cor: '#dc2626' });
            html += '<div class="mt-4">' + linhaCaixa('Resultado do dia (recebido − saídas)', formatarReais(resultado), { forte: true, cor: resultado < 0 ? '#dc2626' : '#16a34a' }) + '</div>';

            document.getElementById('caixaResumo').innerHTML = html;
            caixaCalc = {
                pix: porPag.pix, dinheiroEnt: porPag.dinheiro, cartao: porPag.cartao,
                fiadoRecebido: porPag.fiado, outro: porPag.outro, totalRecebido: totalEnt,
                saiDin: saiDin, saiOutro: saiOutro, totalSaidas: totalSai, resultado: resultado,
                qtdVendas: v.length, qtdSaidas: s.length
            };
            atualizarStatusFechamento();
            atualizarGaveta();
        }

        function atualizarGaveta() {
            const alvo = document.getElementById('gavetaRes');
            const txtFundo = document.getElementById('caixaFundo').value;
            try { localStorage.setItem('grafica_fundo', txtFundo); } catch (e) {}
            if (!caixaCalc) { alvo.innerHTML = ''; return; }

            const nf = parseValor(txtFundo);
            const fundo = isNaN(nf) ? 0 : Math.round(nf * 100);
            const esperado = fundo + caixaCalc.dinheiroEnt - caixaCalc.saiDin;

            let html = '';
            html += linhaCaixa('Dinheiro recebido nas vendas', formatarReais(caixaCalc.dinheiroEnt));
            html += linhaCaixa('(−) Saídas pagas em dinheiro', '- ' + formatarReais(caixaCalc.saiDin), { cor: '#dc2626' });
            html += linhaCaixa('(+) Fundo de caixa', formatarReais(fundo));
            html += linhaCaixa('Deveria ter na gaveta', formatarReais(esperado), { forte: true });

            const txtContado = document.getElementById('caixaContado').value.trim();
            const nc = parseValor(txtContado);
            if (txtContado !== '' && !isNaN(nc)) {
                const contado = Math.round(nc * 100);
                const dif = contado - esperado;
                html += linhaCaixa('Contado na gaveta', formatarReais(contado));
                if (dif === 0) {
                    html += '<div class="mt-3 px-3 py-2 rounded-xl text-sm font-black text-center" style="background:#dcfce7;color:#166534">✓ Caixa confere</div>';
                } else if (dif > 0) {
                    html += '<div class="mt-3 px-3 py-2 rounded-xl text-sm font-black text-center" style="background:#fef3c7;color:#92400e">Sobra de ' + formatarReais(dif) + '</div>';
                } else {
                    html += '<div class="mt-3 px-3 py-2 rounded-xl text-sm font-black text-center" style="background:#fee2e2;color:#991b1b">Falta ' + formatarReais(-dif) + '</div>';
                }
            }
            alvo.innerHTML = html;
        }


        // ---------- FECHAMENTOS SALVOS ----------
        function escutarFechamentos() {
            cancelar('fechamentos');
            unsubs.fechamentos = db.collection('fechamentos').onSnapshot(function (snap) {
                errosMostrados.delete('fechamentos');
                fechamentos = snap.docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); });
                dadosSobDemandaCarregados.fechamentos = true;
                renderFechamentos();
                atualizarStatusFechamento();
            }, tratarErro('fechamentos'));
        }
        function fechamentoDoDia(dia) {
            return fechamentos.find(function (f) { return f.id === dia || f.data === dia; });
        }
        function atualizarStatusFechamento() {
            var el = document.getElementById('statusFechamento');
            if (!el) return;
            if (!dadosSobDemandaCarregados.fechamentos) { el.textContent = 'Carregando fechamentos salvos...'; return; }
            var f = fechamentoDoDia(diaCaixa);
            el.textContent = f ? '✓ Fechamento deste dia já salvo em ' + formatarDataHora(f.fechadoEm) + '. Salvar de novo atualiza.' : 'Este dia ainda não foi fechado.';
        }
        function salvarFechamentoCaixa() {
            if (!dadosSobDemandaCarregados.fechamentos) { garantirFechamentos(); alert('Aguarde os fechamentos salvos carregarem antes de salvar.'); return; }
            if (!caixaCalc) { alert('Aguarde o caixa carregar.'); return; }
            var txtContado = document.getElementById('caixaContado').value.trim();
            var nc = parseValor(txtContado);
            if (txtContado === '' || isNaN(nc) || nc < 0) { alert('Informe o dinheiro contado na gaveta antes de salvar o fechamento.'); return; }
            var nf = parseValor(document.getElementById('caixaFundo').value);
            var fundo = isNaN(nf) || nf < 0 ? 0 : Math.round(nf * 100);
            var contado = Math.round(nc * 100);
            var esperado = fundo + caixaCalc.dinheiroEnt - caixaCalc.saiDin;
            var existente = fechamentoDoDia(diaCaixa);
            if (existente && !confirm('Já existe fechamento salvo para este dia. Atualizar com os valores atuais?')) return;
            function reais(cent) { return cent / 100; }
            var dados = {
                data: diaCaixa,
                entradasPix: reais(caixaCalc.pix), entradasDinheiro: reais(caixaCalc.dinheiroEnt),
                entradasCartao: reais(caixaCalc.cartao), fiadoRecebido: reais(caixaCalc.fiadoRecebido),
                entradasOutro: reais(caixaCalc.outro), totalRecebido: reais(caixaCalc.totalRecebido),
                saidasDinheiro: reais(caixaCalc.saiDin), saidasOutro: reais(caixaCalc.saiOutro),
                totalSaidas: reais(caixaCalc.totalSaidas), resultado: reais(caixaCalc.resultado),
                fundo: reais(fundo), esperado: reais(esperado), contado: reais(contado),
                diferenca: reais(contado - esperado),
                qtdVendas: caixaCalc.qtdVendas, qtdSaidas: caixaCalc.qtdSaidas,
                obs: document.getElementById('caixaObs').value.trim(),
                fechadoEm: new Date().toISOString(),
                autor: (auth.currentUser && auth.currentUser.email) || ''
            };
            var batchFechamento = db.batch();
            batchFechamento.set(db.collection('fechamentos').doc(diaCaixa), dados);
            adicionarAuditoriaBatch(batchFechamento, 'fechamento-caixa', 'fechamentos', diaCaixa,
                'Fechamento de caixa de ' + diaCaixa.split('-').reverse().join('/') + (existente ? ' atualizado' : ' salvo'));
            batchFechamento.commit().then(function () {
                mostrarToast('Fechamento salvo no histórico.');
            }).catch(function (err) { alert('Erro ao salvar o fechamento: ' + err.message); });
        }
        function abrirFechamento(dia) {
            document.getElementById('caixaData').value = dia;
            trocarDiaCaixa();
            var f = fechamentoDoDia(dia);
            if (f) {
                document.getElementById('caixaFundo').value = Number(f.fundo || 0).toFixed(2).replace('.', ',');
                document.getElementById('caixaContado').value = Number(f.contado || 0).toFixed(2).replace('.', ',');
                document.getElementById('caixaObs').value = f.obs || '';
                atualizarGaveta();
            }
            window.scrollTo({ top: 0, behavior: 'smooth' });
        }
        function excluirFechamento(id) {
            var f = fechamentos.find(function (x) { return x.id === id; });
            if (!f) return;
            if (!confirm('Excluir o fechamento de ' + String(f.data).split('-').reverse().join('/') + '? As vendas e saídas não serão apagadas.')) return;
            excluirRegistroComLixeira('fechamentos', f).catch(function (err) { alert('Erro ao excluir o fechamento: ' + err.message); });
        }
        function renderFechamentos() {
            var listaEl = document.getElementById('listaFechamentos');
            if (!listaEl) return;
            var lista = fechamentos.slice().sort(function (a,b) { return String(b.data).localeCompare(String(a.data)); });
            document.getElementById('resumoFechamentos').textContent = dadosSobDemandaCarregados.fechamentos
                ? lista.length + ' fechamento(s)' : 'Carregando fechamentos...';
            if (!dadosSobDemandaCarregados.fechamentos) {
                listaEl.innerHTML = '<div class="py-8 text-center text-subtle text-xs italic">Carregando fechamentos salvos...</div>';
                return;
            }
            var paginaFechamentos = paginarLista('fechamentos', lista, '');
            listaEl.innerHTML = lista.length === 0
                ? '<div class="py-8 text-center text-subtle text-xs italic">Nenhum fechamento salvo ainda.</div>'
                : paginaFechamentos.itens.map(function (f) {
                    var dif = toCentavos(f.diferenca);
                    var difTxt = dif === 0 ? '✓ Caixa conferiu' : (dif > 0 ? 'Sobra de ' + formatarReais(dif) : 'Falta de ' + formatarReais(-dif));
                    return '<article class="input-bg border rounded-2xl p-3 mb-2"><div class="flex flex-wrap justify-between gap-2">' +
                        '<div class="min-w-0"><div class="font-black text-sm">' + escapeHtml(String(f.data).split('-').reverse().join('/')) + '</div>' +
                        '<div class="text-[11px] text-subtle font-bold mt-0.5">Recebido ' + formatarReais(toCentavos(f.totalRecebido)) + ' · Saídas ' + formatarReais(toCentavos(f.totalSaidas)) + ' · Resultado ' + formatarReais(toCentavos(f.resultado)) + '</div>' +
                        '<div class="text-[11px] text-subtle font-bold">Gaveta: esperado ' + formatarReais(toCentavos(f.esperado)) + ' · contado ' + formatarReais(toCentavos(f.contado)) + ' · ' + escapeHtml(difTxt) + '</div>' +
                        (f.obs ? '<div class="text-xs text-subtle mt-1 break-words">' + escapeHtml(f.obs) + '</div>' : '') + '</div>' +
                        '<div class="flex gap-2 items-start"><button type="button" data-id="' + escapeHtml(f.id) + '" class="btn-fechamento-abrir input-bg border text-xs font-bold px-3 py-2 rounded-xl">Abrir</button>' +
                        '<button type="button" data-id="' + escapeHtml(f.id) + '" class="btn-fechamento-excluir input-bg border text-xs font-bold px-3 py-2 rounded-xl" style="color:#dc2626"><i class="fa-solid fa-trash-can"></i></button></div>' +
                        '</div></article>';
                }).join('') + paginaFechamentos.rodape;
        }

        // ---------- CLIQUES (botões criados dinamicamente) ----------
        document.addEventListener('change', function (e) {
            var campoQtd = e.target.closest && e.target.closest('.input-qtd-balcao');
            if (campoQtd) definirQuantidadeBalcao(campoQtd.dataset.chave, campoQtd.value);
        });
        document.addEventListener('keydown', function (e) {
            var campoQtd = e.target.closest && e.target.closest('.input-qtd-balcao');
            if (campoQtd && e.key === 'Enter') {
                e.preventDefault();
                definirQuantidadeBalcao(campoQtd.dataset.chave, campoQtd.value);
            }
        });
        document.addEventListener('focusin', function (e) {
            var campoQtd = e.target.closest && e.target.closest('.input-qtd-balcao');
            if (campoQtd && campoQtd.select) campoQtd.select();
        });
        document.addEventListener('click', function (e) {
            let b = e.target.closest('.btn-pedido-etapa');
            if (b) { avancarEtapaPedido(b.dataset.id); return; }
            b = e.target.closest('.btn-pedido-pronto');
            if (b) { avancarPedido(b.dataset.id, 'pronto'); return; }
            b = e.target.closest('.btn-pedido-entregue');
            if (b) { entregarPedido(b.dataset.id); return; }
            b = e.target.closest('.btn-pedido-cancelar');
            if (b) { avancarPedido(b.dataset.id, 'cancelado'); return; }
            b = e.target.closest('.btn-pedido-edit');
            if (b) { iniciarEdicaoPedido(b.dataset.id); return; }
            b = e.target.closest('.btn-pedido-del');
            if (b) { excluirPedido(b.dataset.id); return; }
            b = e.target.closest('.btn-fiado-pago');
            if (b) { marcarFiadoPago(b.dataset.id); return; }
            b = e.target.closest('.btn-fiado-parcelas');
            if (b) { alterarParcelasFiado(b.dataset.id); return; }
            b = e.target.closest('.btn-editar-venda');
            if (b) { iniciarEdicaoVenda(b.dataset.id); return; }
            b = e.target.closest('.btn-editar-saida');
            if (b) { iniciarEdicaoSaida(b.dataset.id); return; }
            b = e.target.closest('.btn-excluir');
            if (b) { removerDoc('vendas', b.dataset.id); return; }
            b = e.target.closest('.btn-excluir-saida');
            if (b) { removerDoc('saidas', b.dataset.id); return; }
            b = e.target.closest('.btn-catalogo-detalhes');
            if (b) { mostrarInformacoesProduto(itemCatalogoPorId(b.dataset.id)); return; }
            b = e.target.closest('.btn-info-adicionar');
            if (b) { adicionarItemOrcamento(b.dataset.id); fecharInformacoesProduto(); return; }
            b = e.target.closest('.btn-info-editar');
            if (b) { fecharInformacoesProduto(); editarCatalogo(b.dataset.id); return; }
            b = e.target.closest('.btn-info-fechar');
            if (b) { fecharInformacoesProduto(); return; }
            b = e.target.closest('.btn-catalogo-adicionar');
            if (b) { adicionarItemOrcamento(b.dataset.id); return; }
            b = e.target.closest('.btn-catalogo-etiqueta');
            if (b) { imprimirEtiqueta(b.dataset.id); return; }
            b = e.target.closest('.btn-estoque-entrada');
            if (b) { ajustarEstoqueCatalogo(b.dataset.id, 1); return; }
            b = e.target.closest('.btn-estoque-saida');
            if (b) { ajustarEstoqueCatalogo(b.dataset.id, -1); return; }
            b = e.target.closest('.btn-venda-recibo');
            if (b) { imprimirReciboVenda(b.dataset.id); return; }
            b = e.target.closest('.btn-pedido-recibo');
            if (b) { imprimirReciboPedido(b.dataset.id); return; }
            b = e.target.closest('.btn-pedido-etiqueta');
            if (b) { imprimirEtiquetaPedido(b.dataset.id); return; }
            b = e.target.closest('.btn-balcao-add');
            if (b) { adicionarBalcao(b.dataset.id, b.dataset.origem); return; }
            b = e.target.closest('.btn-balcao-mais');
            if (b) { alterarQuantidadeBalcao(b.dataset.chave, 1); return; }
            b = e.target.closest('.btn-balcao-menos');
            if (b) { alterarQuantidadeBalcao(b.dataset.chave, -1); return; }
            b = e.target.closest('.btn-balcao-remover');
            if (b) { removerItemBalcao(b.dataset.chave); return; }
            b = e.target.closest('.btn-fechamento-abrir');
            if (b) { abrirFechamento(b.dataset.id); return; }
            b = e.target.closest('.btn-fechamento-excluir');
            if (b) { excluirFechamento(b.dataset.id); return; }
            b = e.target.closest('.btn-conta-baixa');
            if (b) { alternarPagamentoConta(b.dataset.id); return; }
            b = e.target.closest('.btn-conta-editar');
            if (b) { editarConta(b.dataset.id); return; }
            b = e.target.closest('.btn-conta-excluir');
            if (b) { excluirConta(b.dataset.id); return; }
            b = e.target.closest('.btn-fornecedor-comprar');
            if (b) { novaCompraFornecedor(b.dataset.id); return; }
            b = e.target.closest('.btn-fornecedor-editar');
            if (b) { editarFornecedor(b.dataset.id); return; }
            b = e.target.closest('.btn-fornecedor-excluir');
            if (b) { excluirFornecedor(b.dataset.id); return; }
            b = e.target.closest('.btn-compra-editar');
            if (b) { editarCompra(b.dataset.id); return; }
            b = e.target.closest('.btn-compra-excluir');
            if (b) { excluirCompra(b.dataset.id); return; }
            b = e.target.closest('.btn-catalogo-rapido');
            if (b) {
                var itemRapido = itemCatalogoPorId(b.dataset.id);
                if (itemRapido) db.collection('catalogo').doc(itemRapido.id).update({ produtoRapido: !itemRapido.produtoRapido })
                    .catch(function (err) { alert('Erro ao atualizar produto rápido: ' + err.message); });
                return;
            }
            b = e.target.closest('.btn-catalogo-editar');
            if (b) { editarCatalogo(b.dataset.id); return; }
            b = e.target.closest('.btn-catalogo-excluir');
            if (b) { excluirCatalogo(b.dataset.id); return; }
            b = e.target.closest('.btn-remover-desconto');
            if (b) { b.closest('.desconto-linha').remove(); return; }
            b = e.target.closest('.btn-orcamento-mais');
            if (b) { var itemMais = itensOrcamento.find(function (i) { return i.catalogoId === b.dataset.id; }); if (itemMais) alterarQuantidadeOrcamento(b.dataset.id, itemMais.quantidade + 1); return; }
            b = e.target.closest('.btn-orcamento-menos');
            if (b) { var itemMenos = itensOrcamento.find(function (i) { return i.catalogoId === b.dataset.id; }); if (itemMenos) alterarQuantidadeOrcamento(b.dataset.id, itemMenos.quantidade - 1); return; }
            b = e.target.closest('.btn-orcamento-remover');
            if (b) { removerItemOrcamento(b.dataset.id); return; }
            b = e.target.closest('.btn-orcamento-pedido');
            if (b) { converterOrcamentoEmPedido(b.dataset.id); return; }
            b = e.target.closest('.btn-orcamento-imprimir');
            if (b) { imprimirOrcamento(b.dataset.id); return; }
            b = e.target.closest('.btn-orcamento-excluir');
            if (b) { excluirOrcamento(b.dataset.id); return; }
            b = e.target.closest('.btn-lixeira-restaurar');
            if (b) { restaurarDaLixeira(b.dataset.id); return; }
            b = e.target.closest('.btn-lixeira-excluir');
            if (b) { excluirDefinitivamenteDaLixeira(b.dataset.id); return; }
            b = e.target.closest('.btn-prod');
            if (b) { venderRapido(b.dataset.id, b.dataset.origem); return; }
            b = e.target.closest('.btn-prod-edit');
            if (b) { editarProduto(b.dataset.id, b.dataset.origem); return; }
            b = e.target.closest('.btn-prod-del');
            if (b) { excluirProduto(b.dataset.id, b.dataset.origem); return; }
        });

        // ---------- PASSO 41: RELATÓRIOS, ETIQUETA DE PEDIDO E MODO BALCÃO ----------
        // Sem coleção nova e sem mudar regras/backup: relatórios leem as
        // coleções existentes; o balcão grava vendas comuns (uma por item).

        function chaveDataValidaRelatorio(chave) {
            var p = String(chave || '').split('-').map(Number);
            if (p.length !== 3 || !p[0] || !p[1] || !p[2]) return false;
            var d = new Date(p[0], p[1] - 1, p[2]);
            return d.getFullYear() === p[0] && d.getMonth() === p[1] - 1 && d.getDate() === p[2];
        }
        function periodoRelatorioPorTipo(tipo, hoje, inicioCustom, fimCustom) {
            var base = hoje instanceof Date && !isNaN(hoje) ? new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate()) : new Date();
            base.setHours(0, 0, 0, 0);
            var inicio, fim;
            if (tipo === 'mes-anterior') {
                inicio = new Date(base.getFullYear(), base.getMonth() - 1, 1);
                fim = new Date(base.getFullYear(), base.getMonth(), 0);
            } else if (tipo === 'ultimos-30') {
                fim = new Date(base);
                inicio = new Date(base.getFullYear(), base.getMonth(), base.getDate() - 29);
            } else if (tipo === 'personalizado') {
                if (!chaveDataValidaRelatorio(inicioCustom) || !chaveDataValidaRelatorio(fimCustom)) return null;
                if (String(inicioCustom) > String(fimCustom)) return null;
                return { inicio: String(inicioCustom), fim: String(fimCustom) };
            } else {
                inicio = new Date(base.getFullYear(), base.getMonth(), 1);
                fim = new Date(base.getFullYear(), base.getMonth() + 1, 0);
            }
            return { inicio: chaveData(inicio), fim: chaveData(fim) };
        }
        function periodoRelatorioAtual() {
            var select = document.getElementById('relatorioPeriodo');
            var tipo = select ? select.value : 'mes-atual';
            var ini = document.getElementById('relatorioInicio');
            var fim = document.getElementById('relatorioFim');
            return periodoRelatorioPorTipo(tipo, new Date(), ini ? ini.value : '', fim ? fim.value : '');
        }
        function dataNoPeriodoRelatorio(iso, periodo) {
            var chave = chaveDiaDeData(iso);
            return !!chave && chave >= periodo.inicio && chave <= periodo.fim;
        }
        // Cálculo puro do relatório (testável sem Firebase).
        // Entradas = vendas não-fiado do período + parcelas de fiado recebidas
        // no período. Sinal/restante de pedido já são vendas separadas, por
        // isso pedidos NÃO entram de novo nas entradas (sem dupla contagem).
        function calcularRelatorioGestao(dados) {
            var periodo = dados.periodo;
            var hojeChaveRel = dados.hojeChave || chaveData(new Date());
            var entradasCent = 0, qtdEntradas = 0;
            var porPagamento = {};
            function somarEntrada(pagamento, cent) {
                if (!(cent > 0)) return;
                entradasCent += cent;
                qtdEntradas++;
                var chave = pagamento || 'outro';
                porPagamento[chave] = (porPagamento[chave] || 0) + cent;
            }
            (dados.vendas || []).forEach(function (v) {
                if (!v || v.pagamento === 'fiado') return;
                if (!dataNoPeriodoRelatorio(v.data, periodo)) return;
                somarEntrada(v.pagamento, toCentavos(v.valor));
            });
            var fiadoAbertoCent = 0, fiadoAbertoQtd = 0, fiadoClientes = {};
            (dados.vendasFiadoTodas || []).forEach(function (v) {
                pagamentosFiado(v).forEach(function (p) {
                    if (dataNoPeriodoRelatorio(p.data, periodo)) somarEntrada('fiado', toCentavos(p.valor));
                });
                var saldo = saldoFiadoCent(v);
                if (saldo > 0) {
                    fiadoAbertoCent += saldo;
                    fiadoAbertoQtd++;
                    fiadoClientes[String(v.cliente || '').trim() || 'Sem cliente'] = true;
                }
            });
            var saidasCent = 0, porCategoria = {};
            (dados.saidas || []).forEach(function (s) {
                if (!s || !dataNoPeriodoRelatorio(s.data, periodo)) return;
                var cent = toCentavos(s.valor);
                saidasCent += cent;
                var cat = s.categoria || 'outros';
                porCategoria[cat] = (porCategoria[cat] || 0) + cent;
            });
            var lucroCent = Math.round(entradasCent / 2);
            var pedidosPeriodo = (dados.pedidos || []).filter(function (p) {
                return p && dataNoPeriodoRelatorio(p.data, periodo);
            });
            var pedidosPorStatus = {}, pedidosPorEtapa = {}, clientesPedidos = {};
            pedidosPeriodo.forEach(function (p) {
                var status = p.status || 'pendente';
                var etapa = p.etapa || 'aguardando';
                pedidosPorStatus[status] = (pedidosPorStatus[status] || 0) + 1;
                pedidosPorEtapa[etapa] = (pedidosPorEtapa[etapa] || 0) + 1;
                var nome = String(p.cliente || '').trim() || 'Sem cliente';
                if (!clientesPedidos[nome]) clientesPedidos[nome] = { nome: nome, pedidos: 0, totalCent: 0 };
                clientesPedidos[nome].pedidos++;
                clientesPedidos[nome].totalCent += toCentavos(p.valor);
            });
            var pedidosAbertos = (dados.pedidos || []).filter(function (p) {
                return p && (p.status === 'pendente' || p.status === 'pronto');
            });
            var faltaReceberPedidosCent = pedidosAbertos.reduce(function (acc, p) {
                return acc + Math.max(0, toCentavos(p.valor) - Math.min(toCentavos(p.valor), Math.max(0, toCentavos(p.sinal || 0))));
            }, 0);
            var limite7 = (function () {
                var p = hojeChaveRel.split('-').map(Number);
                return chaveData(new Date(p[0], p[1] - 1, p[2] + 7));
            })();
            var contasResumo = {
                vencidasPagar: { qtd: 0, cent: 0 }, vencidasReceber: { qtd: 0, cent: 0 },
                proximasPagar: { qtd: 0, cent: 0 }, proximasReceber: { qtd: 0, cent: 0 }
            };
            (dados.contas || []).forEach(function (c) {
                if (!c || c.status === 'pago' || !chaveDataValidaRelatorio(c.vencimento)) return;
                var receber = c.tipo === 'receber';
                var alvo = null;
                if (c.vencimento < hojeChaveRel) alvo = receber ? contasResumo.vencidasReceber : contasResumo.vencidasPagar;
                else if (c.vencimento <= limite7) alvo = receber ? contasResumo.proximasReceber : contasResumo.proximasPagar;
                if (alvo) { alvo.qtd++; alvo.cent += toCentavos(c.valor); }
            });
            var estoqueAlertas = (dados.catalogo || []).filter(function (item) {
                if (!item || !item.controlarEstoque || estoqueCompartilhadoIdItem(item)) return false;
                var saldo = Math.floor(Number(item.estoqueAtual) || 0);
                var minimo = Math.max(0, Math.floor(Number(item.estoqueMinimo) || 0));
                return Math.max(0, saldo) <= minimo;
            }).map(function (item) {
                var saldo = Math.floor(Number(item.estoqueAtual) || 0);
                return {
                    nome: item.nome || 'Sem nome',
                    saldo: saldo,
                    atual: Math.max(0, saldo),
                    falta: Math.max(0, -saldo),
                    minimo: Math.max(0, Math.floor(Number(item.estoqueMinimo) || 0))
                };
            }).sort(function (a, b) { return a.saldo - b.saldo || String(a.nome).localeCompare(String(b.nome), 'pt-BR'); });
            var comprasPeriodo = (dados.compras || []).filter(function (c) {
                return c && chaveDataValidaRelatorio(c.dataCompra) && c.dataCompra >= periodo.inicio && c.dataCompra <= periodo.fim;
            });
            var fornecedoresCompras = {};
            var comprasCent = 0;
            comprasPeriodo.forEach(function (c) {
                var cent = toCentavos(c.valorTotal);
                comprasCent += cent;
                var nome = String(c.fornecedor || '').trim() || 'Sem fornecedor';
                if (!fornecedoresCompras[nome]) fornecedoresCompras[nome] = { nome: nome, compras: 0, totalCent: 0 };
                fornecedoresCompras[nome].compras++;
                fornecedoresCompras[nome].totalCent += cent;
            });
            function ranking(mapa) {
                return Object.keys(mapa).map(function (k) { return mapa[k]; })
                    .sort(function (a, b) { return b.totalCent - a.totalCent || String(a.nome).localeCompare(String(b.nome), 'pt-BR'); })
                    .slice(0, 5);
            }
            return {
                entradasCent: entradasCent, qtdEntradas: qtdEntradas,
                lucroCent: lucroCent, reposicaoCent: entradasCent - lucroCent,
                saidasCent: saidasCent, resultadoCent: entradasCent - saidasCent,
                porPagamento: porPagamento, porCategoria: porCategoria,
                pedidosPeriodoQtd: pedidosPeriodo.length,
                pedidosPeriodoCent: pedidosPeriodo.reduce(function (acc, p) { return acc + toCentavos(p.valor); }, 0),
                pedidosPorStatus: pedidosPorStatus, pedidosPorEtapa: pedidosPorEtapa,
                pedidosAbertosQtd: pedidosAbertos.length, faltaReceberPedidosCent: faltaReceberPedidosCent,
                fiadoAbertoCent: fiadoAbertoCent, fiadoAbertoQtd: fiadoAbertoQtd,
                fiadoClientesQtd: Object.keys(fiadoClientes).length,
                contas: contasResumo, estoqueAlertas: estoqueAlertas,
                comprasQtd: comprasPeriodo.length, comprasCent: comprasCent,
                fornecedoresCadastrados: (dados.fornecedores || []).length,
                rankingClientesPedidos: ranking(clientesPedidos),
                rankingFornecedores: ranking(fornecedoresCompras)
            };
        }
        function atualizarPeriodoRelatorio() {
            var select = document.getElementById('relatorioPeriodo');
            var datas = document.getElementById('relatorioDatas');
            if (datas && select) datas.classList.toggle('hidden-app', select.value !== 'personalizado');
            if (select && select.value === 'personalizado') {
                var ini = document.getElementById('relatorioInicio');
                var fim = document.getElementById('relatorioFim');
                var hoje = new Date();
                if (ini && !ini.value) ini.value = hoje.getFullYear() + '-' + pad(hoje.getMonth() + 1) + '-01';
                if (fim && !fim.value) fim.value = chaveData(hoje);
            }
            carregarRelatorio(false);
        }
        function carregarRelatorio(forcar) {
            var conteudo = document.getElementById('relatorioConteudo');
            if (!conteudo) return;
            var periodo = periodoRelatorioAtual();
            if (!periodo) {
                relatorioErro = 'Confira as datas: a inicial precisa ser válida e não pode ser depois da final.';
                renderRelatorios();
                return;
            }
            if (!auth.currentUser) {
                conteudo.innerHTML = '<section class="card-bg p-5 rounded-2xl shadow-sm border text-sm text-subtle">Entre no app para ver o relatório.</section>';
                return;
            }
            var chave = periodo.inicio + '|' + periodo.fim;
            if (!forcar && relatorioCarregadoChave === chave && !relatorioErro) { renderRelatorios(); return; }
            if (relatorioCarregandoChave === chave) { renderRelatorios(); return; }
            relatorioCarregandoChave = chave;
            relatorioErro = '';
            var seq = ++relatorioPedidoSeq;
            renderRelatorios();
            Promise.all([
                db.collection('vendas').where('data', '>=', isoInicioDia(periodo.inicio)).where('data', '<', isoProximoDia(periodo.fim)).get(),
                db.collection('saidas').where('data', '>=', isoInicioDia(periodo.inicio)).where('data', '<', isoProximoDia(periodo.fim)).get()
            ]).then(function (snaps) {
                if (seq !== relatorioPedidoSeq) return;
                relatorioVendas = snaps[0].docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); });
                relatorioSaidas = snaps[1].docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); });
                relatorioCarregadoChave = chave;
                relatorioCarregandoChave = '';
                relatorioErro = '';
                renderRelatorios();
            }).catch(function (err) {
                if (seq !== relatorioPedidoSeq) return;
                relatorioCarregandoChave = '';
                relatorioErro = 'Não foi possível carregar vendas/saídas do período: ' + (err.message || err);
                renderRelatorios();
            });
        }
        function linhaRelatorio(rotulo, valorCent, detalhe, cor) {
            return '<div class="flex flex-wrap items-baseline justify-between gap-2 py-1.5 border-b border-subtle last:border-b-0 min-w-0">' +
                '<div class="min-w-0"><div class="text-sm font-bold break-words">' + escapeHtml(rotulo) + '</div>' +
                (detalhe ? '<div class="text-[11px] text-subtle break-words">' + escapeHtml(detalhe) + '</div>' : '') + '</div>' +
                '<div class="font-mono font-black break-words"' + (cor ? ' style="color:' + cor + '"' : '') + '>' + formatarReais(valorCent) + '</div></div>';
        }
        function linhaRelatorioTexto(rotulo, textoValor, detalhe) {
            return '<div class="flex flex-wrap items-baseline justify-between gap-2 py-1.5 border-b border-subtle last:border-b-0 min-w-0">' +
                '<div class="min-w-0"><div class="text-sm font-bold break-words">' + escapeHtml(rotulo) + '</div>' +
                (detalhe ? '<div class="text-[11px] text-subtle break-words">' + escapeHtml(detalhe) + '</div>' : '') + '</div>' +
                '<div class="font-mono font-black break-words">' + escapeHtml(textoValor) + '</div></div>';
        }
        function secaoRelatorio(titulo, corpoHtml) {
            return '<section class="relatorio-card card-bg p-5 rounded-2xl shadow-sm border space-y-2 min-w-0">' +
                '<h3 class="text-sm font-black">' + escapeHtml(titulo) + '</h3>' + corpoHtml + '</section>';
        }
        function vazioRelatorio(texto) {
            return '<p class="text-sm text-subtle py-2 text-center">' + escapeHtml(texto) + '</p>';
        }
        function renderRelatorios() {
            var conteudo = document.getElementById('relatorioConteudo');
            if (!conteudo) return;
            var periodo = periodoRelatorioAtual();
            if (!periodo) {
                conteudo.innerHTML = secaoRelatorio('Período', vazioRelatorio(relatorioErro || 'Confira as datas do relatório.'));
                return;
            }
            var chave = periodo.inicio + '|' + periodo.fim;
            if (relatorioCarregandoChave === chave) {
                conteudo.innerHTML = secaoRelatorio('Relatório', vazioRelatorio('Carregando vendas e saídas do período...'));
                return;
            }
            if (relatorioErro) {
                conteudo.innerHTML = secaoRelatorio('Relatório', vazioRelatorio(relatorioErro + ' Toque em Atualizar relatório para tentar de novo.'));
                return;
            }
            if (relatorioCarregadoChave !== chave) {
                if (abaAtual === 'relatorios' && auth.currentUser) { carregarRelatorio(false); return; }
                conteudo.innerHTML = secaoRelatorio('Relatório', vazioRelatorio('Abra esta aba logado para carregar o relatório do período.'));
                return;
            }
            if (abaAtual === 'relatorios' && auth.currentUser &&
                (!dadosSobDemandaCarregados.compras || !dadosSobDemandaCarregados.fornecedores)) {
                garantirFornecedores(); garantirCompras();
                conteudo.innerHTML = secaoRelatorio('Relatório', vazioRelatorio('Carregando compras e fornecedores...'));
                return;
            }
            var r = calcularRelatorioGestao({
                periodo: periodo, hojeChave: hojeChave || chaveData(new Date()),
                vendas: relatorioVendas, saidas: relatorioSaidas,
                vendasFiadoTodas: vendasFiadoTodas, pedidos: pedidos, contas: contas,
                catalogo: catalogo, compras: compras, fornecedores: fornecedores
            });
            var rotuloPeriodo = formatarEntrega(periodo.inicio) + ' a ' + formatarEntrega(periodo.fim);
            var metricas = [
                ['Entradas recebidas', r.entradasCent, r.qtdEntradas + ' recebimento(s) no período', ''],
                ['Lucro (50%)', r.lucroCent, 'Metade do recebido', '#C724B1'],
                ['Caixa de reposição (50%)', r.reposicaoCent, 'Metade do recebido', '#4A74A7'],
                ['Saídas', r.saidasCent, 'Total lançado no período', '#dc2626'],
                ['Resultado', r.resultadoCent, 'Entradas − saídas', r.resultadoCent < 0 ? '#dc2626' : '#16a34a']
            ].map(function (m) {
                return '<div class="input-bg border rounded-2xl p-3 min-w-0">' +
                    '<div class="text-[10px] font-black uppercase tracking-wider text-subtle break-words">' + escapeHtml(m[0]) + '</div>' +
                    '<div class="text-base sm:text-xl font-black font-mono break-words mt-1"' + (m[3] ? ' style="color:' + m[3] + '"' : '') + '>' + formatarReais(m[1]) + '</div>' +
                    '<div class="text-[11px] text-subtle mt-1 break-words">' + escapeHtml(m[2]) + '</div></div>';
            }).join('');
            var pagamentos = FORMAS_PAGAMENTO.map(function (f) {
                return linhaRelatorio(f.nome, r.porPagamento[f.id] || 0, f.id === 'fiado' ? 'Parcelas recebidas no período' : '');
            }).join('') + (r.porPagamento.outro ? linhaRelatorio('Sem forma', r.porPagamento.outro, '') : '');
            var categorias = CATEGORIAS_SAIDA.filter(function (c) { return (r.porCategoria[c.id] || 0) > 0; })
                .sort(function (a, b) { return (r.porCategoria[b.id] || 0) - (r.porCategoria[a.id] || 0); })
                .map(function (c) { return linhaRelatorio(c.nome, r.porCategoria[c.id] || 0, ''); }).join('');
            var statusOrdem = ['pendente', 'pronto', 'entregue', 'cancelado'];
            var etapasOrdem = ['aguardando', 'arte', 'producao', 'acabamento', 'pronto'];
            var pedidosHtml = r.pedidosPeriodoQtd === 0
                ? vazioRelatorio('Nenhum pedido criado neste período.')
                : linhaRelatorio('Pedidos criados no período', r.pedidosPeriodoCent, r.pedidosPeriodoQtd + ' pedido(s) · valor total dos pedidos (não é entrada recebida)') +
                  statusOrdem.map(function (st) {
                      return linhaRelatorioTexto('Status: ' + nomeStatusPedido(st), (r.pedidosPorStatus[st] || 0) + ' pedido(s)', '');
                  }).join('') +
                  etapasOrdem.map(function (et) {
                      return linhaRelatorioTexto('Etapa: ' + nomeEtapaPedido(et), (r.pedidosPorEtapa[et] || 0) + ' pedido(s)', '');
                  }).join('');
            pedidosHtml += linhaRelatorio('Falta receber de pedidos abertos (hoje)', r.faltaReceberPedidosCent, r.pedidosAbertosQtd + ' pedido(s) aberto(s) · restante depois do sinal');
            var contasHtml =
                linhaRelatorio('Contas a pagar vencidas', r.contas.vencidasPagar.cent, r.contas.vencidasPagar.qtd + ' conta(s)', '#dc2626') +
                linhaRelatorio('Contas a receber vencidas', r.contas.vencidasReceber.cent, r.contas.vencidasReceber.qtd + ' conta(s)') +
                linhaRelatorio('A pagar hoje ou nos próximos 7 dias', r.contas.proximasPagar.cent, r.contas.proximasPagar.qtd + ' conta(s)') +
                linhaRelatorio('A receber hoje ou nos próximos 7 dias', r.contas.proximasReceber.cent, r.contas.proximasReceber.qtd + ' conta(s)');
            var estoqueHtml = r.estoqueAlertas.length === 0
                ? vazioRelatorio('Nenhum item controlado com estoque baixo ou zerado.')
                : r.estoqueAlertas.map(function (item) {
                    return linhaRelatorioTexto(item.nome, item.atual + ' un. disponível',
                        (item.falta > 0 ? 'Estoque zerado · faltam ' + item.falta + ' no controle' : (item.atual <= 0 ? 'Estoque zerado' : 'Estoque baixo')) + ' · mínimo ' + item.minimo);
                }).join('');
            var comprasHtml = (r.comprasQtd === 0
                ? vazioRelatorio('Nenhuma compra registrada neste período.')
                : linhaRelatorio('Compras no período', r.comprasCent, r.comprasQtd + ' compra(s) · valor informativo: a saída vinculada já está nas saídas, sem somar duas vezes')) +
                linhaRelatorioTexto('Fornecedores cadastrados', r.fornecedoresCadastrados + '', '');
            var rankingClientes = r.rankingClientesPedidos.length === 0
                ? vazioRelatorio('Sem pedidos no período para montar o ranking.')
                : r.rankingClientesPedidos.map(function (c) {
                    return linhaRelatorio(c.nome, c.totalCent, c.pedidos + ' pedido(s) criado(s) no período');
                }).join('');
            var rankingFornecedores = r.rankingFornecedores.length === 0
                ? vazioRelatorio('Sem compras no período para montar o ranking.')
                : r.rankingFornecedores.map(function (f) {
                    return linhaRelatorio(f.nome, f.totalCent, f.compras + ' compra(s) no período');
                }).join('');
            conteudo.innerHTML =
                secaoRelatorio('Resumo de ' + rotuloPeriodo,
                    '<div class="grid grid-cols-2 lg:grid-cols-5 gap-2 min-w-0">' + metricas + '</div>' +
                    '<p class="text-[11px] text-subtle">Fiado só entra quando a parcela é recebida. Sinal e restante de pedido já são vendas separadas e não são somados de novo aqui.</p>') +
                secaoRelatorio('Entradas por forma de pagamento', pagamentos) +
                secaoRelatorio('Saídas por categoria', categorias || vazioRelatorio('Nenhuma saída neste período.')) +
                secaoRelatorio('Pedidos', pedidosHtml) +
                secaoRelatorio('Fiado em aberto (hoje)',
                    r.fiadoAbertoCent > 0
                        ? linhaRelatorio('Saldo a receber', r.fiadoAbertoCent, r.fiadoAbertoQtd + ' venda(s) fiada(s) · ' + r.fiadoClientesQtd + ' cliente(s)')
                        : vazioRelatorio('Nenhum fiado em aberto.')) +
                secaoRelatorio('Contas (hoje)', contasHtml) +
                secaoRelatorio('Estoque baixo ou zerado (hoje)', estoqueHtml) +
                secaoRelatorio('Compras e fornecedores', comprasHtml) +
                secaoRelatorio('Clientes com mais pedidos no período', rankingClientes) +
                secaoRelatorio('Fornecedores com mais compras no período', rankingFornecedores);
        }

        // Etiqueta compacta do pedido (reusa a janela de impressão dos recibos).
        function imprimirEtiquetaPedido(id) {
            var p = pedidos.find(function (x) { return x.id === id; });
            if (!p) return;
            var cliente = clientePorNome(p.cliente);
            var telefone = cliente && cliente.telefone ? formatarTelefone(cliente.telefone) : '';
            var sinal = sinalPedidoCent(p);
            var restante = restantePedidoCent(p);
            var linhas = [
                ['Cliente', p.cliente || ''],
                ['Pedido', p.obs || ''],
                ['Entrega', formatarEntrega(p.entrega) + (p.horaEntrega ? ' às ' + p.horaEntrega : '')],
                ['Status / etapa', nomeStatusPedido(p.status) + ' · ' + nomeEtapaPedido(p.etapa)],
                ['Prioridade', nomePrioridadePedido(p.prioridade)]
            ];
            if (telefone) linhas.push(['Telefone', telefone]);
            if (sinal > 0) {
                linhas.push(['Sinal recebido', formatarReais(sinal)]);
                linhas.push(['Restante', formatarReais(restante)]);
            }
            var corpo = '<div class="etiqueta-pedido">' +
                '<div class="loja">Gráfica e Papelaria Elias &amp; Tati</div>' +
                '<div class="titulo">Etiqueta de pedido</div>' +
                '<table><tbody>' + linhas.map(function (l) {
                    return '<tr><td><strong>' + escapeHtml(l[0]) + '</strong></td><td>' + escapeHtml(l[1]) + '</td></tr>';
                }).join('') + '</tbody></table>' +
                '<div class="total-etiqueta">Total: ' + formatarReais(toCentavos(p.valor)) + '</div></div>';
            abrirJanelaImpressao('Etiqueta de pedido - ' + (p.cliente || ''), corpo,
                '@page{margin:6mm}body{margin:0}.etiqueta-pedido{max-width:90mm;border:1.5px dashed #94a3b8;border-radius:3mm;padding:4mm;break-inside:avoid}' +
                '.etiqueta-pedido .loja{font-size:11px;font-weight:800;text-align:center}.etiqueta-pedido .titulo{font-size:15px;font-weight:900;text-align:center;margin:2px 0 6px}' +
                '.etiqueta-pedido table{font-size:12px}.etiqueta-pedido td{padding:4px 6px;vertical-align:top;overflow-wrap:anywhere}' +
                '.etiqueta-pedido td:last-child{text-align:left}.total-etiqueta{font-size:16px;font-weight:900;text-align:right;margin-top:8px}');
        }

        // ---------- MODO BALCÃO ----------
        function chaveItemBalcao(origem, id) { return origem + ':' + id; }
        function listaItensBalcaoDisponiveis() {
            var doCatalogo = catalogo.map(function (p) { return Object.assign({}, p, { origemBalcao: 'catalogo' }); });
            var nomesCatalogo = {};
            doCatalogo.forEach(function (p) { nomesCatalogo[normalizarBusca(p.nome)] = true; });
            var legados = produtos.filter(function (p) { return !nomesCatalogo[normalizarBusca(p.nome)]; })
                .map(function (p) { return Object.assign({}, p, { origemBalcao: 'legado' }); });
            return doCatalogo.concat(legados).sort(function (a, b) {
                var ra = a.origemBalcao === 'legado' || a.produtoRapido ? 0 : 1;
                var rb = b.origemBalcao === 'legado' || b.produtoRapido ? 0 : 1;
                if (ra !== rb) return ra - rb;
                return String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR');
            });
        }
        function itemBalcaoAtual(origem, id) {
            return origem === 'catalogo' ? itemCatalogoPorId(id) : produtos.find(function (x) { return x.id === id; });
        }
        function calcularLinhaBalcao(item, origem, quantidade) {
            var q = Math.min(999, Math.max(1, Math.floor(Number(quantidade) || 1)));
            if (origem === 'catalogo') return calcularItemOrcamento(item, q);
            var unitario = toCentavos(item && item.preco);
            return { quantidade: q, unitario: unitario, bruto: unitario * q, percentual: 0, desconto: 0, total: unitario * q };
        }
        function linhasBalcaoResolvidas() {
            return itensBalcao.map(function (linha) {
                var item = itemBalcaoAtual(linha.origem, linha.id);
                return {
                    chave: chaveItemBalcao(linha.origem, linha.id),
                    origem: linha.origem, id: linha.id, quantidade: linha.quantidade,
                    item: item || null,
                    calc: item ? calcularLinhaBalcao(item, linha.origem, linha.quantidade) : null
                };
            });
        }
        function totaisBalcao(linhas) {
            return (linhas || linhasBalcaoResolvidas()).reduce(function (acc, linha) {
                if (!linha.calc) { acc.faltando++; return acc; }
                acc.brutoCent += linha.calc.bruto;
                acc.descontoCent += linha.calc.desconto;
                acc.totalCent += linha.calc.total;
                acc.itens += linha.calc.quantidade;
                return acc;
            }, { brutoCent: 0, descontoCent: 0, totalCent: 0, itens: 0, faltando: 0 });
        }
        function trocoBalcaoCent(totalCent, recebidoCent) {
            if (recebidoCent === null || recebidoCent === undefined || !isFinite(recebidoCent)) return null;
            return recebidoCent - totalCent;
        }
        function adicionarBalcao(id, origem) {
            var item = itemBalcaoAtual(origem, id);
            if (!item) return;
            var existente = itensBalcao.find(function (l) { return l.origem === origem && l.id === id; });
            if (!existente && itensBalcao.length >= 100) { alert('Carrinho com muitos itens diferentes. Finalize esta venda antes de adicionar mais.'); return; }
            if (existente) existente.quantidade = Math.min(999, existente.quantidade + 1);
            else itensBalcao.push({ origem: origem, id: id, quantidade: 1 });
            renderBalcao();
        }
        function alterarQuantidadeBalcao(chave, delta) {
            var linha = itensBalcao.find(function (l) { return chaveItemBalcao(l.origem, l.id) === chave; });
            if (!linha) return;
            linha.quantidade = Math.min(999, Math.max(1, linha.quantidade + delta));
            renderBalcao();
        }
        function definirQuantidadeBalcao(chave, valor) {
            var linha = itensBalcao.find(function (l) { return chaveItemBalcao(l.origem, l.id) === chave; });
            if (!linha) return;
            var quantidade = Math.floor(Number(valor));
            linha.quantidade = Math.min(999, Math.max(1, isFinite(quantidade) && quantidade > 0 ? quantidade : 1));
            renderBalcao();
        }
        function removerItemBalcao(chave) {
            itensBalcao = itensBalcao.filter(function (l) { return chaveItemBalcao(l.origem, l.id) !== chave; });
            renderBalcao();
        }
        function limparBalcao() {
            if (itensBalcao.length && !confirm('Limpar o carrinho do balcão?')) return;
            itensBalcao = [];
            ['balcaoRecebido', 'vendedorRecebido'].forEach(function (id) {
                var recebido = document.getElementById(id);
                if (recebido) recebido.value = '';
            });
            ['balcaoSemTroco', 'vendedorSemTroco'].forEach(function (id) {
                var semTroco = document.getElementById(id);
                if (semTroco) semTroco.checked = false;
            });
            renderBalcao();
        }
        function selecionarPagamentoBalcao(id) {
            pagamentoBalcao = id;
            renderBalcao();
        }
        // Passo 52: Balcão e Modo Vendedor são duas telas do MESMO carrinho.
        // itensBalcao/pagamentoBalcao/finalizarBalcao continuam únicos; os
        // campos das duas telas são sincronizados para nunca divergirem.
        var modoVendedorAberto = false;
        var modoVendedorTeveFullscreen = false;
        var CAMPOS_BALCAO_VENDEDOR = [
            ['buscaBalcao', 'buscaVendedor'],
            ['balcaoCliente', 'vendedorCliente'],
            ['balcaoParcelas', 'vendedorParcelas'],
            ['balcaoRecebido', 'vendedorRecebido'],
            ['balcaoSemTroco', 'vendedorSemTroco']
        ];
        function sincronizarCamposBalcao(origem) {
            CAMPOS_BALCAO_VENDEDOR.forEach(function (par) {
                var de = document.getElementById(origem === 'vendedor' ? par[1] : par[0]);
                var para = document.getElementById(origem === 'vendedor' ? par[0] : par[1]);
                if (de && para) {
                    if (de.type === 'checkbox') para.checked = de.checked;
                    else if (para.value !== de.value) para.value = de.value;
                }
            });
        }
        function filtrarItensBalcao(termoBruto) {
            var termo = normalizarBusca(termoBruto || '');
            var digitos = String(termoBruto || '').replace(/\D/g, '');
            return listaItensBalcaoDisponiveis().filter(function (p) {
                if (!termo) return true;
                return normalizarBusca(p.nome).indexOf(termo) !== -1 ||
                    normalizarBusca(p.descricao).indexOf(termo) !== -1 ||
                    (digitos && String(p.codigoBarras || '').indexOf(digitos) !== -1);
            });
        }
        function primeiroItemBuscaBalcao(termoBruto) {
            var termo = String(termoBruto || '').trim();
            if (!termo) return null;
            var digitos = termo.replace(/\D/g, '');
            var disponiveis = listaItensBalcaoDisponiveis();
            if (digitos) {
                var exato = disponiveis.find(function (p) {
                    return String(p.codigoBarras || '') === digitos;
                });
                if (exato) return exato;
            }
            var filtrados = filtrarItensBalcao(termo);
            return filtrados.length ? filtrados[0] : null;
        }
        function teclaBuscaBalcao(event) {
            if (!event || event.key !== 'Enter') return;
            event.preventDefault();
            var campo = event.target;
            var item = primeiroItemBuscaBalcao(campo ? campo.value : '');
            if (!item) return;
            adicionarBalcao(item.id, item.origemBalcao);
            ['buscaBalcao', 'buscaVendedor'].forEach(function (id) {
                var busca = document.getElementById(id);
                if (busca) busca.value = '';
            });
            renderBalcao();
            if (campo && campo.focus) campo.focus();
        }
        function htmlProdutosBalcao(exibidos, qtdNoCarrinho, vendedor) {
            if (exibidos.length === 0) {
                return '<div class="' + (vendedor ? '' : 'col-span-2 sm:col-span-3 ') +
                    'py-6 text-center text-subtle text-xs italic">Nenhum item encontrado. Cadastre no Catálogo ou ajuste a busca.</div>';
            }
            return exibidos.map(function (p) {
                var noCarrinho = qtdNoCarrinho[chaveItemBalcao(p.origemBalcao, p.id)] || 0;
                return '<button type="button" data-id="' + escapeHtml(p.id) + '" data-origem="' + p.origemBalcao +
                    '" class="btn-balcao-add balcao-item-card input-bg border rounded-xl px-3 py-3 text-left active:scale-95 transition-transform min-w-0' +
                    (vendedor ? ' vendedor-item' : '') + '">' +
                    '<div class="' + (vendedor ? 'vendedor-item-nome ' : 'text-sm ') + 'font-bold leading-tight break-words">' +
                    escapeHtml(p.nome || '') + (p.origemBalcao === 'legado' ? ' <span class="text-[10px] text-subtle">(antigo)</span>' : '') + '</div>' +
                    '<div class="' + (vendedor ? 'vendedor-item-preco ' : 'text-xs ') + 'font-mono font-bold accent-text mt-0.5 break-words">' + formatarReais(toCentavos(p.preco)) + '</div>' +
                    (p.origemBalcao === 'catalogo' && usaEstoqueItem(p) ? '<div class="text-[11px] font-bold mt-0.5 break-words">' + escapeHtml(textoEstoqueItem(p)) + '</div>' : '') +
                    (p.origemBalcao === 'catalogo' && descontosDoItem(p).length ? '<div class="text-[11px] text-subtle mt-0.5 break-words">' + escapeHtml(textoDescontos(p)) + '</div>' : '') +
                    (noCarrinho ? '<div class="' + (vendedor ? 'vendedor-item-qtd text-xs' : 'text-[11px] font-black mt-1') + '">No carrinho: ' + noCarrinho + '</div>' : '') +
                    '</button>';
            }).join('');
        }
        function htmlCarrinhoBalcao(linhas, vendedor) {
            if (linhas.length === 0) {
                return '<div class="py-6 text-center text-subtle text-xs italic">Carrinho vazio. Toque num item ' +
                    (vendedor ? 'ao lado' : 'acima') + ' para adicionar.</div>';
            }
            return linhas.map(function (linha) {
                if (!linha.item) {
                    return '<div class="flex flex-wrap items-center justify-between gap-2 py-2 border-b border-subtle min-w-0">' +
                        '<div class="text-sm font-bold break-words">Item removido do catálogo</div>' +
                        '<button type="button" data-chave="' + escapeHtml(linha.chave) + '" class="btn-balcao-remover input-bg border text-xs font-bold px-3 py-2 rounded-xl">Remover</button></div>';
                }
                var btnQtd = vendedor ? ' vendedor-qtd-btn' : ' w-9 h-9';
                return '<div class="py-2 border-b border-subtle min-w-0">' +
                    '<div class="flex flex-wrap items-baseline justify-between gap-2 min-w-0">' +
                    '<div class="min-w-0 flex-1"><div class="' + (vendedor ? 'text-base' : 'text-sm') + ' font-bold break-words">' + escapeHtml(linha.item.nome || '') + '</div>' +
                    '<div class="text-[11px] text-subtle break-words">' + formatarReais(linha.calc.unitario) + ' cada' +
                    (linha.calc.percentual > 0 ? ' · desconto de ' + Number(linha.calc.percentual).toLocaleString('pt-BR') + '% (-' + formatarReais(linha.calc.desconto) + ')' : '') +
                    (linha.origem === 'catalogo' && usaEstoqueItem(linha.item) ? ' · ' + escapeHtml(textoEstoqueItem(linha.item)) : '') + '</div></div>' +
                    '<div class="font-mono font-black break-words">' + formatarReais(linha.calc.total) + '</div></div>' +
                    '<div class="balcao-linha-acoes flex items-center gap-2 mt-2">' +
                    '<button type="button" data-chave="' + escapeHtml(linha.chave) + '" class="btn-balcao-menos input-bg border rounded-lg' + btnQtd + ' flex items-center justify-center" aria-label="Diminuir quantidade"><i class="fa-solid fa-minus"></i></button>' +
                    '<span class="flex items-center gap-0.5"><input type="number" inputmode="numeric" min="1" max="999" step="1" value="' + linha.calc.quantidade + '" data-chave="' + escapeHtml(linha.chave) + '" class="input-qtd-balcao input-bg border rounded-lg w-16 px-1 text-center font-mono font-bold focus:outline-none focus:ring-2 accent-ring' + (vendedor ? ' vendedor-qtd-input' : ' h-9') + '" aria-label="Quantidade de ' + escapeHtml(linha.item.nome || 'item') + '" title="Digite a quantidade"><span class="font-mono font-bold">x</span></span>' +
                    '<button type="button" data-chave="' + escapeHtml(linha.chave) + '" class="btn-balcao-mais input-bg border rounded-lg' + btnQtd + ' flex items-center justify-center" aria-label="Aumentar quantidade"><i class="fa-solid fa-plus"></i></button>' +
                    '<button type="button" data-chave="' + escapeHtml(linha.chave) + '" class="btn-balcao-remover input-bg border text-xs font-bold px-3 py-2 rounded-xl" style="color:#dc2626"><i class="fa-solid fa-trash-can"></i> Remover</button>' +
                    '</div></div>';
            }).join('');
        }
        function htmlPagamentoBalcao(vendedor) {
            return FORMAS_PAGAMENTO.map(function (f) {
                var ativo = f.id === pagamentoBalcao;
                return '<button type="button" onclick="selecionarPagamentoBalcao(\'' + f.id + '\')" class="input-bg border rounded-xl px-3.5 py-2 text-xs font-bold flex items-center gap-2' +
                    (vendedor ? ' vendedor-pagamento' : '') + (ativo ? ' accent-bg text-white' : '') + '">' +
                    '<i class="fa-solid ' + f.icone + '"></i> ' + f.nome + '</button>';
            }).join('');
        }
        function renderBalcao() {
            var grade = document.getElementById('gradeBalcao');
            if (!grade) return;
            var buscaEl = document.getElementById('buscaBalcao');
            var disponiveis = filtrarItensBalcao(buscaEl ? buscaEl.value : '');
            var qtdNoCarrinho = {};
            itensBalcao.forEach(function (l) { qtdNoCarrinho[chaveItemBalcao(l.origem, l.id)] = l.quantidade; });

            var exibidos = disponiveis.slice(0, 60);
            grade.innerHTML = htmlProdutosBalcao(exibidos, qtdNoCarrinho, false);
            var aviso = document.getElementById('avisoBalcaoItens');
            if (aviso) aviso.textContent = disponiveis.length > exibidos.length
                ? 'Mostrando ' + exibidos.length + ' de ' + disponiveis.length + ' itens. Use a busca para encontrar os outros.'
                : disponiveis.length + ' item(ns) disponível(is).';

            var linhas = linhasBalcaoResolvidas();
            document.getElementById('listaBalcaoItens').innerHTML = htmlCarrinhoBalcao(linhas, false);
            document.getElementById('grupoPagamentoBalcao').innerHTML = htmlPagamentoBalcao(false);

            // Mesma renderização, a partir do mesmo estado, no Modo Vendedor.
            var gradeVendedor = document.getElementById('gradeVendedor');
            if (gradeVendedor) {
                var exibidosVendedor = disponiveis.slice(0, 80);
                gradeVendedor.innerHTML = htmlProdutosBalcao(exibidosVendedor, qtdNoCarrinho, true);
                var avisoVendedor = document.getElementById('avisoVendedorItens');
                if (avisoVendedor) avisoVendedor.textContent = disponiveis.length > exibidosVendedor.length
                    ? 'Mostrando ' + exibidosVendedor.length + ' de ' + disponiveis.length + ' itens. Use a busca para encontrar os outros.'
                    : disponiveis.length + ' item(ns) disponível(is).';
                document.getElementById('listaVendedorItens').innerHTML = htmlCarrinhoBalcao(linhas, true);
                document.getElementById('grupoPagamentoVendedor').innerHTML = htmlPagamentoBalcao(true);
            }
            renderBalcaoResumo();
        }
        function renderBalcaoResumo() {
            var totaisEl = document.getElementById('balcaoTotais');
            if (!totaisEl) return;
            var totais = totaisBalcao();
            function htmlTotais(vendedor) {
                // Passo 60: fiado soma a taxa uma vez no checkout inteiro.
                var taxaCent = pagamentoBalcao === 'fiado' && totais.totalCent > 0 ? TAXA_FIADO_CENT : 0;
                return '<div class="flex flex-wrap justify-between gap-2"><span class="text-subtle font-bold">Subtotal</span><span class="font-mono font-bold">' + formatarReais(totais.brutoCent) + '</span></div>' +
                    (totais.descontoCent > 0 ? '<div class="flex flex-wrap justify-between gap-2"><span class="text-subtle font-bold">Descontos por quantidade</span><span class="font-mono font-bold">-' + formatarReais(totais.descontoCent) + '</span></div>' : '') +
                    (taxaCent > 0 ? '<div class="flex flex-wrap justify-between gap-2"><span class="text-subtle font-bold">Taxa do fiado</span><span class="font-mono font-bold">' + formatarReais(taxaCent) + '</span></div>' : '') +
                    '<div class="flex flex-wrap items-end justify-between gap-2 ' + (vendedor ? '' : 'text-base') + '"><span class="font-black">Total' + (taxaCent > 0 ? ' com a taxa' : '') + '</span><span class="font-mono font-black' +
                    (vendedor ? ' vendedor-total' : '') + '">' + formatarReais(totais.totalCent + taxaCent) + '</span></div>';
            }
            totaisEl.innerHTML = htmlTotais(false);
            var totaisVendedor = document.getElementById('vendedorTotais');
            if (totaisVendedor) totaisVendedor.innerHTML = htmlTotais(true);
            var qtdVendedor = document.getElementById('vendedorQtdCarrinho');
            if (qtdVendedor) qtdVendedor.textContent = totais.itens + ' item(ns)';

            var campoParcelas = document.getElementById('balcaoCampoParcelas');
            if (campoParcelas) campoParcelas.classList.toggle('hidden-app', pagamentoBalcao !== 'fiado');
            var campoRecebido = document.getElementById('balcaoCampoRecebido');
            if (campoRecebido) campoRecebido.classList.toggle('hidden-app', pagamentoBalcao !== 'dinheiro' && pagamentoBalcao !== 'pix');
            ['vendedorCampoCliente', 'vendedorCampoParcelas'].forEach(function (id) {
                var campo = document.getElementById(id);
                if (campo) campo.classList.toggle('hidden-app', pagamentoBalcao !== 'fiado');
            });
            var campoRecebidoVendedor = document.getElementById('vendedorCampoRecebido');
            if (campoRecebidoVendedor) campoRecebidoVendedor.classList.toggle('hidden-app', pagamentoBalcao !== 'dinheiro' && pagamentoBalcao !== 'pix');

            var recebidoEl = document.getElementById('balcaoRecebido');
            var recebidoTxt = recebidoEl ? recebidoEl.value.trim() : '';
            var semTrocoEl = document.getElementById('balcaoSemTroco');
            var semTroco = !!(semTrocoEl && semTrocoEl.checked);
            var recebidoCentResumo = recebidoTxt ? Math.round(parseValor(recebidoTxt) * 100) : null;
            var extraResumo = extraSemTrocoCent(pagamentoBalcao, totais.totalCent, recebidoCentResumo, semTroco);
            var mostrarSemTroco = (pagamentoBalcao === 'dinheiro' || pagamentoBalcao === 'pix') &&
                recebidoCentResumo !== null && isFinite(recebidoCentResumo) && recebidoCentResumo > totais.totalCent;
            ['balcaoCampoSemTroco', 'vendedorCampoSemTroco'].forEach(function (id) {
                var campo = document.getElementById(id);
                if (campo) campo.classList.toggle('hidden-app', !mostrarSemTroco);
            });
            ['balcaoTroco', 'vendedorTroco'].forEach(function (id) {
                var trocoEl = document.getElementById(id);
                if (!trocoEl) return;
                if ((pagamentoBalcao !== 'dinheiro' && pagamentoBalcao !== 'pix') || !recebidoTxt) {
                    trocoEl.textContent = '';
                } else {
                    var recebido = parseValor(recebidoTxt);
                    if (!isFinite(recebido) || recebido < 0) {
                        trocoEl.textContent = 'Confira o valor recebido.';
                        trocoEl.style.color = '#dc2626';
                    } else if (extraResumo > 0) {
                        trocoEl.textContent = 'Extra sem troco: ' + formatarReais(extraResumo) + ' (entra na venda)';
                        trocoEl.style.color = '#16a34a';
                    } else {
                        var troco = trocoBalcaoCent(totais.totalCent, Math.round(recebido * 100));
                        trocoEl.textContent = troco >= 0 ? 'Troco: ' + formatarReais(troco) : 'Falta: ' + formatarReais(-troco);
                        trocoEl.style.color = troco >= 0 ? '#16a34a' : '#dc2626';
                    }
                }
            });
            ['btnFinalizarBalcao', 'btnFinalizarVendedor'].forEach(function (id) {
                var btn = document.getElementById(id);
                if (btn) btn.disabled = itensBalcao.length === 0 || totais.faltando > 0;
            });
        }
        function deveFecharModoVendedorAoSairFullscreen(aberto, teveFullscreen, fullscreenAtual) {
            return !!aberto && !!teveFullscreen && !fullscreenAtual;
        }
        function focarBuscaVendedor() {
            var busca = document.getElementById('buscaVendedor');
            if (!busca || !busca.focus) return;
            var ponteiroFino = typeof window !== 'undefined' && window.matchMedia &&
                window.matchMedia('(pointer: fine)').matches;
            if (ponteiroFino) busca.focus();
        }
        function abrirModoVendedor() {
            var tela = document.getElementById('modoVendedor');
            if (!tela) return;
            sincronizarCamposBalcao('balcao');
            modoVendedorAberto = true;
            modoVendedorTeveFullscreen = !!document.fullscreenElement;
            tela.classList.remove('hidden-app');
            if (document.body && document.body.classList) document.body.classList.add('modo-vendedor-aberto');
            if (typeof fecharMenu === 'function') fecharMenu();
            renderBalcao();
            // Tela cheia de verdade quando o navegador permite; se negar ou
            // não existir (alguns celulares/PWA), o overlay fixo continua
            // ocupando 100% da tela.
            try {
                var alvo = document.documentElement;
                if (alvo && alvo.requestFullscreen && !document.fullscreenElement) {
                    var promessa = alvo.requestFullscreen();
                    if (promessa && promessa.catch) promessa.catch(function () {});
                }
            } catch (e) {}
            focarBuscaVendedor();
        }
        function fecharModoVendedor() {
            if (!modoVendedorAberto) return;
            modoVendedorAberto = false;
            modoVendedorTeveFullscreen = false;
            var tela = document.getElementById('modoVendedor');
            if (tela) tela.classList.add('hidden-app');
            if (document.body && document.body.classList) document.body.classList.remove('modo-vendedor-aberto');
            try {
                if (document.fullscreenElement && document.exitFullscreen) {
                    var promessa = document.exitFullscreen();
                    if (promessa && promessa.catch) promessa.catch(function () {});
                }
            } catch (e) {}
            renderBalcao();
        }
        function finalizarModoVendedor() {
            sincronizarCamposBalcao('vendedor');
            var tinhaItens = itensBalcao.length > 0;
            finalizarBalcao();
            sincronizarCamposBalcao('balcao');
            if (tinhaItens && itensBalcao.length === 0) {
                // Venda feita: fica no Modo Vendedor, pronto para o próximo.
                ['buscaBalcao', 'buscaVendedor'].forEach(function (id) {
                    var busca = document.getElementById(id);
                    if (busca) busca.value = '';
                });
                renderBalcao();
                focarBuscaVendedor();
            }
        }
        if (document.addEventListener) {
            document.addEventListener('fullscreenchange', function () {
                if (document.fullscreenElement) {
                    if (modoVendedorAberto) modoVendedorTeveFullscreen = true;
                    return;
                }
                if (deveFecharModoVendedorAoSairFullscreen(
                    modoVendedorAberto, modoVendedorTeveFullscreen, document.fullscreenElement)) {
                    fecharModoVendedor();
                }
            });
            document.addEventListener('keydown', function (e) {
                if (e.key === 'Escape' && modoVendedorAberto && !document.fullscreenElement) {
                    fecharModoVendedor();
                }
            });
        }
        function finalizarBalcao() {
            var linhas = linhasBalcaoResolvidas();
            if (!linhas.length) { alert('Adicione pelo menos um item ao carrinho.'); return; }
            if (linhas.some(function (l) { return !l.item; })) {
                alert('Um item do carrinho foi removido do catálogo. Remova essa linha e tente de novo.');
                return;
            }
            var totais = totaisBalcao(linhas);
            if (totais.totalCent <= 0) {
                alert('O total ficou zerado (desconto de 100%?). Confira os preços/descontos antes de finalizar.');
                return;
            }
            var cliente = (document.getElementById('balcaoCliente').value || '').trim().slice(0, 100);
            var parcelas = pagamentoBalcao === 'fiado' ? lerParcelasInput('balcaoParcelas') : 1;
            if (pagamentoBalcao === 'fiado' && !cliente) {
                alert('Informe o nome do cliente para o fiado.');
                document.getElementById(modoVendedorAberto ? 'vendedorCliente' : 'balcaoCliente').focus();
                return;
            }
            if (pagamentoBalcao === 'fiado' && (!isFinite(parcelas) || parcelas < 1 || parcelas > 60)) {
                alert('Informe as parcelas do fiado entre 1 e 60.');
                return;
            }
            var recebidoCent = null;
            if (pagamentoBalcao === 'dinheiro' || pagamentoBalcao === 'pix') {
                var recebidoTxt = (document.getElementById('balcaoRecebido').value || '').trim();
                if (recebidoTxt) {
                    var recebido = parseValor(recebidoTxt);
                    if (!isFinite(recebido) || recebido < 0) { alert('Confira o valor recebido.'); return; }
                    recebidoCent = Math.round(recebido * 100);
                    if (recebidoCent < totais.totalCent) {
                        alert('O valor recebido é menor que o total. Falta ' + formatarReais(totais.totalCent - recebidoCent) + '.');
                        return;
                    }
                }
            }
            var faltasBalcao = faltasEstoqueAgregadas(linhas.filter(function (l) { return l.origem === 'catalogo'; })
                .map(function (l) { return { item: l.item, quantidade: l.calc.quantidade }; }));
            if (faltasBalcao.length && !confirm('Estoque insuficiente em: ' + faltasBalcao.join('; ') +
                '. Registrar mesmo assim? O disponível fica em zero e a falta fica registrada no controle até a próxima entrada cobrir.')) return;

            var agora = new Date().toISOString();
            var autor = (auth.currentUser && auth.currentUser.email) || '';
            var batch = db.batch();
            var refsVendas = [];
            var baixasEstoque = agregarBaixasEstoque(linhas.filter(function (l) { return l.origem === 'catalogo'; })
                .map(function (l) { return { item: l.item, quantidade: l.calc.quantidade }; }));
            var semTrocoFinal = !!(document.getElementById('balcaoSemTroco') && document.getElementById('balcaoSemTroco').checked);
            var extraCent = extraSemTrocoCent(pagamentoBalcao, totais.totalCent, recebidoCent, semTrocoFinal);
            // Passo 60: taxa do fiado uma vez no checkout, na primeira venda
            // do carrinho (como o extra sem troco), identificada em taxaFiado.
            var taxaCent = pagamentoBalcao === 'fiado' ? TAXA_FIADO_CENT : 0;
            var extraAplicado = false;
            linhas.forEach(function (linha) {
                if (linha.calc.total > 0) {
                    var ref = db.collection('vendas').doc();
                    refsVendas.push(ref);
                    var extraLinha = extraAplicado ? 0 : extraCent;
                    var taxaLinha = extraAplicado ? 0 : taxaCent;
                    extraAplicado = true;
                    batch.set(ref, {
                        valor: (valorVendaComExtraCent(linha.calc.total, extraLinha) + taxaLinha) / 100,
                        extraSemTroco: extraLinha / 100,
                        taxaFiado: taxaLinha / 100,
                        obs: (((linha.calc.quantidade > 1 ? linha.calc.quantidade + 'x ' : '') + (linha.item.nome || '')) +
                            (taxaLinha > 0 ? ' (+ taxa do fiado ' + formatarReais(taxaLinha) + ')' : '') +
                            (extraLinha > 0 ? ' (+ extra sem troco ' + formatarReais(extraLinha) + ')' : '')).slice(0, 200),
                        pagamento: pagamentoBalcao,
                        cliente: cliente,
                        parcelasTotal: parcelas,
                        pagamentosFiado: [],
                        quitado: false,
                        data: agora,
                        autor: autor
                    });
                }
            });
            baixasEstoque.forEach(function (baixa) {
                adicionarMovimentacaoEstoqueBatch(batch, baixa.item, -baixa.quantidade, 'balcao',
                    refsVendas.length ? refsVendas[0].id : '', 'Venda no balcão');
            });
            var totalCent = totais.totalCent;
            var pagamentoNome = nomePagamento(pagamentoBalcao);
            var troco = recebidoCent === null ? null : trocoBalcaoCent(totalCent, recebidoCent);
            batch.commit().catch(function (err) {
                alert('Erro ao guardar a venda do balcão na nuvem: ' + err.message + ' Confira em Vendas se ela entrou; se não entrou, registre de novo.');
            });
            mostrarToast('✓ Balcão · ' + formatarReais(valorVendaComExtraCent(totalCent, extraCent) + taxaCent) + ' · ' + pagamentoNome +
                (taxaCent > 0 ? ' · inclui taxa do fiado ' + formatarReais(taxaCent) : '') +
                (extraCent > 0 ? ' · extra sem troco ' + formatarReais(extraCent)
                    : (troco !== null && troco > 0 ? ' · troco ' + formatarReais(troco) : '')), function () {
                var desfazer = db.batch();
                refsVendas.forEach(function (ref) { desfazer.delete(ref); });
                baixasEstoque.forEach(function (baixa) {
                    var atual = itemEstoqueCompartilhado(itemCatalogoPorId(baixa.catalogoId));
                    if (atual) {
                        adicionarMovimentacaoEstoqueBatch(desfazer, atual, baixa.quantidade, 'desfazer-balcao',
                            refsVendas.length ? refsVendas[0].id : '', 'Desfazer venda no balcão');
                    }
                });
                desfazer.commit().catch(function (err) { alert('Erro ao desfazer a venda do balcão: ' + err.message); });
            });
            itensBalcao = [];
            document.getElementById('balcaoCliente').value = '';
            document.getElementById('balcaoParcelas').value = '1';
            document.getElementById('balcaoRecebido').value = '';
            if (document.getElementById('balcaoSemTroco')) document.getElementById('balcaoSemTroco').checked = false;
            sincronizarCamposBalcao('balcao');
            renderBalcao();
        }

