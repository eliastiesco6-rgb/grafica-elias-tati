        // ---------- AGENDA DE ENTREGAS / FORNECEDORES / COMPRAS (Passo 40) ----------
        function diasParaEntrega(pedido) {
            var partes = String(pedido && pedido.entrega || '').split('-').map(Number);
            if (partes.length !== 3 || !partes[0] || !partes[1] || !partes[2]) return null;
            var destino = new Date(partes[0], partes[1] - 1, partes[2]);
            if (destino.getFullYear() !== partes[0] || destino.getMonth() !== partes[1] - 1 || destino.getDate() !== partes[2]) return null;
            var hoje = new Date(); hoje.setHours(0, 0, 0, 0);
            return Math.round((destino - hoje) / 86400000);
        }
        function textoPrazoAgenda(dias) {
            if (dias === null) return 'Sem data de entrega';
            if (dias < 0) return '⚠️ Atrasado há ' + Math.abs(dias) + ' dia(s)';
            if (dias === 0) return '⚠️ Entrega hoje';
            if (dias === 1) return 'Entrega amanhã';
            return 'Entrega em ' + dias + ' dia(s)';
        }
        function ordenarAgenda(a, b) {
            var da = diasParaEntrega(a), db = diasParaEntrega(b);
            var va = da === null ? 99999 : da, vb = db === null ? 99999 : db;
            if (va !== vb) return va - vb;
            var horaA = a.horaEntrega || '99:99', horaB = b.horaEntrega || '99:99';
            if (horaA !== horaB) return horaA < horaB ? -1 : 1;
            var prioridades = { urgente: 0, alta: 1, normal: 2 };
            var pa = prioridades[a.prioridade] == null ? 2 : prioridades[a.prioridade];
            var pb = prioridades[b.prioridade] == null ? 2 : prioridades[b.prioridade];
            if (pa !== pb) return pa - pb;
            return String(a.cliente || '').localeCompare(String(b.cliente || ''), 'pt-BR');
        }
        function cardAgenda(p) {
            var dias = diasParaEntrega(p);
            var restante = restantePedidoCent(p);
            var whatsapp = linkWhatsAppCliente(p.cliente, '', 'WhatsApp');
            return '<article class="input-bg border rounded-2xl p-3 mb-2 min-w-0">' +
                '<div class="flex flex-wrap justify-between gap-2 min-w-0">' +
                    '<div class="flex-1 min-w-0"><div class="font-black text-sm break-words">' + escapeHtml(p.cliente || 'Sem cliente') + ' — ' + escapeHtml(p.obs || '') + '</div>' +
                    '<div class="text-[11px] text-subtle font-bold mt-0.5 break-words">' + escapeHtml(textoPrazoAgenda(dias)) + ' · ' + escapeHtml(formatarEntrega(p.entrega)) + (p.horaEntrega ? ' às ' + escapeHtml(p.horaEntrega) : '') + ' · ' + escapeHtml(nomeStatusPedido(p.status)) + ' · ' + escapeHtml(nomeEtapaPedido(p.etapa)) + ' · Prioridade: ' + escapeHtml(nomePrioridadePedido(p.prioridade)) + '</div></div>' +
                    '<div class="font-mono font-black break-words">' + (restante > 0 ? 'Falta ' + formatarReais(restante) : 'Pago') + '</div>' +
                '</div>' +
                '<div class="flex flex-wrap gap-2 mt-3 min-w-0">' +
                    '<button type="button" onclick="trocarAba(\'pedidos\')" class="input-bg border text-xs font-bold px-3 py-2 rounded-xl">Abrir em Pedidos</button>' + whatsapp +
                '</div></article>';
        }
        function renderAgenda() {
            var alvo = document.getElementById('listaAgenda');
            var abertos = pedidos.filter(function (p) { return p.status === 'pendente' || p.status === 'pronto'; }).slice().sort(ordenarAgenda);
            var grupos = [
                { titulo: 'Atrasados', itens: abertos.filter(function (p) { var d = diasParaEntrega(p); return d !== null && d < 0; }) },
                { titulo: 'Hoje', itens: abertos.filter(function (p) { return diasParaEntrega(p) === 0; }) },
                { titulo: 'Amanhã', itens: abertos.filter(function (p) { return diasParaEntrega(p) === 1; }) },
                { titulo: 'Próximos 7 dias', itens: abertos.filter(function (p) { var d = diasParaEntrega(p); return d !== null && d >= 2 && d <= 7; }) },
                { titulo: 'Depois de 7 dias', itens: abertos.filter(function (p) { var d = diasParaEntrega(p); return d !== null && d > 7; }) },
                { titulo: 'Sem data', itens: abertos.filter(function (p) { return diasParaEntrega(p) === null; }) }
            ];
            var atrasados = grupos[0].itens.length, hoje = grupos[1].itens.length, amanha = grupos[2].itens.length;
            var resumo = document.getElementById('resumoAgenda');
            if (resumo) resumo.textContent = abertos.length + ' aberto(s) · ' + atrasados + ' atrasado(s) · ' + hoje + ' hoje · ' + amanha + ' amanhã';
            var alerta = document.getElementById('alertaAgenda');
            if (alerta) {
                var mostrar = atrasados || hoje || amanha;
                alerta.classList.toggle('hidden-app', !mostrar);
                alerta.innerHTML = mostrar ? '<div class="flex flex-wrap items-center justify-between gap-2 min-w-0"><div class="min-w-0"><div class="text-sm font-black break-words">📦 Entregas precisando de atenção</div><div class="text-xs text-subtle mt-1 break-words">' + atrasados + ' atrasada(s) · ' + hoje + ' hoje · ' + amanha + ' amanhã</div></div><button type="button" onclick="trocarAba(\'agenda\')" class="accent-bg text-white text-xs font-bold px-3 py-2 rounded-xl">Ver agenda</button></div>' : '';
            }
            if (!alvo) return;
            if (!abertos.length) {
                alvo.innerHTML = '<div class="py-8 text-center text-subtle text-xs italic">Nenhum pedido aberto para entregar.</div>';
                return;
            }
            alvo.innerHTML = grupos.filter(function (g) { return g.itens.length; }).map(function (g) {
                return '<h4 class="text-xs font-black uppercase tracking-wider text-subtle mt-4 mb-2">' + escapeHtml(g.titulo) + ' (' + g.itens.length + ')</h4>' + g.itens.map(cardAgenda).join('');
            }).join('');
        }

        function escutarFornecedores() {
            cancelar('fornecedores');
            unsubs.fornecedores = db.collection('fornecedores').onSnapshot(function (snap) {
                errosMostrados.delete('fornecedores');
                fornecedores = snap.docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); })
                    .sort(function (a, b) { return String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR'); });
                dadosSobDemandaCarregados.fornecedores = true;
                renderFornecedores();
                atualizarAutocompleteFornecedores();
                atualizarUltimoPrecoCompra();
                renderRelatorios();
            }, tratarErro('fornecedores'));
        }
        function escutarCompras() {
            cancelar('compras');
            unsubs.compras = db.collection('compras').onSnapshot(function (snap) {
                errosMostrados.delete('compras');
                compras = snap.docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); });
                dadosSobDemandaCarregados.compras = true;
                renderCompras();
                renderFornecedores();
                atualizarUltimoPrecoCompra();
                renderRelatorios();
            }, tratarErro('compras'));
        }
        function normalizarNomeFornecedor(nome) {
            return normalizarBusca(nome || '').replace(/\s+/g, ' ').trim();
        }
        function fornecedorPorNome(nome) {
            var alvo = normalizarNomeFornecedor(nome);
            if (!alvo) return null;
            var encontrados = fornecedores.filter(function (f) { return normalizarNomeFornecedor(f.nome) === alvo; });
            return encontrados.length === 1 ? encontrados[0] : null;
        }
        function atualizarAutocompleteFornecedores() {
            var lista = document.getElementById('listaFornecedoresAutocomplete');
            if (!lista) return;
            lista.innerHTML = fornecedores.map(function (f) {
                var detalhe = f.materiais || (f.telefone ? formatarTelefone(f.telefone) : '');
                return '<option value="' + escapeHtml(f.nome || '') + '"' + (detalhe ? ' label="' + escapeHtml(detalhe) + '"' : '') + '></option>';
            }).join('');
        }
        function comprasDoFornecedor(fornecedor) {
            var alvo = normalizarNomeFornecedor(fornecedor && fornecedor.nome);
            return compras.filter(function (c) {
                return (fornecedor && c.fornecedorId && c.fornecedorId === fornecedor.id) || normalizarNomeFornecedor(c.fornecedor) === alvo;
            }).slice().sort(function (a, b) {
                return String(b.dataCompra || '').localeCompare(String(a.dataCompra || '')) || String(b.criado || '').localeCompare(String(a.criado || ''));
            });
        }
        function precoUnitarioCompraCent(c) {
            var qtd = Number(c && c.quantidade) || 0;
            return qtd > 0 ? Math.round(toCentavos(c.valorTotal) / qtd) : 0;
        }
        function formatarQuantidadeCompra(qtd) {
            var n = Number(qtd) || 0;
            return n.toLocaleString('pt-BR', { maximumFractionDigits: 3 });
        }
        function renderFornecedores() {
            var alvo = document.getElementById('listaFornecedores');
            if (!alvo) return;
            var termo = normalizarBusca(buscaFornecedoresTxt || '');
            var lista = fornecedores.filter(function (f) {
                return !termo || normalizarBusca((f.nome || '') + ' ' + (f.telefone || '') + ' ' + (f.materiais || '') + ' ' + (f.obs || '')).indexOf(termo) >= 0;
            });
            var qtd = document.getElementById('qtdFornecedores');
            if (qtd) qtd.textContent = dadosSobDemandaCarregados.fornecedores ? fornecedores.length + ' fornecedor(es)' : 'Carregando fornecedores...';
            if (!dadosSobDemandaCarregados.fornecedores) {
                alvo.innerHTML = '<p class="text-sm text-subtle py-4 text-center">Carregando fornecedores...</p>';
                return;
            }
            if (!lista.length) {
                alvo.innerHTML = '<p class="text-sm text-subtle py-4 text-center">' + (fornecedores.length ? 'Nenhum fornecedor encontrado.' : 'Nenhum fornecedor cadastrado ainda.') + '</p>';
                return;
            }
            var paginaFornecedores = paginarLista('fornecedores', lista, termo);
            alvo.innerHTML = paginaFornecedores.itens.map(function (f) {
                var historico = comprasDoFornecedor(f);
                var total = historico.reduce(function (acc, c) { return acc + toCentavos(c.valorTotal); }, 0);
                var ultima = historico[0];
                var resumo = dadosSobDemandaCarregados.compras
                    ? historico.length + ' compra(s) · total ' + formatarReais(total)
                    : 'compras carregando...';
                if (ultima) resumo += ' · última: ' + ultima.material + ' em ' + formatarEntrega(ultima.dataCompra) + ' · ' + formatarReais(toCentavos(ultima.valorTotal)) + ' (' + formatarReais(precoUnitarioCompraCent(ultima)) + '/un.)';
                var whatsapp = telefoneWhatsApp(f.telefone);
                return '<div class="flex flex-wrap items-center gap-3 py-3 border-b border-subtle last:border-b-0 min-w-0">' +
                    '<div class="flex-1 min-w-0"><div class="text-sm font-black break-words">' + escapeHtml(f.nome || '') + '</div>' +
                    '<div class="text-xs text-subtle mt-0.5 break-words">' + escapeHtml(f.telefone ? formatarTelefone(f.telefone) : 'Sem telefone') + (f.materiais ? ' · ' + escapeHtml(f.materiais) : '') + (f.obs ? ' · ' + escapeHtml(f.obs) : '') + '</div>' +
                    '<div class="text-[11px] text-subtle mt-1 break-words">' + escapeHtml(resumo) + '</div></div>' +
                    '<div class="flex flex-wrap gap-2 min-w-0">' +
                        (whatsapp ? '<a href="https://wa.me/' + whatsapp + '" target="_blank" rel="noopener" class="bg-emerald-600 text-white text-xs font-bold px-3 py-2 rounded-xl"><i class="fa-brands fa-whatsapp"></i> WhatsApp</a>' : '') +
                        '<button type="button" data-id="' + escapeHtml(f.id) + '" class="btn-fornecedor-comprar input-bg border text-xs font-bold px-3 py-2 rounded-xl">Nova compra</button>' +
                        '<button type="button" data-id="' + escapeHtml(f.id) + '" class="btn-fornecedor-editar input-bg border text-xs font-bold px-3 py-2 rounded-xl">Editar</button>' +
                        '<button type="button" data-id="' + escapeHtml(f.id) + '" class="btn-fornecedor-excluir input-bg border text-xs font-bold px-3 py-2 rounded-xl text-red-500">Excluir</button>' +
                    '</div></div>';
            }).join('') + paginaFornecedores.rodape;
        }
        function limparFormularioFornecedor() {
            editandoFornecedorId = null;
            ['fornecedorNome', 'fornecedorTelefone', 'fornecedorMateriais', 'fornecedorObs'].forEach(function (id) {
                var el = document.getElementById(id); if (el) el.value = '';
            });
            var btn = document.getElementById('btnSalvarFornecedor');
            if (btn) btn.innerHTML = '<i class="fa-solid fa-truck"></i> Salvar fornecedor';
            var cancelarBtn = document.getElementById('btnCancelarFornecedor');
            if (cancelarBtn) cancelarBtn.classList.add('hidden-app');
        }
        function salvarFornecedor(event) {
            event.preventDefault();
            if (!dadosSobDemandaCarregados.fornecedores) { alert('Aguarde os fornecedores carregarem antes de salvar.'); return; }
            var nome = document.getElementById('fornecedorNome').value.trim();
            var telefone = somenteDigitos(document.getElementById('fornecedorTelefone').value);
            var materiais = document.getElementById('fornecedorMateriais').value.trim();
            var obs = document.getElementById('fornecedorObs').value.trim();
            if (!nome) { alert('Informe o nome do fornecedor.'); return; }
            if (telefone && [10, 11, 12, 13].indexOf(telefone.length) === -1) { alert('Confira o telefone: informe DDD + número.'); return; }
            var duplicado = fornecedores.find(function (f) {
                return f.id !== editandoFornecedorId && normalizarNomeFornecedor(f.nome) === normalizarNomeFornecedor(nome);
            });
            if (duplicado) { alert('Já existe um fornecedor com esse nome. Edite o cadastro existente.'); return; }
            var existente = editandoFornecedorId ? fornecedores.find(function (f) { return f.id === editandoFornecedorId; }) : null;
            var dados = {
                nome: nome, telefone: telefone, materiais: materiais, obs: obs,
                criado: existente && existente.criado ? existente.criado : new Date().toISOString(),
                autor: (auth.currentUser && auth.currentUser.email) || ''
            };
            var editando = !!editandoFornecedorId;
            var operacao = editandoFornecedorId
                ? db.collection('fornecedores').doc(editandoFornecedorId).update(dados)
                : db.collection('fornecedores').add(dados);
            operacao.then(function () {
                limparFormularioFornecedor();
                mostrarToast(editando ? 'Fornecedor atualizado.' : 'Fornecedor salvo.');
            }).catch(function (err) { alert('Erro ao salvar fornecedor: ' + err.message); });
        }
        function editarFornecedor(id) {
            var f = fornecedores.find(function (item) { return item.id === id; });
            if (!f) return;
            editandoFornecedorId = id;
            document.getElementById('fornecedorNome').value = f.nome || '';
            document.getElementById('fornecedorTelefone').value = f.telefone ? formatarTelefone(f.telefone) : '';
            document.getElementById('fornecedorMateriais').value = f.materiais || '';
            document.getElementById('fornecedorObs').value = f.obs || '';
            document.getElementById('btnSalvarFornecedor').innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Salvar alterações';
            document.getElementById('btnCancelarFornecedor').classList.remove('hidden-app');
            document.getElementById('formFornecedor').scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        function excluirFornecedor(id) {
            var f = fornecedores.find(function (item) { return item.id === id; });
            if (!f) return;
            if (!confirm('Excluir o cadastro de ' + f.nome + '? As compras antigas não serão apagadas.')) return;
            excluirRegistroComLixeira('fornecedores', f).then(function () {
                if (editandoFornecedorId === id) limparFormularioFornecedor();
                mostrarToast('Fornecedor excluído e enviado para a lixeira.');
            }).catch(function (err) { alert('Erro ao excluir fornecedor: ' + err.message); });
        }
        function novaCompraFornecedor(id) {
            var f = fornecedores.find(function (item) { return item.id === id; });
            if (!f) return;
            limparFormularioCompra();
            document.getElementById('compraFornecedor').value = f.nome || '';
            atualizarUltimoPrecoCompra();
            document.getElementById('formCompra').scrollIntoView({ behavior: 'smooth', block: 'start' });
            document.getElementById('compraMaterial').focus();
        }

        function atualizarOpcoesEstoqueCompra() {
            var select = document.getElementById('compraItemCatalogo');
            if (!select) return;
            var atual = select.value;
            var itens = catalogo.filter(function (item) { return item.controlarEstoque && !estoqueCompartilhadoIdItem(item); });
            select.innerHTML = '<option value="">Selecione o item com estoque controlado</option>' + itens.map(function (item) {
                return '<option value="' + escapeHtml(item.id) + '">' + escapeHtml(item.nome || '') + ' · ' + escapeHtml(textoEstoqueItem(item)) + '</option>';
            }).join('');
            if (itens.some(function (item) { return item.id === atual; })) select.value = atual;
        }
        function atualizarCampoEstoqueCompra() {
            var campo = document.getElementById('campoEstoqueCompra');
            var marcado = document.getElementById('compraEntradaEstoque').checked;
            if (campo) campo.classList.toggle('hidden-app', !marcado);
            if (marcado) atualizarOpcoesEstoqueCompra();
        }
        function ultimaCompraParecida(fornecedorNome, material, ignorarId) {
            var alvoFornecedor = normalizarNomeFornecedor(fornecedorNome);
            var alvoMaterial = normalizarBusca(material || '').replace(/\s+/g, ' ').trim();
            if (!alvoFornecedor || !alvoMaterial) return null;
            var fornecedor = fornecedorPorNome(fornecedorNome);
            return compras.filter(function (c) {
                return c.id !== ignorarId && ((fornecedor && c.fornecedorId === fornecedor.id) || normalizarNomeFornecedor(c.fornecedor) === alvoFornecedor) &&
                    normalizarBusca(c.material || '').replace(/\s+/g, ' ').trim() === alvoMaterial;
            }).sort(function (a, b) {
                return String(b.dataCompra || '').localeCompare(String(a.dataCompra || '')) || String(b.criado || '').localeCompare(String(a.criado || ''));
            })[0] || null;
        }
        function atualizarUltimoPrecoCompra() {
            var alvo = document.getElementById('ultimoPrecoCompra');
            if (!alvo) return;
            var fornecedorEl = document.getElementById('compraFornecedor');
            var materialEl = document.getElementById('compraMaterial');
            if (!fornecedorEl || !materialEl) { alvo.textContent = ''; return; }
            if ((!dadosSobDemandaCarregados.compras || !dadosSobDemandaCarregados.fornecedores) &&
                fornecedorEl.value.trim() && materialEl.value.trim()) {
                alvo.textContent = 'Carregando compras para conferir o último preço...';
                return;
            }
            var ultima = ultimaCompraParecida(fornecedorEl.value, materialEl.value, editandoCompraId);
            alvo.textContent = ultima
                ? 'Último preço deste material neste fornecedor: ' + formatarReais(toCentavos(ultima.valorTotal)) + ' por ' + formatarQuantidadeCompra(ultima.quantidade) + ' (' + formatarReais(precoUnitarioCompraCent(ultima)) + '/un.) em ' + formatarEntrega(ultima.dataCompra) + '.'
                : '';
        }
        function limparFormularioCompra() {
            editandoCompraId = null;
            ['compraFornecedor', 'compraMaterial', 'compraQuantidade', 'compraValor', 'compraObs'].forEach(function (id) {
                var el = document.getElementById(id); if (el) el.value = '';
            });
            document.getElementById('compraData').value = chaveData(new Date());
            document.getElementById('compraPagamento').value = 'pix';
            document.getElementById('compraLancarSaida').checked = true;
            document.getElementById('compraEntradaEstoque').checked = false;
            document.getElementById('compraItemCatalogo').value = '';
            atualizarCampoEstoqueCompra();
            atualizarUltimoPrecoCompra();
            document.getElementById('btnSalvarCompra').innerHTML = '<i class="fa-solid fa-cart-shopping"></i> Salvar compra';
            document.getElementById('btnCancelarCompra').classList.add('hidden-app');
        }
        function dadosSaidaCompra(compra) {
            var partes = String(compra.dataCompra || '').split('-').map(Number);
            var data = partes.length === 3 ? new Date(partes[0], partes[1] - 1, partes[2], 12, 0, 0).toISOString() : new Date().toISOString();
            return {
                valor: compra.valorTotal,
                obs: ('Compra: ' + compra.material + ' — ' + compra.fornecedor).slice(0, 200),
                categoria: 'material',
                forma: compra.pagamento === 'dinheiro' ? 'dinheiro' : 'outro',
                data: data,
                autor: (auth.currentUser && auth.currentUser.email) || ''
            };
        }
        function aplicarDeltasEstoqueCompra(batch, deltas, origem, referenciaId, descricao) {
            var porPrincipal = {};
            Object.keys(deltas).forEach(function (itemId) {
                var item = itemEstoqueCompartilhado(itemCatalogoPorId(itemId));
                if (!item || !deltas[itemId]) return;
                if (!porPrincipal[item.id]) porPrincipal[item.id] = { item: item, delta: 0 };
                porPrincipal[item.id].delta += deltas[itemId];
            });
            Object.keys(porPrincipal).forEach(function (itemId) {
                var entrada = porPrincipal[itemId];
                adicionarMovimentacaoEstoqueBatch(batch, entrada.item, entrada.delta, origem, referenciaId, descricao);
            });
        }
        function salvarCompra(event) {
            event.preventDefault();
            if (!dadosSobDemandaCarregados.fornecedores || !dadosSobDemandaCarregados.compras) { alert('Aguarde fornecedores e compras carregarem antes de salvar.'); return; }
            var fornecedorNome = document.getElementById('compraFornecedor').value.trim();
            var material = document.getElementById('compraMaterial').value.trim();
            var quantidade = parseValor(document.getElementById('compraQuantidade').value);
            var valorTotal = parseValor(document.getElementById('compraValor').value);
            var dataCompra = document.getElementById('compraData').value;
            var pagamento = document.getElementById('compraPagamento').value;
            var obs = document.getElementById('compraObs').value.trim();
            var lancarSaida = document.getElementById('compraLancarSaida').checked;
            var entradaEstoque = document.getElementById('compraEntradaEstoque').checked;
            var itemCatalogoId = entradaEstoque ? document.getElementById('compraItemCatalogo').value : '';
            if (!fornecedorNome || !material || !isFinite(quantidade) || quantidade <= 0 || !isFinite(valorTotal) || valorTotal <= 0 || !dataCompra) {
                alert('Informe fornecedor, material, quantidade, valor total e data da compra.'); return;
            }
            if (['pix', 'dinheiro', 'cartao'].indexOf(pagamento) === -1) pagamento = 'pix';
            var itemEstoque = itemCatalogoId ? itemEstoqueCompartilhado(itemCatalogoPorId(itemCatalogoId)) : null;
            if (entradaEstoque && itemEstoque) itemCatalogoId = itemEstoque.id;
            if (entradaEstoque && !itemEstoque) {
                alert('Selecione um item do catálogo com estoque controlado, ou desmarque a entrada no estoque.'); return;
            }
            if (entradaEstoque && Math.floor(quantidade) !== quantidade) {
                alert('Para dar entrada no estoque, a quantidade precisa ser um número inteiro.'); return;
            }
            var fornecedor = fornecedorPorNome(fornecedorNome);
            var existente = editandoCompraId ? compras.find(function (c) { return c.id === editandoCompraId; }) : null;
            var compraRef = editandoCompraId ? db.collection('compras').doc(editandoCompraId) : db.collection('compras').doc();
            var saidaId = existente && existente.saidaId ? existente.saidaId : '';
            if (lancarSaida && !saidaId) saidaId = db.collection('saidas').doc().id;
            if (!lancarSaida) saidaId = '';
            var dados = {
                fornecedor: fornecedorNome,
                fornecedorId: fornecedor ? fornecedor.id : '',
                material: material,
                quantidade: Math.round(quantidade * 1000) / 1000,
                valorTotal: Math.round(valorTotal * 100) / 100,
                dataCompra: dataCompra,
                pagamento: pagamento,
                obs: obs,
                lancarSaida: lancarSaida,
                saidaId: saidaId,
                itemCatalogoId: entradaEstoque ? itemCatalogoId : '',
                estoqueAplicado: entradaEstoque,
                estoqueQuantidade: entradaEstoque ? Math.floor(quantidade) : 0,
                criado: existente && existente.criado ? existente.criado : new Date().toISOString(),
                autor: (auth.currentUser && auth.currentUser.email) || ''
            };
            var batch = db.batch();
            batch.set(compraRef, dados);
            if (lancarSaida) batch.set(db.collection('saidas').doc(saidaId), dadosSaidaCompra(dados));
            else if (existente && existente.saidaId) batch.delete(db.collection('saidas').doc(existente.saidaId));
            var deltas = {};
            if (existente && existente.estoqueAplicado && existente.itemCatalogoId) {
                deltas[existente.itemCatalogoId] = (deltas[existente.itemCatalogoId] || 0) - Math.max(0, Math.floor(Number(existente.estoqueQuantidade) || 0));
            }
            if (dados.estoqueAplicado && dados.itemCatalogoId) {
                deltas[dados.itemCatalogoId] = (deltas[dados.itemCatalogoId] || 0) + dados.estoqueQuantidade;
            }
            aplicarDeltasEstoqueCompra(batch, deltas, existente ? 'compra-edicao' : 'compra', compraRef.id,
                (existente ? 'Edição de compra: ' : 'Compra: ') + dados.material + ' — ' + dados.fornecedor);
            var editando = !!editandoCompraId;
            batch.commit().then(function () {
                limparFormularioCompra();
                mostrarToast(editando ? 'Compra atualizada.' : 'Compra salva.');
            }).catch(function (err) { alert('Erro ao salvar a compra: ' + err.message); });
        }
        function editarCompra(id) {
            var c = compras.find(function (item) { return item.id === id; });
            if (!c) return;
            editandoCompraId = id;
            document.getElementById('compraFornecedor').value = c.fornecedor || '';
            document.getElementById('compraMaterial').value = c.material || '';
            document.getElementById('compraQuantidade').value = String(c.quantidade == null ? '' : c.quantidade).replace('.', ',');
            document.getElementById('compraValor').value = Number(c.valorTotal || 0).toFixed(2).replace('.', ',');
            document.getElementById('compraData').value = c.dataCompra || chaveData(new Date());
            document.getElementById('compraPagamento').value = c.pagamento || 'pix';
            document.getElementById('compraObs').value = c.obs || '';
            document.getElementById('compraLancarSaida').checked = !!c.lancarSaida;
            document.getElementById('compraEntradaEstoque').checked = !!c.estoqueAplicado;
            atualizarOpcoesEstoqueCompra();
            document.getElementById('compraItemCatalogo').value = c.itemCatalogoId || '';
            atualizarCampoEstoqueCompra();
            atualizarUltimoPrecoCompra();
            document.getElementById('btnSalvarCompra').innerHTML = '<i class="fa-solid fa-check"></i> Salvar alterações';
            document.getElementById('btnCancelarCompra').classList.remove('hidden-app');
            document.getElementById('formCompra').scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        function excluirCompra(id) {
            var c = compras.find(function (item) { return item.id === id; });
            if (!c) return;
            var aviso = 'Excluir a compra de "' + c.material + '"?';
            if (c.saidaId) aviso += ' A saída vinculada também será removida.';
            if (c.estoqueAplicado) aviso += ' A entrada de estoque será desfeita.';
            if (!confirm(aviso)) return;
            var vinculadaPromise = c.saidaId ? obterDocumentoVinculado('saidas', c.saidaId) : Promise.resolve(null);
            vinculadaPromise.then(function (vinculada) {
                return excluirRegistroComLixeira('compras', c, function (batch) {
                    if (c.saidaId) {
                        if (vinculada) adicionarExclusaoLixeiraBatch(batch, 'saidas', vinculada);
                        batch.delete(db.collection('saidas').doc(c.saidaId));
                    }
                    var deltas = {};
                    if (c.estoqueAplicado && c.itemCatalogoId) deltas[c.itemCatalogoId] = -Math.max(0, Math.floor(Number(c.estoqueQuantidade) || 0));
                    aplicarDeltasEstoqueCompra(batch, deltas, 'compra-exclusao', c.id,
                        'Exclusão de compra: ' + c.material + ' — ' + c.fornecedor);
                });
            }).then(function () {
                if (editandoCompraId === id) limparFormularioCompra();
                mostrarToast('Compra excluída e enviada para a lixeira.');
            }).catch(function (err) { alert('Erro ao excluir a compra: ' + err.message); });
        }
        function renderCompras() {
            var alvo = document.getElementById('listaCompras');
            if (!alvo) return;
            var termo = normalizarBusca(buscaComprasTxt || '');
            var lista = compras.filter(function (c) {
                return !termo || normalizarBusca((c.fornecedor || '') + ' ' + (c.material || '') + ' ' + (c.obs || '')).indexOf(termo) >= 0;
            }).slice().sort(function (a, b) {
                return String(b.dataCompra || '').localeCompare(String(a.dataCompra || '')) || String(b.criado || '').localeCompare(String(a.criado || ''));
            });
            var resumo = document.getElementById('resumoCompras');
            if (resumo) resumo.textContent = dadosSobDemandaCarregados.compras
                ? lista.length + ' compra(s) · ' + formatarReais(lista.reduce(function (acc, c) { return acc + toCentavos(c.valorTotal); }, 0))
                : 'Carregando compras...';
            if (!dadosSobDemandaCarregados.compras) {
                alvo.innerHTML = '<p class="text-sm text-subtle py-4 text-center">Carregando compras...</p>';
                return;
            }
            if (!lista.length) {
                alvo.innerHTML = '<p class="text-sm text-subtle py-4 text-center">' + (compras.length ? 'Nenhuma compra encontrada.' : 'Nenhuma compra registrada ainda.') + '</p>';
                return;
            }
            var paginaCompras = paginarLista('compras', lista, termo);
            alvo.innerHTML = paginaCompras.itens.map(function (c) {
                var item = c.itemCatalogoId ? itemCatalogoPorId(c.itemCatalogoId) : null;
                var vinculos = [];
                if (c.saidaId) vinculos.push('saída vinculada');
                if (c.estoqueAplicado) vinculos.push('estoque +' + Math.floor(Number(c.estoqueQuantidade) || 0) + (item ? ' em ' + item.nome : ''));
                return '<article class="input-bg border rounded-2xl p-3 mb-2 min-w-0">' +
                    '<div class="flex flex-wrap justify-between gap-2 min-w-0">' +
                        '<div class="flex-1 min-w-0"><div class="font-black text-sm break-words">' + escapeHtml(c.material || '') + '</div>' +
                        '<div class="text-[11px] text-subtle font-bold mt-0.5 break-words">' + escapeHtml(c.fornecedor || '') + ' · ' + escapeHtml(formatarEntrega(c.dataCompra)) + ' · ' + escapeHtml(nomePagamento(c.pagamento)) + ' · qtd. ' + escapeHtml(formatarQuantidadeCompra(c.quantidade)) + ' · ' + formatarReais(precoUnitarioCompraCent(c)) + '/un.' + (vinculos.length ? ' · ' + escapeHtml(vinculos.join(' · ')) : '') + '</div>' +
                        (c.obs ? '<div class="text-xs text-subtle mt-1 break-words">' + escapeHtml(c.obs) + '</div>' : '') + '</div>' +
                        '<div class="font-mono font-black break-words">' + formatarReais(toCentavos(c.valorTotal)) + '</div>' +
                    '</div>' +
                    '<div class="flex flex-wrap gap-2 mt-3 min-w-0">' +
                        '<button type="button" data-id="' + escapeHtml(c.id) + '" class="btn-compra-editar input-bg border text-xs font-bold px-3 py-2 rounded-xl"><i class="fa-solid fa-pen"></i> Editar</button>' +
                        '<button type="button" data-id="' + escapeHtml(c.id) + '" class="btn-compra-excluir input-bg border text-xs font-bold px-3 py-2 rounded-xl" style="color:#dc2626"><i class="fa-solid fa-trash-can"></i> Excluir</button>' +
                    '</div></article>';
            }).join('') + paginaCompras.rodape;
        }

        function nomeStatusPedido(status) {
            return { pendente: 'Pendente', pronto: 'Pronto', entregue: 'Entregue', cancelado: 'Cancelado' }[status] || status || 'Pendente';
        }
        function formatarEntrega(entrega) {
            if (!entrega) return 'Sem data de entrega';
            var p = String(entrega).split('-');
            if (p.length !== 3) return String(entrega);
            return p[2] + '/' + p[1] + '/' + p[0];
        }

        function nomeEtapaPedido(etapa) {
            return { aguardando: 'Aguardando início', arte: 'Arte / aprovação', producao: 'Em produção', acabamento: 'Acabamento', pronto: 'Pronto' }[etapa] || 'Aguardando início';
        }
        function nomePrioridadePedido(prioridade) {
            return { normal: 'Normal', alta: 'Alta', urgente: 'Urgente' }[prioridade] || 'Normal';
        }
        function sinalPedidoCent(p) {
            return Math.min(toCentavos(p.valor), Math.max(0, toCentavos(p.sinal || 0)));
        }
        function restantePedidoCent(p) {
            return Math.max(0, toCentavos(p.valor) - sinalPedidoCent(p));
        }
        function proximaEtapaPedido(etapa) {
            var ordem = ['aguardando', 'arte', 'producao', 'acabamento', 'pronto'];
            var i = ordem.indexOf(etapa || 'aguardando');
            return ordem[Math.min(ordem.length - 1, (i < 0 ? 0 : i) + 1)];
        }
        function renderPedidos() {
            var alvo = document.getElementById('listaPedidos');
            if (!alvo) return;
            var ordem = { pendente: 0, pronto: 1, entregue: 2, cancelado: 3 };
            var lista = pedidos.slice().sort(function (a, b) {
                var oa = ordem[a.status] == null ? 9 : ordem[a.status];
                var ob = ordem[b.status] == null ? 9 : ordem[b.status];
                if (oa !== ob) return oa - ob;
                var prioridades = { urgente: 0, alta: 1, normal: 2 };
                var pa = prioridades[a.prioridade] == null ? 2 : prioridades[a.prioridade];
                var pb = prioridades[b.prioridade] == null ? 2 : prioridades[b.prioridade];
                if (pa !== pb) return pa - pb;
                var ea = (a.entrega || '9999') + ' ' + (a.horaEntrega || '99:99');
                var eb = (b.entrega || '9999') + ' ' + (b.horaEntrega || '99:99');
                if (ea !== eb) return ea < eb ? -1 : 1;
                return new Date(b.data) - new Date(a.data);
            });
            var termoBuscaP = buscaPedidosTxt.trim().toLowerCase();
            if (termoBuscaP) { lista = lista.filter(function (p) { return contemBusca((p.cliente || '') + ' ' + (p.obs || ''), termoBuscaP); }); }
            var abertos = pedidos.filter(function (p) { return p.status === 'pendente' || p.status === 'pronto'; });
            var faltaReceber = abertos.reduce(function (acc, p) { return acc + restantePedidoCent(p); }, 0);
            document.getElementById('resumoPedidos').textContent = abertos.length + ' aberto(s) · ' + formatarReais(somaCent(abertos)) + ' · falta receber ' + formatarReais(faltaReceber);
            if (lista.length === 0) {
                alvo.innerHTML = '<div class="py-8 text-center text-subtle text-xs italic">' + (termoBuscaP ? 'Nenhum pedido encontrado para essa busca.' : 'Nenhum pedido registado.') + '</div>';
                return;
            }
            var paginaPedidos = paginarLista('pedidos', lista, termoBuscaP);
            alvo.innerHTML = paginaPedidos.itens.map(function (p) {
                var botoes = '';
                if (p.status === 'pendente') botoes += '<button type="button" data-id="' + escapeHtml(p.id) + '" class="btn-pedido-etapa no-print input-bg border text-xs font-bold px-3 py-1.5 rounded-lg">Avançar etapa</button>';
                if (p.status === 'pendente') botoes += '<button type="button" data-id="' + escapeHtml(p.id) + '" class="btn-pedido-pronto no-print accent-bg text-white text-xs font-bold px-3 py-1.5 rounded-lg">Pronto</button>';
                if (p.status === 'pronto') botoes += '<button type="button" data-id="' + escapeHtml(p.id) + '" class="btn-pedido-entregue no-print accent-bg text-white text-xs font-bold px-3 py-1.5 rounded-lg">Entregue</button>';
                if (p.status === 'pronto') botoes += linkWhatsAppCliente(p.cliente, 'Seu pedido ficou pronto! Pode passar para retirar. Obrigado pela preferência!', 'Avisar');
                if (p.status === 'pendente' || p.status === 'pronto') {
                    botoes += '<button type="button" data-id="' + escapeHtml(p.id) + '" class="btn-pedido-edit no-print text-subtle hover:text-blue-600 p-2" title="Editar" aria-label="Editar"><i class="fa-solid fa-pen"></i></button>';
                    botoes += '<button type="button" data-id="' + escapeHtml(p.id) + '" class="btn-pedido-cancelar no-print text-subtle hover:text-amber-600 text-xs font-bold px-2 py-1.5" title="Cancelar pedido">Cancelar</button>';
                }
                botoes += '<button type="button" data-id="' + escapeHtml(p.id) + '" class="btn-pedido-recibo no-print input-bg border text-xs font-bold px-3 py-1.5 rounded-lg" title="Imprimir recibo"><i class="fa-solid fa-receipt"></i> Recibo</button>';
                botoes += '<button type="button" data-id="' + escapeHtml(p.id) + '" class="btn-pedido-etiqueta no-print input-bg border text-xs font-bold px-3 py-1.5 rounded-lg" title="Imprimir etiqueta do pedido"><i class="fa-solid fa-tag"></i> Etiqueta</button>';
                botoes += linkWhatsAppRecibo(p.cliente, textoReciboPedido(p));
                botoes += '<button type="button" data-id="' + escapeHtml(p.id) + '" class="btn-pedido-del no-print text-subtle hover:text-red-500 p-2" title="Excluir pedido" aria-label="Excluir"><i class="fa-solid fa-trash-can"></i></button>';
                return '<div class="lista-item-card flex flex-col gap-2 py-3 border-b border-subtle sm:flex-row sm:items-center sm:gap-3">' +
                    '<div class="lista-item-texto min-w-0 w-full flex-1">' +
                    '<div class="font-semibold text-sm break-words">' + escapeHtml(p.cliente) + ' — ' + escapeHtml(p.obs) + '</div>' +
                    '<div class="text-[11px] text-subtle font-mono mt-0.5 break-words">' + nomeStatusPedido(p.status) + ' · ' + nomeEtapaPedido(p.etapa) + ' · Prioridade: ' + nomePrioridadePedido(p.prioridade) + ' · Entrega: ' + escapeHtml(formatarEntrega(p.entrega)) + (p.horaEntrega ? ' às ' + escapeHtml(p.horaEntrega) : '') + ' · ' + escapeHtml(nomePagamento(p.pagamento)) + (p.pagamento === 'fiado' ? ' em ' + parcelasTotalFiado({ parcelasTotal: p.parcelasFiado }) + 'x' : '') + ' · ' + dataCSV(p.data) + '</div>' +
                    (taxaFiadoRegistroCent(p) > 0 ? '<div class="text-[11px] font-bold mt-1">Inclui taxa do fiado de ' + formatarReais(taxaFiadoRegistroCent(p)) + ' (valor sem a taxa: ' + formatarReais(valorSemTaxaFiadoCent(p)) + ')</div>' : '') +
                    (sinalPedidoCent(p) > 0 ? '<div class="text-[11px] font-bold mt-1">Sinal: ' + formatarReais(sinalPedidoCent(p)) + ' · Restante: ' + formatarReais(restantePedidoCent(p)) + '</div>' : '') +
                    '</div>' +
                    '<div class="lista-item-acoes flex w-full min-w-0 max-w-full flex-wrap items-center justify-between gap-2 sm:w-auto sm:justify-end">' +
                    '<div class="font-mono font-bold text-sm whitespace-nowrap shrink-0">' + formatarReais(toCentavos(p.valor)) + '</div>' +
                    '<div class="lista-item-botoes flex min-w-0 max-w-full flex-1 flex-wrap items-center justify-end gap-1">' + botoes + '</div>' +
                    '</div></div>';
            }).join('') + paginaPedidos.rodape;
        }
        function registrarPedido(event) {
            event.preventDefault();
            const cliente = document.getElementById('pedidoCliente').value.trim();
            const obs = document.getElementById('pedidoObs').value.trim();
            const valor = parseValor(document.getElementById('pedidoValor').value);
            const entrega = document.getElementById('pedidoEntrega').value || '';
            const pagamento = document.getElementById('pedidoPagamento').value;
            const parcelasFiado = pagamento === 'fiado' ? lerParcelasInput('pedidoParcelas') : 1;
            const prioridade = document.getElementById('pedidoPrioridade').value;
            const etapa = document.getElementById('pedidoEtapa').value;
            const horaEntrega = document.getElementById('pedidoHora').value || '';
            const sinalTexto = document.getElementById('pedidoSinal').value.trim();
            const sinal = sinalTexto ? parseValor(sinalTexto) : 0;
            const sinalPagamento = document.getElementById('pedidoSinalPagamento').value;
            if (!cliente || !obs || !isFinite(valor) || valor <= 0) {
                alert('Informe o cliente, a descrição e um valor válido (ex: 12,50).');
                return;
            }
            if (pagamento === 'fiado' && (!isFinite(parcelasFiado) || parcelasFiado < 1 || parcelasFiado > 60)) {
                alert('Informe as parcelas do fiado entre 1 e 60.');
                return;
            }
            // Passo 60: campo Valor é sem a taxa; pedido fiado novo soma
            // R$ 5 uma vez. Edição segue a regra de taxaFiadoAoSalvarCent.
            var pedidoOriginal = editandoPedidoId
                ? pedidos.find(function (x) { return x.id === editandoPedidoId; }) : null;
            var taxaPedidoCent = taxaFiadoAoSalvarCent(pedidoOriginal, pagamento);
            var totalPedidoCent = Math.round(valor * 100) + taxaPedidoCent;
            if (!isFinite(sinal) || sinal < 0 || Math.round(sinal * 100) > totalPedidoCent) {
                alert('O sinal precisa ser entre R$ 0,00 e o valor total do pedido' +
                    (taxaPedidoCent > 0 ? ' com a taxa do fiado (' + formatarReais(totalPedidoCent) + ')' : '') + '.');
                return;
            }
            var dadosPedido = {
                cliente: cliente, obs: obs, valor: totalPedidoCent / 100, taxaFiado: taxaPedidoCent / 100,
                entrega: entrega, horaEntrega: horaEntrega,
                pagamento: pagamento, parcelasFiado: parcelasFiado, prioridade: prioridade, etapa: etapa,
                sinal: Math.round(sinal * 100) / 100, sinalPagamento: sinalPagamento
            };
            if (etapa === 'pronto') dadosPedido.status = 'pronto';
            if (editandoPedidoId) {
                var pedidoAnterior = pedidos.find(function (x) { return x.id === editandoPedidoId; }) || {};
                var idEditando = editandoPedidoId;
                db.collection('pedidos').doc(idEditando).update(dadosPedido)
                    .then(function () { return sincronizarSinalPedido(idEditando, dadosPedido, pedidoAnterior); })
                    .catch(function (err) { alert('Erro ao editar o pedido: ' + err.message); });
                editandoPedidoId = null;
            } else {
                dadosPedido.status = etapa === 'pronto' ? 'pronto' : 'pendente';
                dadosPedido.vendaId = '';
                dadosPedido.sinalVendaId = '';
                dadosPedido.data = new Date().toISOString();
                dadosPedido.autor = (auth.currentUser && auth.currentUser.email) || '';
                db.collection('pedidos').add(dadosPedido)
                    .then(function (ref) { return sincronizarSinalPedido(ref.id, dadosPedido, {}); })
                    .catch(function (err) { alert('Erro ao guardar o pedido: ' + err.message); });
            }
            document.getElementById('pedidoCliente').value = '';
            document.getElementById('pedidoObs').value = '';
            document.getElementById('pedidoValor').value = '';
            document.getElementById('pedidoEntrega').value = '';
            document.getElementById('pedidoParcelas').value = '1';
            document.getElementById('pedidoPrioridade').value = 'normal';
            document.getElementById('pedidoEtapa').value = 'aguardando';
            document.getElementById('pedidoHora').value = '';
            document.getElementById('pedidoSinal').value = '';
            document.getElementById('pedidoSinalPagamento').value = 'pix';
            atualizarCampoPedidoParcelas();
            document.getElementById('btnSalvarPedido').innerHTML = '<span>Adicionar Pedido</span>';
            document.getElementById('pedidoCliente').focus();
        }

        function sincronizarSinalPedido(pedidoId, dados, anterior) {
            var sinalCent = toCentavos(dados.sinal || 0);
            var vendaId = (anterior && anterior.sinalVendaId) || '';
            if (sinalCent <= 0) {
                if (!vendaId) return Promise.resolve();
                return db.collection('vendas').doc(vendaId).delete().then(function () {
                    return db.collection('pedidos').doc(pedidoId).update({ sinalVendaId: '' });
                });
            }
            var venda = {
                valor: sinalCent / 100,
                obs: 'Sinal: ' + dados.obs,
                pagamento: dados.sinalPagamento || 'pix',
                cliente: '',
                parcelasTotal: 1,
                pagamentosFiado: [],
                quitado: false,
                data: (anterior && anterior.sinalData) || new Date().toISOString(),
                autor: (auth.currentUser && auth.currentUser.email) || ''
            };
            if (vendaId) return db.collection('vendas').doc(vendaId).update(venda);
            return db.collection('vendas').add(venda).then(function (ref) {
                return db.collection('pedidos').doc(pedidoId).update({ sinalVendaId: ref.id, sinalData: venda.data });
            });
        }
        function iniciarEdicaoPedido(id) {
            var p = pedidos.find(function (x) { return x.id === id; });
            if (!p || (p.status !== 'pendente' && p.status !== 'pronto')) return;
            editandoPedidoId = id;
            document.getElementById('pedidoCliente').value = p.cliente || '';
            document.getElementById('pedidoObs').value = p.obs || '';
            document.getElementById('pedidoValor').value = (valorSemTaxaFiadoCent(p) / 100).toFixed(2).replace('.', ',');
            document.getElementById('pedidoEntrega').value = p.entrega || '';
            document.getElementById('pedidoPagamento').value = p.pagamento || 'pix';
            document.getElementById('pedidoParcelas').value = parcelasTotalFiado({ parcelasTotal: p.parcelasFiado });
            document.getElementById('pedidoPrioridade').value = p.prioridade || 'normal';
            document.getElementById('pedidoEtapa').value = p.etapa || (p.status === 'pronto' ? 'pronto' : 'aguardando');
            document.getElementById('pedidoHora').value = p.horaEntrega || '';
            document.getElementById('pedidoSinal').value = sinalPedidoCent(p) ? (sinalPedidoCent(p) / 100).toFixed(2).replace('.', ',') : '';
            document.getElementById('pedidoSinalPagamento').value = p.sinalPagamento || 'pix';
            atualizarCampoPedidoParcelas();
            document.getElementById('btnSalvarPedido').innerHTML = '<span>Salvar edição</span>';
            document.getElementById('pedidoForm').scrollIntoView({ behavior: 'smooth' });
            document.getElementById('pedidoCliente').focus();
        }
        function entregarPedido(id) {
            var p = pedidos.find(function (x) { return x.id === id; });
            if (!p || p.status === 'entregue') return;
            var restanteCent = restantePedidoCent(p);
            var taxaEntregaCent = p.pagamento === 'fiado'
                ? Math.min(taxaFiadoRegistroCent(p), restanteCent) : 0;
            var textoTaxaEntrega = taxaEntregaCent > 0
                ? ' (inclui a taxa do fiado de ' + formatarReais(taxaFiadoRegistroCent(p)) + ', sem somar de novo)' : '';
            var textoEntrega = sinalPedidoCent(p) > 0
                ? 'Entregar o pedido de ' + p.cliente + '? Sinal já recebido: ' + formatarReais(sinalPedidoCent(p)) + '. Restante: ' + formatarReais(restanteCent) + (restanteCent > 0 ? ' como ' + nomePagamento(p.pagamento) + textoTaxaEntrega + '.' : '.')
                : 'Entregar o pedido de ' + p.cliente + ' e registrar a venda de ' + formatarReais(toCentavos(p.valor)) + ' como ' + nomePagamento(p.pagamento) + textoTaxaEntrega + '?';
            if (!confirm(textoEntrega)) return;
            if (restanteCent <= 0) {
                db.collection('pedidos').doc(id).update({ status: 'entregue', etapa: 'pronto', vendaId: p.sinalVendaId || '' })
                    .catch(function (err) { alert('Erro ao entregar o pedido: ' + err.message); });
                return;
            }
            db.collection('vendas').add({
                valor: restanteCent / 100,
                taxaFiado: taxaEntregaCent / 100,
                obs: p.obs,
                pagamento: p.pagamento || 'pix',
                cliente: p.pagamento === 'fiado' ? p.cliente : '',
                parcelasTotal: p.pagamento === 'fiado' ? parcelasTotalFiado({ parcelasTotal: p.parcelasFiado }) : 1,
                pagamentosFiado: [],
                quitado: false,
                data: new Date().toISOString(),
                autor: (auth.currentUser && auth.currentUser.email) || ''
            }).then(function (ref) {
                return db.collection('pedidos').doc(id).update({ status: 'entregue', etapa: 'pronto', vendaId: ref.id });
            }).catch(function (err) { alert('Erro ao entregar o pedido: ' + err.message); });
        }
        function avancarPedido(id, novoStatus) {
            var p = pedidos.find(function (x) { return x.id === id; });
            if (!p) return;
            if (novoStatus === 'entregue') { entregarPedido(id); return; }
            if (novoStatus === 'cancelado' && (p.status === 'entregue' || p.status === 'cancelado')) return;
            var dadosStatus = { status: novoStatus };
            if (novoStatus === 'pronto') dadosStatus.etapa = 'pronto';
            if (novoStatus === 'pendente' && p.etapa === 'pronto') dadosStatus.etapa = 'acabamento';
            var batch = db.batch();
            if (novoStatus === 'cancelado') {
                dadosStatus.estoqueDevolvido = true;
                adicionarDevolucaoEstoquePedidoBatch(batch, p, 'Pedido cancelado: ' + p.cliente + ' — ' + p.obs);
            }
            batch.update(db.collection('pedidos').doc(id), dadosStatus);
            batch.commit()
                .catch(function (err) { alert('Erro ao atualizar o pedido: ' + err.message); });
        }

        function avancarEtapaPedido(id) {
            var p = pedidos.find(function (x) { return x.id === id; });
            if (!p || p.status !== 'pendente') return;
            var etapa = proximaEtapaPedido(p.etapa || 'aguardando');
            var dados = { etapa: etapa };
            if (etapa === 'pronto') dados.status = 'pronto';
            db.collection('pedidos').doc(id).update(dados)
                .catch(function (err) { alert('Erro ao avançar a etapa: ' + err.message); });
        }
        function excluirPedido(id) {
            var p = pedidos.find(function (x) { return x.id === id; });
            if (!p) return;
            if (!confirm('Excluir o pedido de ' + p.cliente + ' (' + p.obs + ')?' + (p.status === 'entregue' ? ' A venda já registrada NÃO será apagada.' : ''))) return;
            var snapshotPedido = Object.assign({}, p);
            var devolverEstoque = p.status !== 'entregue' && !p.estoqueDevolvido && Array.isArray(p.estoqueBaixado) && p.estoqueBaixado.length;
            if (devolverEstoque) snapshotPedido.estoqueDevolvido = true;
            excluirRegistroComLixeira('pedidos', snapshotPedido, function (batch) {
                if (!devolverEstoque) return;
                adicionarDevolucaoEstoquePedidoBatch(batch, p, 'Pedido excluído: ' + p.cliente + ' — ' + p.obs);
            }).catch(function (err) { alert('Erro ao excluir o pedido: ' + err.message); });
        }

        function escutarFiados() {
            cancelar('fiados');
            unsubs.fiados = db.collection('vendas').where('pagamento', '==', 'fiado').onSnapshot(function (snap) {
                errosMostrados.delete('vendas');
                vendasFiadoTodas = snap.docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); });
                fiados = vendasFiadoTodas.filter(function (v) { return saldoFiadoCent(v) > 0; });
                renderFiados();
                renderMes();
                renderResumoHoje();
                renderCaixa();
                renderRelatorios();
            }, tratarErro('vendas'));
        }
        function renderFiados() {
            if (clientes.length) renderClientes();
            var alvo = document.getElementById('listaFiados');
            if (!alvo) return;
            var total = fiados.reduce(function (acc, v) { return acc + saldoFiadoCent(v); }, 0);
            document.getElementById('fiadosTotal').textContent = formatarReais(total);
            if (fiados.length === 0) {
                alvo.innerHTML = '<div class="py-8 text-center text-subtle text-xs italic">Nenhum fiado a receber.</div>';
                return;
            }
            var porCliente = {};
            fiados.forEach(function (v) {
                var nome = String(v.cliente || '').trim() || 'Sem cliente';
                if (!porCliente[nome]) porCliente[nome] = [];
                porCliente[nome].push(v);
            });
            var nomes = Object.keys(porCliente).sort(function (a, b) {
                var saldoB = porCliente[b].reduce(function (acc, v) { return acc + saldoFiadoCent(v); }, 0);
                var saldoA = porCliente[a].reduce(function (acc, v) { return acc + saldoFiadoCent(v); }, 0);
                return saldoB - saldoA;
            });
            var termoBuscaF = buscaFiadosTxt.trim().toLowerCase();
            if (termoBuscaF) { nomes = nomes.filter(function (n) { return n.toLowerCase().indexOf(termoBuscaF) !== -1; }); }
            if (nomes.length === 0) { alvo.innerHTML = '<div class="py-8 text-center text-subtle text-xs italic">Nenhum fiado encontrado para essa busca.</div>'; return; }
            // Passo 48: pagina as vendas fiadas (não só os grupos), mantendo
            // saldo e contagem de cada cliente calculados sobre todas as vendas.
            var vendasOrdenadasFiado = [];
            nomes.forEach(function (nome) {
                porCliente[nome].slice().sort(function (a, b) { return new Date(b.data) - new Date(a.data); })
                    .forEach(function (v) { vendasOrdenadasFiado.push(v); });
            });
            var paginaFiados = paginarLista('fiados', vendasOrdenadasFiado, termoBuscaF);
            var visiveisFiado = {};
            paginaFiados.itens.forEach(function (v) { visiveisFiado[v.id] = true; });
            alvo.innerHTML = nomes.map(function (nome) {
                var listaCompleta = porCliente[nome].slice().sort(function (a, b) { return new Date(b.data) - new Date(a.data); });
                var lista = listaCompleta.filter(function (v) { return visiveisFiado[v.id]; });
                if (!lista.length) return '';
                var itens = lista.map(function (v) {
                    var totalParcelas = parcelasTotalFiado(v);
                    var pagas = parcelasPagasFiado(v);
                    var saldo = saldoFiadoCent(v);
                    var proxima = proximaParcelaFiadoCent(v);
                    return '<div class="lista-item-card flex flex-col gap-2 py-3 border-b border-subtle sm:flex-row sm:items-center sm:gap-3">' +
                        '<div class="lista-item-texto min-w-0 w-full flex-1">' +
                        '<div class="font-semibold text-sm break-words">' + escapeHtml(v.obs) + '</div>' +
                        '<div class="text-[11px] text-subtle font-mono mt-0.5 break-words">' + dataCSV(v.data) + ' · venda de ' + formatarReais(toCentavos(v.valor)) +
                        (taxaFiadoRegistroCent(v) > 0 ? ' (inclui taxa do fiado de ' + formatarReais(taxaFiadoRegistroCent(v)) + ')' : '') +
                        ' · ' + pagas + '/' + totalParcelas + ' parcela(s) paga(s)</div>' +
                        '</div>' +
                        '<div class="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-end">' +
                        '<div class="text-left shrink-0 sm:text-right"><div class="font-mono font-bold text-sm whitespace-nowrap">' + formatarReais(saldo) + '</div><div class="text-[10px] text-subtle">falta receber</div></div>' +
                        '<div class="flex flex-col gap-1 shrink-0">' +
                        '<button type="button" data-id="' + escapeHtml(v.id) + '" class="btn-fiado-pago no-print accent-bg text-white text-xs font-bold px-3 py-1.5 rounded-lg" title="Receber a próxima parcela">' + (totalParcelas > 1 ? 'Receber ' + formatarReais(proxima) : 'Pago') + '</button>' +
                        '<button type="button" data-id="' + escapeHtml(v.id) + '" class="btn-fiado-parcelas no-print text-subtle text-[11px] font-bold px-2 py-1" title="Alterar número de parcelas">Parcelas: ' + totalParcelas + 'x</button>' +
                        '</div></div></div>';
                }).join('');
                var saldoCliente = listaCompleta.reduce(function (acc, v) { return acc + saldoFiadoCent(v); }, 0);
                var botaoWhatsFiado = linkWhatsAppCliente(nome, 'Olá, ' + nome + '! Passando para lembrar do saldo em aberto na Gráfica e Papelaria Elias & Tati: ' + formatarReais(saldoCliente) + '. Quando puder, me chama por aqui para combinarmos o pagamento. Obrigado!', 'Cobrar');
                return '<div class="py-2"><div class="flex flex-wrap justify-between items-center gap-2"><span class="font-bold text-sm">' + escapeHtml(nome) + '</span><span class="flex items-center gap-2"><span class="font-mono font-bold text-sm">' + formatarReais(saldoCliente) + ' · ' + listaCompleta.length + ' venda(s)</span>' + botaoWhatsFiado + '</span></div>' + itens + '</div>';
            }).join('') + paginaFiados.rodape;
        }
        function marcarFiadoPago(id) {
            var v = fiados.find(function (x) { return x.id === id; });
            if (!v) return;
            var nome = String(v.cliente || '').trim() || 'Sem cliente';
            var totalParcelas = parcelasTotalFiado(v);
            var pagas = parcelasPagasFiado(v);
            var valorParcela = proximaParcelaFiadoCent(v);
            var saldoDepois = saldoFiadoCent(v) - valorParcela;
            var textoParcela = totalParcelas > 1 ? ('a parcela ' + (pagas + 1) + '/' + totalParcelas + ' de ') : '';
            if (!confirm('Confirmar que ' + nome + ' pagou ' + textoParcela + formatarReais(valorParcela) + ' (' + v.obs + ')? Esse valor entra na tabela deste mês.' + (saldoDepois > 0 ? ' Ainda faltará ' + formatarReais(saldoDepois) + '.' : ' O fiado ficará quitado.'))) return;
            var pagamentos = pagamentosFiadoReais(v).slice();
            pagamentos.push({ valor: valorParcela / 100, data: new Date().toISOString(), parcela: pagas + 1 });
            var recebido = pagamentos.reduce(function (acc, p) { return acc + toCentavos(p.valor); }, 0);
            db.collection('vendas').doc(id).update({
                parcelasTotal: totalParcelas,
                pagamentosFiado: pagamentos,
                quitado: recebido >= toCentavos(v.valor)
            }).catch(function (err) { alert('Erro ao dar baixa: ' + err.message); });
        }
        function alterarParcelasFiado(id) {
            var v = fiados.find(function (x) { return x.id === id; });
            if (!v) return;
            var atual = parcelasTotalFiado(v);
            var resposta = prompt('Em quantas parcelas este fiado de ' + formatarReais(toCentavos(v.valor)) + ' será pago? (1 a 60)', String(atual));
            if (resposta === null) return;
            var novo = parseInt(resposta, 10);
            var minimo = parcelasPagasFiado(v) + (saldoFiadoCent(v) > 0 ? 1 : 0);
            if (!isFinite(novo) || novo < 1 || novo > 60 || novo < minimo) {
                alert('Informe um número de parcelas entre ' + Math.max(1, minimo) + ' e 60.');
                return;
            }
            db.collection('vendas').doc(id).update({ parcelasTotal: novo })
                .catch(function (err) { alert('Erro ao alterar as parcelas: ' + err.message); });
        }

        function mesSelecionado() {
            const inp = document.querySelector('.filtro-mes');
            return inp ? inp.value : '';
        }

        function escutarMes() {
            cancelar('vMes'); cancelar('sMes');
            const valor = mesSelecionado();
            if (!valor) return;
            const p = valor.split('-').map(Number);
            const inicio = new Date(p[0], p[1] - 1, 1).toISOString();
            const fim = new Date(p[0], p[1], 1).toISOString();
            unsubs.vMes = escutar('vendas', inicio, fim, function (l) { vendasMes = l; renderMes(); relatorioCarregadoChave = ''; renderRelatorios(); });
            unsubs.sMes = escutar('saidas', inicio, fim, function (l) { saidasMes = l; renderMes(); relatorioCarregadoChave = ''; renderRelatorios(); });
        }

        function escutarHoje() {
            cancelar('vHoje'); cancelar('sHoje');
            const inicio = isoInicioDia(hojeChave);
            unsubs.vHoje = escutar('vendas', inicio, null, function (l) { vendasHoje = l; renderResumoHoje(); renderCaixa(); });
            unsubs.sHoje = escutar('saidas', inicio, null, function (l) { saidasHoje = l; renderResumoHoje(); renderCaixa(); });
        }

        // Dia escolhido no fechamento de caixa (se for hoje, reaproveita os dados de hoje)
        function escutarDia() {
            cancelar('vDia'); cancelar('sDia');
            vendasDia = []; saidasDia = [];
            if (diaCaixa !== hojeChave) {
                const ini = isoInicioDia(diaCaixa), fim = isoProximoDia(diaCaixa);
                unsubs.vDia = escutar('vendas', ini, fim, function (l) { vendasDia = l; renderCaixa(); });
                unsubs.sDia = escutar('saidas', ini, fim, function (l) { saidasDia = l; renderCaixa(); });
            }
            renderCaixa();
        }

        function escutarProdutos() {
            cancelar('prod');
            unsubs.prod = db.collection('produtos').onSnapshot(function (snap) {
                errosMostrados.delete('produtos');
                produtos = snap.docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); })
                    .sort(function (a, b) { return String(a.nome).localeCompare(String(b.nome), 'pt-BR'); });
                renderProdutos();
                renderBalcao();
            }, tratarErro('produtos'));
        }

        // Todos os seletores de mês (Início, Vendas, Saídas) ficam sincronizados
        function trocarMes(valor) {
            if (!valor) valor = mesSelecionado();
            document.querySelectorAll('.filtro-mes').forEach(function (inp) { inp.value = valor; });
            vendasMes = []; saidasMes = [];
            renderMes();
            escutarMes();
        }

        function trocarDiaCaixa() {
            const v = document.getElementById('caixaData').value;
            diaCaixa = v || hojeChave;
            if (!v) document.getElementById('caixaData').value = diaCaixa;
            document.getElementById('caixaContado').value = '';
            escutarDia();
        }

        // ---------- PAGAMENTO ----------
        function montarBotoesPagamento() {
            document.getElementById('grupoPagamento').innerHTML = FORMAS_PAGAMENTO.map(function (f) {
                return '<button type="button" data-pag="' + f.id + '" onclick="selecionarPagamento(\'' + f.id + '\')" ' +
                    'class="btn-pag input-bg border rounded-xl px-3.5 py-2 text-xs font-bold flex items-center gap-2 transition-all">' +
                    '<i class="fa-solid ' + f.icone + '"></i> ' + f.nome + '</button>';
            }).join('');
        }

        function atualizarCampoCliente() {
            // Passo 59: nome do cliente sempre visível no lançamento manual;
            // só parcelas e ajuda do fiado aparecem no fiado.
            var fiado = pagamentoSelecionado === 'fiado';
            var campoParcelas = document.getElementById('campoParcelasFiado');
            if (campoParcelas) campoParcelas.classList.toggle('hidden-app', !fiado);
            var ajuda = document.getElementById('ajudaParcelasFiado');
            if (ajuda) ajuda.classList.toggle('hidden-app', !fiado);
            var rotulo = document.getElementById('rotuloClienteVenda');
            if (rotulo) rotulo.textContent = fiado ? 'Nome do cliente (obrigatório no fiado)' : 'Nome do cliente (opcional)';
            atualizarAjudaParcelasFiado();
            atualizarExtraVenda();
        }
        // Passo 54: valor recebido + "cliente não quer o troco" na aba Vendas.
        function lerRecebidoVendaCent() {
            var campo = document.getElementById('vendaRecebido');
            var txt = campo ? campo.value.trim() : '';
            if (!txt) return null;
            var recebido = parseValor(txt);
            if (!isFinite(recebido) || recebido < 0) return NaN;
            return Math.round(recebido * 100);
        }
        function atualizarExtraVenda() {
            var campo = document.getElementById('campoRecebidoVenda');
            if (!campo) return;
            var aceita = pagamentoSelecionado === 'dinheiro' || pagamentoSelecionado === 'pix';
            campo.classList.toggle('hidden-app', !aceita);
            var recebidoCent = lerRecebidoVendaCent();
            var valorTxt = document.getElementById('valorInput') ? document.getElementById('valorInput').value.trim() : '';
            var totalCent = valorTxt ? Math.round(parseValor(valorTxt) * 100) : null;
            var semTrocoEl = document.getElementById('vendaSemTroco');
            var semTroco = !!(semTrocoEl && semTrocoEl.checked);
            var campoSemTroco = document.getElementById('campoSemTrocoVenda');
            if (campoSemTroco) campoSemTroco.classList.toggle('hidden-app',
                !(aceita && recebidoCent !== null && isFinite(recebidoCent) && (totalCent === null || !isFinite(totalCent) || recebidoCent > totalCent)));
            var ajuda = document.getElementById('vendaTrocoAjuda');
            if (!ajuda) return;
            if (!aceita || recebidoCent === null) { ajuda.textContent = ''; return; }
            if (!isFinite(recebidoCent)) { ajuda.textContent = 'Confira o valor recebido.'; ajuda.style.color = '#dc2626'; return; }
            if (totalCent === null || !isFinite(totalCent)) {
                ajuda.textContent = semTroco ? 'O extra acima do valor da venda entra na venda.' : '';
                ajuda.style.color = '#16a34a'; return;
            }
            var extra = extraSemTrocoCent(pagamentoSelecionado, totalCent, recebidoCent, semTroco);
            if (extra > 0) {
                ajuda.textContent = 'Extra sem troco: ' + formatarReais(extra) + ' (entra na venda)';
                ajuda.style.color = '#16a34a';
            } else if (recebidoCent < totalCent) {
                ajuda.textContent = 'Falta: ' + formatarReais(totalCent - recebidoCent);
                ajuda.style.color = '#dc2626';
            } else {
                ajuda.textContent = 'Troco: ' + formatarReais(recebidoCent - totalCent);
                ajuda.style.color = '#16a34a';
            }
        }
        function selecionarPagamento(id) {
            pagamentoSelecionado = id;
            try { localStorage.setItem('grafica_pagamento', id); } catch (e) {}
            atualizarBotoesPagamento();
            atualizarCampoCliente();
        }

        function atualizarBotoesPagamento() {
            document.querySelectorAll('.btn-pag').forEach(function (btn) {
                const ativo = btn.dataset.pag === pagamentoSelecionado;
                btn.classList.toggle('accent-bg', ativo);
                btn.classList.toggle('text-white', ativo);
            });
        }

        // ---------- AVISO COM DESFAZER ----------
        function mostrarToast(texto, desfazer) {
            toastRef = desfazer || null;
            document.getElementById('toastTexto').textContent = texto;
            document.getElementById('toastDesfazer').classList.toggle('hidden-app', !desfazer);
            document.getElementById('toast').classList.remove('hidden-app');
            clearTimeout(toastTimer);
            toastTimer = setTimeout(esconderToast, 6000);
        }

        function esconderToast() {
            document.getElementById('toast').classList.add('hidden-app');
            toastRef = null;
        }

        function desfazerToast() {
            if (toastRef) { try { toastRef(); } catch (e) {} }
            esconderToast();
        }

