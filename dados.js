        // ---------- ESCUTA EM TEMPO REAL ----------
        function cancelar(chave) {
            if (unsubs[chave]) { unsubs[chave](); unsubs[chave] = null; }
        }

        function tratarErro(colecao) {
            return function (error) {
                console.error('Erro em ' + colecao + ':', error);
                if (errosMostrados.has(colecao)) return;
                errosMostrados.add(colecao);
                if (error.code === 'permission-denied') {
                    alert('Sem permissão para acessar "' + colecao + '". Confira as Regras do Firestore (a coleção precisa estar liberada para usuários logados) ou saia e entre novamente.');
                } else {
                    alert('Erro ao sincronizar "' + colecao + '" com o Firebase. Verifique a ligação.');
                }
            };
        }

        function escutar(colecao, inicioISO, fimISO, aoReceber) {
            let q = db.collection(colecao).where('data', '>=', inicioISO);
            if (fimISO) q = q.where('data', '<', fimISO);
            return q.onSnapshot(function (snap) {
                errosMostrados.delete(colecao);
                aoReceber(snap.docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); }));
            }, tratarErro(colecao));
        }

        function iniciarEscutas() {
            pararEscutas();
            escutarMes();
            escutarHoje();
            escutarDia();
            escutarProdutos();
            escutarFiados();
            escutarPedidos();
            escutarContas();
            escutarClientes();
            escutarCatalogo();
            // Passo 48: orçamentos, fornecedores, compras e fechamentos só
            // começam sob demanda (ativarEscutasDaAba), não na abertura.
            escutarMetas();
            escutarLixeira();
            escutarAuditoria();
            escutarMovimentacoesEstoque();
            escutarConfiguracaoBackup();
            ativarEscutasDaAba(abaAtual);
        }

        // Passo 48: escutas sob demanda. Cada uma começa uma única vez por
        // login; trocar de aba e voltar não duplica o listener.
        function garantirEscutaSobDemanda(chave, iniciar) {
            if (!auth.currentUser || escutasSobDemandaIniciadas[chave]) return false;
            escutasSobDemandaIniciadas[chave] = true;
            try { iniciar(); } catch (err) {
                escutasSobDemandaIniciadas[chave] = false;
                throw err;
            }
            return true;
        }
        function garantirOrcamentos() { return garantirEscutaSobDemanda('orcamentos', escutarOrcamentos); }
        function garantirFornecedores() { return garantirEscutaSobDemanda('fornecedores', escutarFornecedores); }
        function garantirCompras() { return garantirEscutaSobDemanda('compras', escutarCompras); }
        function garantirFechamentos() { return garantirEscutaSobDemanda('fechamentos', escutarFechamentos); }
        function ativarEscutasDaAba(aba) {
            if (!auth.currentUser) return;
            if (aba === 'orcamentos' || aba === 'clientes') garantirOrcamentos();
            if (aba === 'fornecedores' || aba === 'relatorios') { garantirFornecedores(); garantirCompras(); }
            if (aba === 'caixa') garantirFechamentos();
        }

        function pararEscutas() {
            Object.keys(unsubs).forEach(cancelar);
            vendasMes = []; saidasMes = [];
            vendasHoje = []; saidasHoje = [];
            vendasDia = []; saidasDia = [];
            produtos = [];
            fiados = [];
            vendasFiadoTodas = [];
            pedidos = [];
            contas = [];
            fechamentos = [];
            clientes = [];
            fornecedores = [];
            compras = [];
            catalogo = [];
            orcamentos = [];
            itensOrcamento = [];
            relatorioVendas = [];
            relatorioSaidas = [];
            relatorioCarregadoChave = '';
            relatorioCarregandoChave = '';
            relatorioErro = '';
            metaAtual = null;
            vendasMetaMes = [];
            lixeira = [];
            auditoria = [];
            movimentacoesEstoque = [];
            erroMovimentacoesEstoque = '';
            ultimoBackupInfo = null;
            ultimoBackupCarregado = false;
            erroUltimoBackup = '';
            erroMetasPasso42 = '';
            erroLixeiraPasso42 = '';
            erroAuditoriaPasso42 = '';
            Object.keys(escutasSobDemandaIniciadas).forEach(function (chave) { escutasSobDemandaIniciadas[chave] = false; });
            Object.keys(dadosSobDemandaCarregados).forEach(function (chave) { dadosSobDemandaCarregados[chave] = false; });
            resetarPaginacaoListas();
        }

        function escutarPedidos() {
            cancelar('pedidos');
            unsubs.pedidos = db.collection('pedidos').onSnapshot(function (snap) {
                errosMostrados.delete('pedidos');
                pedidos = snap.docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); });
                renderPedidos();
                renderAgenda();
                renderClientes();
                renderRelatorios();
            }, tratarErro('pedidos'));
        }

        function escutarCatalogo() {
            cancelar('catalogo');
            unsubs.catalogo = db.collection('catalogo').onSnapshot(function (snap) {
                errosMostrados.delete('catalogo');
                catalogo = snap.docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); })
                    .sort(function (a, b) { return String(a.nome).localeCompare(String(b.nome), 'pt-BR'); });
                renderCatalogo();
                renderProdutos();
                renderItensOrcamento();
                atualizarOpcoesEstoqueCompra();
                renderBalcao();
                renderRelatorios();
            }, tratarErro('catalogo'));
        }
        function escutarOrcamentos() {
            cancelar('orcamentos');
            unsubs.orcamentos = db.collection('orcamentos').onSnapshot(function (snap) {
                errosMostrados.delete('orcamentos');
                orcamentos = snap.docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); });
                dadosSobDemandaCarregados.orcamentos = true;
                renderOrcamentos();
                renderClientes();
            }, tratarErro('orcamentos'));
        }


        // ---------- CONTAS A PAGAR / RECEBER ----------
        function escutarContas() {
            cancelar('contas');
            unsubs.contas = db.collection('contas').onSnapshot(function (snap) {
                errosMostrados.delete('contas');
                contas = snap.docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); });
                renderContas();
                renderRelatorios();
            }, tratarErro('contas'));
        }
        function contaPorId(id) { return contas.find(function (c) { return c.id === id; }); }
        function diasParaVencimento(conta) {
            var hoje = new Date(); hoje.setHours(0,0,0,0);
            var p = String(conta.vencimento || '').split('-').map(Number);
            if (!p[0] || !p[1] || !p[2]) return 9999;
            return Math.round((new Date(p[0], p[1]-1, p[2]) - hoje) / 86400000);
        }
        function textoVencimentoConta(conta) {
            if (conta.status === 'pago') return conta.tipo === 'receber' ? 'Recebido' : 'Pago';
            var dias = diasParaVencimento(conta);
            var data = String(conta.vencimento || '').split('-').reverse().join('/');
            if (dias < 0) return '⚠️ Vencida há ' + Math.abs(dias) + ' dia(s) · ' + data;
            if (dias === 0) return '⚠️ Vence hoje · ' + data;
            if (dias === 1) return 'Vence amanhã · ' + data;
            return 'Vence em ' + dias + ' dia(s) · ' + data;
        }
        function limparFormularioConta() {
            editandoContaId = null;
            document.getElementById('contaTipo').value = 'pagar';
            document.getElementById('contaDescricao').value = '';
            document.getElementById('contaPessoa').value = '';
            document.getElementById('contaValor').value = '';
            document.getElementById('contaVencimento').value = chaveData(new Date());
            document.getElementById('contaCategoria').value = 'outros';
            document.getElementById('contaForma').value = 'pix';
            document.getElementById('contaObs').value = '';
            document.getElementById('btnSalvarConta').innerHTML = '<i class="fa-solid fa-calendar-plus"></i> Salvar conta';
            document.getElementById('btnCancelarConta').classList.add('hidden-app');
        }
        function salvarConta(event) {
            event.preventDefault();
            var valor = parseValor(document.getElementById('contaValor').value);
            var descricao = document.getElementById('contaDescricao').value.trim();
            var vencimento = document.getElementById('contaVencimento').value;
            if (!descricao || !isFinite(valor) || valor <= 0 || !vencimento) { alert('Informe descrição, valor válido e vencimento.'); return; }
            var existente = editandoContaId ? contaPorId(editandoContaId) : null;
            var dados = {
                tipo: document.getElementById('contaTipo').value === 'receber' ? 'receber' : 'pagar',
                descricao: descricao,
                pessoa: document.getElementById('contaPessoa').value.trim(),
                valor: Math.round(valor * 100) / 100,
                vencimento: vencimento,
                categoria: document.getElementById('contaCategoria').value || 'outros',
                formaPagamento: document.getElementById('contaForma').value || 'pix',
                obs: document.getElementById('contaObs').value.trim(),
                status: existente && existente.status === 'pago' ? 'pago' : 'pendente',
                pagoEm: existente && existente.pagoEm ? existente.pagoEm : '',
                lancamentoId: existente && existente.lancamentoId ? existente.lancamentoId : '',
                criado: existente && existente.criado ? existente.criado : new Date().toISOString(),
                autor: (auth.currentUser && auth.currentUser.email) || ''
            };
            var operacao = editandoContaId
                ? db.collection('contas').doc(editandoContaId).update(dados)
                : db.collection('contas').add(dados);
            operacao.then(function () {
                if (dados.status === 'pago' && dados.lancamentoId) return atualizarLancamentoConta(dados);
            }).then(function () {
                mostrarToast(existente ? 'Conta atualizada.' : 'Conta salva.');
                limparFormularioConta();
            }).catch(function (err) { alert('Erro ao salvar a conta: ' + err.message); });
        }
        function dadosLancamentoConta(conta) {
            if (conta.tipo === 'receber') {
                return { valor: conta.valor, obs: conta.descricao.slice(0,200), pagamento: conta.formaPagamento || 'pix', cliente: conta.pessoa || '', parcelasTotal: 1, pagamentosFiado: [], quitado: false, data: conta.pagoEm || new Date().toISOString(), autor: (auth.currentUser && auth.currentUser.email) || '' };
            }
            return { valor: conta.valor, obs: conta.descricao.slice(0,200), categoria: conta.categoria || 'outros', forma: conta.formaPagamento === 'dinheiro' ? 'dinheiro' : 'outro', data: conta.pagoEm || new Date().toISOString(), autor: (auth.currentUser && auth.currentUser.email) || '' };
        }
        function atualizarLancamentoConta(conta) {
            var colecao = conta.tipo === 'receber' ? 'vendas' : 'saidas';
            return db.collection(colecao).doc(conta.lancamentoId).update(dadosLancamentoConta(conta));
        }
        function alternarPagamentoConta(id) {
            var conta = contaPorId(id);
            if (!conta) return;
            if (conta.status === 'pago') {
                if (!confirm('Desfazer a baixa de "' + conta.descricao + '"? O lançamento em ' + (conta.tipo === 'receber' ? 'Vendas' : 'Saídas') + ' será removido.')) return;
                var colecao = conta.tipo === 'receber' ? 'vendas' : 'saidas';
                var remover = conta.lancamentoId ? db.collection(colecao).doc(conta.lancamentoId).delete() : Promise.resolve();
                remover.then(function () {
                    return db.collection('contas').doc(id).update({ status: 'pendente', pagoEm: '', lancamentoId: '' });
                }).catch(function (err) { alert('Erro ao desfazer a baixa: ' + err.message); });
                return;
            }
            var dados = Object.assign({}, conta, { status: 'pago', pagoEm: new Date().toISOString() });
            var destino = conta.tipo === 'receber' ? 'vendas' : 'saidas';
            db.collection(destino).add(dadosLancamentoConta(dados)).then(function (ref) {
                return db.collection('contas').doc(id).update({ status: 'pago', pagoEm: dados.pagoEm, lancamentoId: ref.id });
            }).then(function () {
                mostrarToast(conta.tipo === 'receber' ? 'Conta recebida e lançada em Vendas.' : 'Conta paga e lançada em Saídas.');
            }).catch(function (err) { alert('Erro ao dar baixa na conta: ' + err.message); });
        }
        function editarConta(id) {
            var conta = contaPorId(id);
            if (!conta) return;
            editandoContaId = id;
            document.getElementById('contaTipo').value = conta.tipo || 'pagar';
            document.getElementById('contaDescricao').value = conta.descricao || '';
            document.getElementById('contaPessoa').value = conta.pessoa || '';
            document.getElementById('contaValor').value = Number(conta.valor || 0).toFixed(2).replace('.', ',');
            document.getElementById('contaVencimento').value = conta.vencimento || chaveData(new Date());
            document.getElementById('contaCategoria').value = conta.categoria || 'outros';
            document.getElementById('contaForma').value = conta.formaPagamento || 'pix';
            document.getElementById('contaObs').value = conta.obs || '';
            document.getElementById('btnSalvarConta').innerHTML = '<i class="fa-solid fa-check"></i> Salvar alterações';
            document.getElementById('btnCancelarConta').classList.remove('hidden-app');
            trocarAba('contas');
            document.getElementById('formConta').scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
        function excluirConta(id) {
            var conta = contaPorId(id);
            if (!conta) return;
            if (!confirm('Excluir a conta "' + conta.descricao + '"?' + (conta.status === 'pago' ? ' O lançamento vinculado também será removido.' : ''))) return;
            var colecao = conta.tipo === 'receber' ? 'vendas' : 'saidas';
            var vinculadoPromise = conta.status === 'pago' && conta.lancamentoId
                ? obterDocumentoVinculado(colecao, conta.lancamentoId)
                : Promise.resolve(null);
            vinculadoPromise.then(function (vinculado) {
                return excluirRegistroComLixeira('contas', conta, function (batch) {
                    if (conta.status === 'pago' && conta.lancamentoId) {
                        if (vinculado) adicionarExclusaoLixeiraBatch(batch, colecao, vinculado);
                        batch.delete(db.collection(colecao).doc(conta.lancamentoId));
                    }
                });
            }).catch(function (err) { alert('Erro ao excluir a conta: ' + err.message); });
        }
        function renderContas() {
            var listaEl = document.getElementById('listaContas');
            if (!listaEl) return;
            var pendentes = contas.filter(function (c) { return c.status !== 'pago'; });
            var vencidas = pendentes.filter(function (c) { return diasParaVencimento(c) < 0; });
            var hoje = pendentes.filter(function (c) { return diasParaVencimento(c) === 0; });
            var sete = pendentes.filter(function (c) { var d = diasParaVencimento(c); return d >= 0 && d <= 7; });
            var totalPagar = somaCent(pendentes.filter(function (c) { return c.tipo !== 'receber'; }));
            var totalReceber = somaCent(pendentes.filter(function (c) { return c.tipo === 'receber'; }));
            document.getElementById('resumoContas').textContent = 'A pagar ' + formatarReais(totalPagar) + ' · A receber ' + formatarReais(totalReceber);
            var alerta = document.getElementById('alertaContas');
            if (alerta) {
                var mostrar = vencidas.length || hoje.length;
                alerta.classList.toggle('hidden-app', !mostrar);
                alerta.innerHTML = mostrar ? '<div class="flex flex-wrap items-center justify-between gap-2"><div><div class="text-sm font-black">⚠️ Contas precisando de atenção</div><div class="text-xs text-subtle mt-1">' + vencidas.length + ' vencida(s) · ' + hoje.length + ' vencendo hoje · ' + sete.length + ' nos próximos 7 dias</div></div><button type="button" onclick="trocarAba(\'contas\')" class="accent-bg text-white text-xs font-bold px-3 py-2 rounded-xl">Ver contas</button></div>' : '';
            }
            var filtro = document.getElementById('filtroContas').value;
            var busca = normalizarBusca(document.getElementById('buscaContas').value);
            var lista = contas.filter(function (c) {
                var dias = diasParaVencimento(c);
                if (filtro === 'pendentes' && c.status === 'pago') return false;
                if (filtro === 'pagas' && c.status !== 'pago') return false;
                if (filtro === 'vencidas' && (c.status === 'pago' || dias >= 0)) return false;
                if (filtro === 'hoje' && (c.status === 'pago' || dias !== 0)) return false;
                if (filtro === '7dias' && (c.status === 'pago' || dias < 0 || dias > 7)) return false;
                return !busca || normalizarBusca(c.descricao).indexOf(busca) !== -1 || normalizarBusca(c.pessoa).indexOf(busca) !== -1;
            }).sort(function (a,b) {
                if ((a.status === 'pago') !== (b.status === 'pago')) return a.status === 'pago' ? 1 : -1;
                return String(a.vencimento).localeCompare(String(b.vencimento));
            });
            var paginaContas = paginarLista('contas', lista, filtro + '|' + busca);
            listaEl.innerHTML = lista.length === 0
                ? '<div class="py-8 text-center text-subtle text-xs italic">Nenhuma conta neste filtro.</div>'
                : paginaContas.itens.map(function (c) {
                    var receber = c.tipo === 'receber';
                    return '<article class="input-bg border rounded-2xl p-3 mb-2"><div class="flex flex-wrap justify-between gap-2">' +
                        '<div class="min-w-0"><div class="font-black text-sm break-words">' + (receber ? '↘ A receber · ' : '↗ A pagar · ') + escapeHtml(c.descricao) + '</div>' +
                        '<div class="text-[11px] text-subtle font-bold mt-0.5">' + escapeHtml(textoVencimentoConta(c)) + (c.pessoa ? ' · ' + escapeHtml(c.pessoa) : '') + ' · ' + escapeHtml(nomePagamento(c.formaPagamento)) + '</div>' +
                        (c.obs ? '<div class="text-xs text-subtle mt-1 break-words">' + escapeHtml(c.obs) + '</div>' : '') + '</div>' +
                        '<div class="font-mono font-black" style="color:' + (receber ? '' : '#dc2626') + '">' + formatarReais(toCentavos(c.valor)) + '</div></div>' +
                        '<div class="flex flex-wrap gap-2 mt-3">' +
                        '<button type="button" data-id="' + escapeHtml(c.id) + '" class="btn-conta-baixa accent-bg text-white text-xs font-bold px-3 py-2 rounded-xl">' + (c.status === 'pago' ? 'Desfazer baixa' : (receber ? 'Marcar recebido' : 'Marcar pago')) + '</button>' +
                        '<button type="button" data-id="' + escapeHtml(c.id) + '" class="btn-conta-editar input-bg border text-xs font-bold px-3 py-2 rounded-xl"><i class="fa-solid fa-pen"></i> Editar</button>' +
                        '<button type="button" data-id="' + escapeHtml(c.id) + '" class="btn-conta-excluir input-bg border text-xs font-bold px-3 py-2 rounded-xl" style="color:#dc2626"><i class="fa-solid fa-trash-can"></i></button>' +
                        '</div></article>';
                }).join('') + paginaContas.rodape;
        }

        // ---------- CLIENTES ----------
        function escutarClientes() {
            cancelar('clientes');
            unsubs.clientes = db.collection('clientes').onSnapshot(function (snap) {
                errosMostrados.delete('clientes');
                clientes = snap.docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); })
                    .sort(function (a, b) { return String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR'); });
                renderClientes();
                atualizarAutocompleteClientes();
                rerenderizarDependentesClientes();
            }, tratarErro('clientes'));
        }
        function somenteDigitos(texto) { return String(texto || '').replace(/\D/g, ''); }
        function telefoneWhatsApp(telefone) {
            var digitos = somenteDigitos(telefone);
            if (digitos.length === 10 || digitos.length === 11) digitos = '55' + digitos;
            return digitos;
        }
        function formatarTelefone(telefone) {
            var d = somenteDigitos(telefone);
            if (d.length === 13 && d.indexOf('55') === 0) d = d.slice(2);
            if (d.length === 11) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 7) + '-' + d.slice(7);
            if (d.length === 10) return '(' + d.slice(0, 2) + ') ' + d.slice(2, 6) + '-' + d.slice(6);
            return String(telefone || '');
        }
        function atualizarAutocompleteClientes() {
            var lista = document.getElementById('listaClientesAutocomplete');
            if (!lista) return;
            lista.innerHTML = clientes.map(function (c) {
                var detalhe = c.telefone ? formatarTelefone(c.telefone) : '';
                return '<option value="' + escapeHtml(c.nome || '') + '"' + (detalhe ? ' label="' + escapeHtml(detalhe) + '"' : '') + '></option>';
            }).join('');
        }
        function normalizarNomeCliente(nome) {
            return normalizarBusca(nome || '').replace(/\s+/g, ' ').trim();
        }
        function clientePorNome(nome) {
            var alvo = normalizarNomeCliente(nome);
            if (!alvo) return null;
            var encontrados = clientes.filter(function (c) {
                return normalizarNomeCliente(c.nome) === alvo;
            });
            // Só usa o telefone quando o nome completo identifica um único
            // cliente; nunca tenta adivinhar por nome parcial/ambíguo.
            return encontrados.length === 1 ? encontrados[0] : null;
        }
        function rerenderizarDependentesClientes() {
            // Pedidos/vendas/orçamentos/fiados podem ter sido desenhados antes
            // de a coleção de clientes chegar. Sem redesenhar, o botão de
            // recibo/WhatsApp ficava com o link genérico de compartilhamento.
            if (document.getElementById('listaPedidos') && typeof renderPedidos === 'function') renderPedidos();
            if (document.getElementById('listaAgenda') && typeof renderAgenda === 'function') renderAgenda();
            if (document.getElementById('listaVendas') && typeof renderEntradas === 'function') renderEntradas();
            if (document.getElementById('listaOrcamentos') && typeof renderOrcamentos === 'function') renderOrcamentos();
            if (document.getElementById('listaFiados') && typeof renderFiados === 'function') renderFiados();
        }

        function linkWhatsAppCliente(nome, texto, rotulo) {
            var cliente = clientePorNome(nome);
            var numero = cliente ? telefoneWhatsApp(cliente.telefone) : '';
            if (!numero) return '';
            var href = 'https://wa.me/' + numero + (texto ? '?text=' + encodeURIComponent(texto) : '');
            return '<a href="' + href + '" target="_blank" rel="noopener" class="no-print bg-emerald-600 text-white text-xs font-bold px-3 py-2 rounded-xl inline-flex items-center gap-1"><i class="fa-brands fa-whatsapp"></i> ' + escapeHtml(rotulo || 'WhatsApp') + '</a>';
        }
        function textoItensOrcamento(orcamento) {
            return (orcamento.itens || []).map(function (i) { return i.quantidade + 'x ' + i.nome; }).join(', ');
        }
        function historicoCliente(nome) {
            var alvo = normalizarBusca(nome || '');
            var pedidosCliente = pedidos.filter(function (p) { return normalizarBusca(p.cliente || '') === alvo; });
            var orcamentosCliente = orcamentos.filter(function (o) { return normalizarBusca(o.cliente || '') === alvo; });
            var fiadosCliente = vendasFiadoTodas.filter(function (v) { return normalizarBusca(v.cliente || '') === alvo; });
            var saldoFiado = fiadosCliente.reduce(function (acc, v) { return acc + saldoFiadoCent(v); }, 0);
            return { pedidos: pedidosCliente.length, orcamentos: orcamentosCliente.length, fiados: fiadosCliente.length, saldoFiado: saldoFiado };
        }
        function renderClientes() {
            var alvo = document.getElementById('listaClientes');
            if (!alvo) return;
            var termo = normalizarBusca(buscaClientesTxt || '');
            var lista = clientes.filter(function (c) {
                if (!termo) return true;
                return normalizarBusca((c.nome || '') + ' ' + (c.telefone || '') + ' ' + (c.obs || '')).indexOf(termo) >= 0;
            });
            var qtd = document.getElementById('qtdClientes');
            if (qtd) qtd.textContent = clientes.length + ' cliente(s)';
            if (!lista.length) {
                alvo.innerHTML = '<p class="text-sm text-subtle py-4 text-center">' + (clientes.length ? 'Nenhum cliente encontrado.' : 'Nenhum cliente cadastrado ainda.') + '</p>';
                return;
            }
            var paginaClientes = paginarLista('clientes', lista, termo);
            alvo.innerHTML = paginaClientes.itens.map(function (c) {
                var historico = historicoCliente(c.nome);
                var whatsapp = telefoneWhatsApp(c.telefone);
                var resumo = historico.pedidos + ' pedido(s) · ' +
                    (dadosSobDemandaCarregados.orcamentos ? historico.orcamentos + ' orçamento(s)' : 'orçamentos carregando...') +
                    ' · ' + historico.fiados + ' fiado(s)';
                if (historico.saldoFiado > 0) resumo += ' · saldo fiado ' + formatarReais(historico.saldoFiado);
                return '<div class="flex flex-wrap items-center gap-3 py-3 border-b border-subtle last:border-b-0">' +
                    '<div class="flex-1 min-w-[180px]">' +
                        '<div class="text-sm font-black">' + escapeHtml(c.nome || '') + '</div>' +
                        '<div class="text-xs text-subtle mt-0.5">' + escapeHtml(c.telefone ? formatarTelefone(c.telefone) : 'Sem telefone') + (c.obs ? ' · ' + escapeHtml(c.obs) : '') + '</div>' +
                        '<div class="text-[11px] text-subtle mt-1">' + escapeHtml(resumo) + '</div>' +
                    '</div>' +
                    '<div class="flex flex-wrap gap-2">' +
                        (whatsapp ? '<a href="https://wa.me/' + whatsapp + '" target="_blank" rel="noopener" class="bg-emerald-600 text-white text-xs font-bold px-3 py-2 rounded-xl"><i class="fa-brands fa-whatsapp"></i> WhatsApp</a>' : '') +
                        '<button type="button" onclick="editarCliente(\'' + c.id + '\')" class="input-bg border text-xs font-bold px-3 py-2 rounded-xl">Editar</button>' +
                        '<button type="button" onclick="excluirCliente(\'' + c.id + '\')" class="input-bg border text-xs font-bold px-3 py-2 rounded-xl text-red-500">Excluir</button>' +
                    '</div>' +
                '</div>';
            }).join('') + paginaClientes.rodape;
        }
        function limparFormularioCliente() {
            editandoClienteId = null;
            ['clienteNome', 'clienteTelefone', 'clienteObs'].forEach(function (id) {
                var el = document.getElementById(id); if (el) el.value = '';
            });
            var btn = document.getElementById('btnSalvarCliente');
            if (btn) btn.innerHTML = '<i class="fa-solid fa-user-plus"></i> Salvar cliente';
            var cancelarBtn = document.getElementById('btnCancelarCliente');
            if (cancelarBtn) cancelarBtn.classList.add('hidden-app');
        }
        function salvarCliente(event) {
            event.preventDefault();
            var nome = document.getElementById('clienteNome').value.trim();
            var telefone = somenteDigitos(document.getElementById('clienteTelefone').value);
            var obs = document.getElementById('clienteObs').value.trim();
            if (!nome) { alert('Informe o nome do cliente.'); return; }
            if (telefone && telefone.length !== 10 && telefone.length !== 11 && telefone.length !== 12 && telefone.length !== 13) {
                alert('Confira o telefone: informe DDD + número.'); return;
            }
            var duplicado = clientes.find(function (c) {
                return c.id !== editandoClienteId && normalizarBusca(c.nome || '') === normalizarBusca(nome);
            });
            if (duplicado) { alert('Já existe um cliente com esse nome. Edite o cadastro existente.'); return; }
            var dados = {
                nome: nome,
                telefone: telefone,
                obs: obs,
                criado: editandoClienteId ? ((clientes.find(function (c) { return c.id === editandoClienteId; }) || {}).criado || new Date().toISOString()) : new Date().toISOString(),
                autor: auth.currentUser ? (auth.currentUser.email || '') : ''
            };
            var editando = !!editandoClienteId;
            var operacao = editandoClienteId
                ? db.collection('clientes').doc(editandoClienteId).update(dados)
                : db.collection('clientes').add(dados);
            operacao.then(function () {
                limparFormularioCliente();
                mostrarToast(editando ? 'Cliente atualizado.' : 'Cliente salvo.');
            }).catch(function (err) { alert('Erro ao salvar cliente: ' + err.message); });
        }
        function editarCliente(id) {
            var c = clientes.find(function (item) { return item.id === id; });
            if (!c) return;
            editandoClienteId = id;
            document.getElementById('clienteNome').value = c.nome || '';
            document.getElementById('clienteTelefone').value = c.telefone ? formatarTelefone(c.telefone) : '';
            document.getElementById('clienteObs').value = c.obs || '';
            document.getElementById('btnSalvarCliente').innerHTML = '<i class="fa-solid fa-floppy-disk"></i> Salvar alterações';
            document.getElementById('btnCancelarCliente').classList.remove('hidden-app');
            document.getElementById('clienteNome').focus();
            window.scrollTo(0, 0);
        }
        function excluirCliente(id) {
            var c = clientes.find(function (item) { return item.id === id; });
            if (!c) return;
            if (!confirm('Excluir o cadastro de ' + c.nome + '? Pedidos, orçamentos e fiados antigos não serão apagados.')) return;
            excluirRegistroComLixeira('clientes', c).then(function () {
                if (editandoClienteId === id) limparFormularioCliente();
                mostrarToast('Cliente excluído e enviado para a lixeira.');
            }).catch(function (err) { alert('Erro ao excluir cliente: ' + err.message); });
        }

