        // CONFIGURAÇÃO DO FIREBASE
        const firebaseConfig = {
            apiKey: "AIzaSyDzFALnnyZEbWrVOHcJ_z7i27aEbH-00qQ",
            authDomain: "grafica-elias-tati.firebaseapp.com",
            projectId: "grafica-elias-tati",
            storageBucket: "grafica-elias-tati.firebasestorage.app",
            messagingSenderId: "697763021939",
            appId: "1:697763021939:web:b2566fded236bd62611606"
        };

        firebase.initializeApp(firebaseConfig);
        const db = firebase.firestore();
        const auth = firebase.auth();

        // Modo offline: guarda os dados no aparelho e sincroniza quando a internet voltar
        db.enablePersistence({ synchronizeTabs: true }).catch(function (err) {
            console.warn('Modo offline indisponível:', err.code);
        });

        // ---------- APP (PWA) ----------
        if ('serviceWorker' in navigator) {
            window.addEventListener('load', function () {
                navigator.serviceWorker.register('sw.js').catch(function (e) { console.warn('SW:', e); });
            });
        }

        let eventoInstalar = null;
        window.addEventListener('beforeinstallprompt', function (e) {
            e.preventDefault();
            eventoInstalar = e;
            document.getElementById('blocoInstalar').classList.remove('hidden-app');
        });
        window.addEventListener('appinstalled', function () {
            eventoInstalar = null;
            document.getElementById('blocoInstalar').classList.add('hidden-app');
        });
        async function instalarApp() {
            if (!eventoInstalar) return;
            eventoInstalar.prompt();
            await eventoInstalar.userChoice;
            eventoInstalar = null;
            document.getElementById('blocoInstalar').classList.add('hidden-app');
        }

        function atualizarAvisoOffline() {
            document.getElementById('avisoOffline').classList.toggle('hidden-app', navigator.onLine);
            document.getElementById('pontoOffline').classList.toggle('hidden-app', navigator.onLine);
        }
        window.addEventListener('online', atualizarAvisoOffline);
        window.addEventListener('offline', atualizarAvisoOffline);

        // ---------- CONSTANTES ----------
        const FORMAS_PAGAMENTO = [
            { id: 'pix',      nome: 'Pix',      icone: 'fa-qrcode' },
            { id: 'dinheiro', nome: 'Dinheiro', icone: 'fa-money-bill-wave' },
            { id: 'cartao',   nome: 'Cartão',   icone: 'fa-credit-card' },
            { id: 'fiado',    nome: 'Fiado',    icone: 'fa-handshake' }
        ];

        const CATEGORIAS_SAIDA = [
            { id: 'material',   nome: 'Material (papel, tinta)' },
            { id: 'contas',     nome: 'Contas (luz, água, internet)' },
            { id: 'pessoal',    nome: 'Retirada / Pagamento' },
            { id: 'manutencao', nome: 'Manutenção' },
            { id: 'outros',     nome: 'Outros' }
        ];

        const PAGINAS = {
            inicio:  'Início',
            vendas:  'Vendas',
            balcao:  'Modo balcão',
            saidas:  'Saídas',
            fiados:  'Fiados',
            pedidos: 'Pedidos',
            agenda: 'Agenda de entregas',
            contas: 'Contas',
            clientes: 'Clientes',
            fornecedores: 'Fornecedores e compras',
            orcamentos: 'Orçamentos',
            catalogo: 'Catálogo',
            calculadoras: 'Precificação',
            calculadora: 'Calculadora',
            relatorios: 'Relatórios de gestão',
            caixa:   'Caixa do dia',
            ajustes: 'Ajustes'
        };

        // Passo 51: organização visual do menu lateral. Os IDs das abas e das
        // páginas continuam os mesmos; só muda o agrupamento na barra lateral.
        const GRUPOS_MENU = [
            { id: 'vendas', nome: 'Vendas', abas: ['inicio', 'vendas', 'balcao', 'pedidos', 'agenda', 'clientes', 'orcamentos', 'catalogo', 'calculadoras', 'calculadora'] },
            { id: 'administracao', nome: 'Administração', abas: ['saidas', 'fiados', 'contas', 'fornecedores', 'relatorios', 'caixa', 'ajustes'] }
        ];
        const ROTULOS_MENU = {
            inicio: 'Início', vendas: 'Vendas', balcao: 'Balcão', pedidos: 'Pedidos',
            agenda: 'Agenda', clientes: 'Clientes', orcamentos: 'Orçamentos',
            catalogo: 'Catálogo', calculadoras: 'Precificação', calculadora: 'Calculadora',
            saidas: 'Saídas', fiados: 'Fiados', contas: 'Contas',
            fornecedores: 'Fornecedores', relatorios: 'Relatórios',
            caixa: 'Caixa do dia', ajustes: 'Ajustes'
        };
        let gruposMenuAbertos = { vendas: true, administracao: false };
        let gruposMenuInicializados = false;
        let buscaMenuTxt = '';

        // ---------- ESTADO ----------
        let vendasMes = [], saidasMes = [];
        let vendasHoje = [], saidasHoje = [];
        let vendasDia = [], saidasDia = [];
        let produtos = [];
        let fiados = [];
        let vendasFiadoTodas = [];
        let pedidos = [];
        let clientes = [];
        let fornecedores = [];
        let compras = [];
        let contas = [];
        let fechamentos = [];
        var editandoContaId = null;
        var editandoClienteId = null;
        var buscaClientesTxt = '';
        var editandoFornecedorId = null;
        var editandoCompraId = null;
        var buscaFornecedoresTxt = '';
        var buscaComprasTxt = '';
        let catalogo = [];
        let orcamentos = [];
        let itensOrcamento = [];
        var editandoPedidoId = null;
        var editandoCatalogoId = null;
        let pagamentoSelecionado = 'pix';
        // Passo 41: estado do balcão e dos relatórios (só na tela, sem coleção nova)
        let itensBalcao = [];
        let pagamentoBalcao = 'pix';
        let relatorioVendas = [];
        let relatorioSaidas = [];
        let relatorioCarregadoChave = '';
        let relatorioCarregandoChave = '';
        let relatorioErro = '';
        let relatorioPedidoSeq = 0;
        // Passo 42: metas, lixeira e auditoria compartilhadas
        let metaAtual = null;
        let vendasMetaMes = [];
        let lixeira = [];
        let auditoria = [];
        // Passo 45: histórico de movimentações de estoque
        let movimentacoesEstoque = [];
        let erroMovimentacoesEstoque = '';
        // Passo 46: lembrete compartilhado do último backup gerado pelo app
        let ultimoBackupInfo = null;
        let ultimoBackupCarregado = false;
        let erroUltimoBackup = '';
        let erroMetasPasso42 = '';
        let erroLixeiraPasso42 = '';
        let erroAuditoriaPasso42 = '';
        let qtd = 1;
        let abaAtual = 'inicio';
        let hojeChave = '';
        let diaCaixa = '';
        let caixaCalc = null;
        const unsubs = {};
        const errosMostrados = new Set();
        let toastRef = null;
        let toastTimer = null;
        // Passo 48: paginação visual e escutas sob demanda (só estado de tela)
        const ITENS_POR_PAGINA_LISTA = 50;
        const limitesListas = {};
        const assinaturasListas = {};
        const escutasSobDemandaIniciadas = { orcamentos: false, fornecedores: false, compras: false, fechamentos: false };
        const dadosSobDemandaCarregados = { orcamentos: false, fornecedores: false, compras: false, fechamentos: false };

        // ---------- UTILITÁRIOS ----------
        function escapeHtml(texto) {
            return String(texto == null ? '' : texto)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
        }

        function pad(n) { return String(n).padStart(2, '0'); }

        function toCentavos(valor) {
            return Math.round((Number(valor) || 0) * 100);
        }

        function formatarReais(centavos) {
            return 'R$ ' + (centavos / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
        }

        // Aceita "12,50", "1.234,56" e também "3.50"
        function parseValor(texto) {
            let t = String(texto == null ? '' : texto).trim().replace(/\s|R\$/g, '');
            if (t.indexOf(',') !== -1) t = t.replace(/\./g, '').replace(',', '.');
            const n = parseFloat(t);
            return isFinite(n) ? n : NaN;
        }

        // Passo 54: cliente pagou a mais em dinheiro/Pix e não quer o troco.
        // O extra entra no valor da venda (divide 50/50 lucro/reposição).
        function extraSemTrocoCent(pagamento, totalCent, recebidoCent, semTroco) {
            if ((pagamento !== 'dinheiro' && pagamento !== 'pix') || !semTroco) return 0;
            if (recebidoCent === null || recebidoCent === undefined || !isFinite(recebidoCent)) return 0;
            return Math.max(0, Math.round(recebidoCent) - Math.round(totalCent));
        }
        function valorVendaComExtraCent(totalCent, extraCent) {
            return Math.round(totalCent) + Math.max(0, Math.round(extraCent) || 0);
        }

        // Passo 60: taxa do fiado de R$ 5,00, uma única vez por compra fiada
        // nova (manual, produto rápido, Balcão/Modo Vendedor e pedido). O
        // valor gravado já inclui a taxa e o campo taxaFiado identifica a
        // parte dela. Registros antigos não têm taxaFiado e nunca ganham a
        // taxa ao serem editados mantendo fiado.
        var TAXA_FIADO_CENT = 500;
        function taxaFiadoRegistroCent(registro) {
            return Math.max(0, toCentavos(registro && registro.taxaFiado));
        }
        function valorSemTaxaFiadoCent(registro) {
            return Math.max(0, toCentavos(registro && registro.valor) - taxaFiadoRegistroCent(registro));
        }
        // Taxa que vale ao salvar: compra nova fiada = R$ 5; edição mantendo
        // fiado preserva a taxa do registro (antigo sem taxa continua sem);
        // trocar de outro pagamento para fiado adiciona; sair do fiado remove.
        function taxaFiadoAoSalvarCent(original, novoPagamento) {
            if (novoPagamento !== 'fiado') return 0;
            if (!original) return TAXA_FIADO_CENT;
            if (original.pagamento === 'fiado') return taxaFiadoRegistroCent(original);
            return TAXA_FIADO_CENT;
        }
        function textoTaxaFiado(baseCent, taxaCent) {
            return 'Valor ' + formatarReais(baseCent) + ' + taxa do fiado ' +
                formatarReais(taxaCent) + ' = ' + formatarReais(baseCent + taxaCent);
        }
        function somaCent(lista) {
            return lista.reduce(function (acc, v) { return acc + toCentavos(v.valor); }, 0);
        }

        // Passo 48: desenha no máximo 50 itens por vez. A lista recebida já vem
        // filtrada/buscada sobre TODOS os registros carregados; totais e resumos
        // continuam sendo calculados fora daqui, sobre a lista completa.
        // Mudar busca/filtro/mês muda a assinatura e volta para os primeiros 50.
        function paginarLista(chave, lista, assinatura) {
            var assinaturaAtual = String(assinatura == null ? '' : assinatura);
            if (assinaturasListas[chave] !== assinaturaAtual) {
                assinaturasListas[chave] = assinaturaAtual;
                limitesListas[chave] = ITENS_POR_PAGINA_LISTA;
            }
            if (!limitesListas[chave]) limitesListas[chave] = ITENS_POR_PAGINA_LISTA;
            var total = lista.length;
            var mostrando = Math.min(limitesListas[chave], total);
            var rodape = '';
            if (total > ITENS_POR_PAGINA_LISTA) {
                rodape = '<div class="no-print flex flex-wrap items-center justify-center gap-3 py-3 text-xs font-bold text-subtle" style="grid-column:1/-1">' +
                    '<span>Mostrando ' + mostrando + ' de ' + total + '</span>' +
                    (mostrando < total
                        ? '<button type="button" onclick="mostrarMaisLista(\'' + chave + '\')" class="input-bg border text-xs font-bold px-3 py-2 rounded-xl">Mostrar mais</button>'
                        : '') +
                    '</div>';
            }
            return { itens: lista.slice(0, mostrando), total: total, mostrando: mostrando, rodape: rodape };
        }
        function mostrarMaisLista(chave) {
            limitesListas[chave] = (limitesListas[chave] || ITENS_POR_PAGINA_LISTA) + ITENS_POR_PAGINA_LISTA;
            if (chave === 'vendas') renderEntradas();
            else if (chave === 'saidas') renderSaidas();
            else if (chave === 'pedidos') renderPedidos();
            else if (chave === 'orcamentos') renderOrcamentos();
            else if (chave === 'contas') renderContas();
            else if (chave === 'clientes') renderClientes();
            else if (chave === 'fornecedores') renderFornecedores();
            else if (chave === 'compras') renderCompras();
            else if (chave === 'fechamentos') renderFechamentos();
            else if (chave === 'catalogo') renderCatalogo();
            else if (chave === 'fiados') renderFiados();
        }
        function resetarPaginacaoListas() {
            Object.keys(limitesListas).forEach(function (chave) { delete limitesListas[chave]; });
            Object.keys(assinaturasListas).forEach(function (chave) { delete assinaturasListas[chave]; });
        }

        // ---------- FIADO POR RECEBIMENTO / PARCELAS ----------
        // A venda fiada NÃO conta como entrada no mês da venda. Cada parcela
        // recebida conta no mês do pagamento. Fiados antigos já quitados sem
        // lista de pagamentos são tratados como recebidos na data da venda,
        // para não apagar o histórico que já estava na tabela.
        function parcelasTotalFiado(v) {
            var n = parseInt(v && v.parcelasTotal, 10);
            if (!isFinite(n) || n < 1) n = 1;
            return Math.min(60, n);
        }
        function pagamentosFiado(v) {
            if (!v) return [];
            if (Array.isArray(v.pagamentosFiado) && v.pagamentosFiado.length) {
                return v.pagamentosFiado.filter(function (p) { return p && toCentavos(p.valor) > 0 && p.data; });
            }
            if (v.quitado) return [{ valor: Number(v.valor) || 0, data: v.data, parcela: 1, legado: true }];
            return [];
        }
        function pagamentosFiadoReais(v) {
            return (v && Array.isArray(v.pagamentosFiado)) ? v.pagamentosFiado.filter(function (p) { return p && toCentavos(p.valor) > 0 && p.data; }) : [];
        }
        function valorRecebidoFiadoCent(v) {
            return pagamentosFiado(v).reduce(function (acc, p) { return acc + toCentavos(p.valor); }, 0);
        }
        function saldoFiadoCent(v) {
            return Math.max(0, toCentavos(v && v.valor) - valorRecebidoFiadoCent(v));
        }
        function parcelasPagasFiado(v) {
            if (v && v.quitado && pagamentosFiadoReais(v).length === 0) return parcelasTotalFiado(v);
            return pagamentosFiadoReais(v).length;
        }
        function proximaParcelaFiadoCent(v) {
            var saldo = saldoFiadoCent(v);
            if (saldo <= 0) return 0;
            var restantes = Math.max(1, parcelasTotalFiado(v) - parcelasPagasFiado(v));
            return Math.min(saldo, Math.ceil(saldo / restantes));
        }
        function chaveMesDeData(iso) {
            var d = new Date(iso);
            if (isNaN(d)) return '';
            return d.getFullYear() + '-' + pad(d.getMonth() + 1);
        }
        function chaveDiaDeData(iso) {
            var d = new Date(iso);
            if (isNaN(d)) return '';
            return chaveData(d);
        }
        function recebimentosFiadoMes(mes) {
            var lista = [];
            vendasFiadoTodas.forEach(function (v) {
                pagamentosFiado(v).forEach(function (p, i) {
                    if (chaveMesDeData(p.data) !== mes) return;
                    lista.push({
                        tipo: 'Recebimento fiado', data: p.data, obs: v.obs, cliente: v.cliente || '',
                        detalhe: 'Fiado · parcela ' + (p.parcela || (i + 1)) + '/' + parcelasTotalFiado(v),
                        forma: '', valorCent: toCentavos(p.valor), pagamento: 'fiado'
                    });
                });
            });
            return lista;
        }
        function entradasRecebidasMes(mes) {
            var lista = vendasMes.filter(function (v) { return v.pagamento !== 'fiado'; }).map(function (v) {
                return { tipo: 'Venda', data: v.data, obs: v.obs, cliente: v.cliente || '', detalhe: nomePagamento(v.pagamento), forma: '', valorCent: toCentavos(v.valor), pagamento: v.pagamento || 'outro' };
            });
            return lista.concat(recebimentosFiadoMes(mes));
        }
        function totalRecebidoMesCent(mes) {
            return entradasRecebidasMes(mes).reduce(function (acc, e) { return acc + e.valorCent; }, 0);
        }
        function recebimentosFiadoDia(dia) {
            var lista = [];
            vendasFiadoTodas.forEach(function (v) {
                pagamentosFiado(v).forEach(function (p, i) {
                    if (chaveDiaDeData(p.data) !== dia) return;
                    lista.push({ venda: v, pagamento: p, indice: i, valorCent: toCentavos(p.valor) });
                });
            });
            return lista;
        }
        function totalRecebidoFiadoDiaCent(dia) {
            return recebimentosFiadoDia(dia).reduce(function (acc, r) { return acc + r.valorCent; }, 0);
        }
        function lerParcelasInput(id) {
            var el = document.getElementById(id);
            var n = parseInt(el && el.value, 10);
            return isFinite(n) ? n : NaN;
        }
        function atualizarAjudaParcelasFiado() {
            var ajuda = document.getElementById('ajudaParcelasFiado');
            if (!ajuda) return;
            var valor = parseValor(document.getElementById('valorInput').value);
            var parcelas = lerParcelasInput('parcelasFiadoInput');
            // O campo Valor é o valor SEM a taxa; a taxa depende de ser
            // compra nova, edição de fiado antigo/com taxa ou troca p/ fiado.
            var original = (typeof editandoVendaId !== 'undefined' && editandoVendaId)
                ? vendasMes.find(function (x) { return x.id === editandoVendaId; }) : null;
            var taxaCent = taxaFiadoAoSalvarCent(original, 'fiado');
            if (isFinite(valor) && valor > 0 && isFinite(parcelas) && parcelas >= 1 && parcelas <= 60) {
                var baseCent = Math.round(valor * 100);
                var totalCent = baseCent + taxaCent;
                var primeira = Math.ceil(totalCent / parcelas);
                var prefixo = taxaCent > 0 ? textoTaxaFiado(baseCent, taxaCent) + '. ' : '';
                ajuda.textContent = prefixo + (parcelas === 1
                    ? 'Pagamento único de ' + formatarReais(totalCent) + ': só entra na tabela do mês em que for pago.'
                    : parcelas + ' parcelas de cerca de ' + formatarReais(primeira) + ' sobre o total com a taxa: cada parcela só entra na tabela do mês em que for paga.');
            } else {
                ajuda.textContent = (taxaCent > 0
                    ? 'Compra fiada tem taxa de ' + formatarReais(taxaCent) + ' somada uma vez ao valor. '
                    : '') + 'O valor só entra na tabela do mês quando o cliente pagar.';
            }
        }
        function atualizarCampoPedidoParcelas() {
            var campo = document.getElementById('campoPedidoParcelas');
            var select = document.getElementById('pedidoPagamento');
            if (campo && select) campo.classList.toggle('hidden-app', select.value !== 'fiado');
            var ajuda = document.getElementById('ajudaTaxaFiadoPedido');
            if (!ajuda || !select) return;
            if (select.value !== 'fiado') { ajuda.textContent = ''; return; }
            var original = (typeof editandoPedidoId !== 'undefined' && editandoPedidoId)
                ? pedidos.find(function (x) { return x.id === editandoPedidoId; }) : null;
            var taxaCent = taxaFiadoAoSalvarCent(original, 'fiado');
            var valor = parseValor(document.getElementById('pedidoValor').value);
            var parcelas = lerParcelasInput('pedidoParcelas');
            if (taxaCent <= 0) {
                ajuda.textContent = 'Pedido fiado antigo, sem taxa do fiado.';
            } else if (isFinite(valor) && valor > 0) {
                var baseCent = Math.round(valor * 100);
                ajuda.textContent = textoTaxaFiado(baseCent, taxaCent) + ' (total do pedido).' +
                    (isFinite(parcelas) && parcelas > 1
                        ? ' Parcelas sobre o total com a taxa: cerca de ' +
                          formatarReais(Math.ceil((baseCent + taxaCent) / parcelas)) + ' cada.'
                        : '');
            } else {
                ajuda.textContent = 'Pedido fiado tem taxa de ' + formatarReais(taxaCent) +
                    ' somada uma vez ao valor total.';
            }
        }

        function nomePagamento(id) {
            const f = FORMAS_PAGAMENTO.find(function (x) { return x.id === id; });
            return f ? f.nome : '—';
        }

        function nomeCategoria(id) {
            const c = CATEGORIAS_SAIDA.find(function (x) { return x.id === id; });
            return c ? c.nome : 'Outros';
        }

        function chaveData(dt) {
            return dt.getFullYear() + '-' + pad(dt.getMonth() + 1) + '-' + pad(dt.getDate());
        }

        function isoInicioDia(chave) {
            const p = chave.split('-').map(Number);
            return new Date(p[0], p[1] - 1, p[2]).toISOString();
        }

        function isoProximoDia(chave) {
            const p = chave.split('-').map(Number);
            return new Date(p[0], p[1] - 1, p[2] + 1).toISOString();
        }

        function formatarDataHora(iso) {
            const d = new Date(iso);
            return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() + ' às ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
        }

        function corSaldo(id, centavos) {
            const el = document.getElementById(id);
            el.textContent = formatarReais(centavos);
            el.style.color = centavos < 0 ? '#dc2626' : '';
        }

        // ---------- INICIALIZAÇÃO ----------
        window.onload = function () {
            const savedBg = localStorage.getItem('grafica_theme_bg') || 'marinho';
            alterarFundo(savedBg);
            document.getElementById('selectBg').value = savedBg;
            let animacoesAtivas = true;
            try { animacoesAtivas = localStorage.getItem('grafica_animacoes') !== '0'; } catch (e) {}
            aplicarAnimacoes(animacoesAtivas);

            const hoje = new Date();
            hojeChave = chaveData(hoje);
            diaCaixa = hojeChave;
            const mesAtual = hoje.getFullYear() + '-' + pad(hoje.getMonth() + 1);
            document.querySelectorAll('.filtro-mes').forEach(function (inp) {
                inp.value = mesAtual;
                inp.addEventListener('change', function () { trocarMes(inp.value); });
            });
            document.getElementById('caixaData').value = diaCaixa;
            try { document.getElementById('caixaFundo').value = localStorage.getItem('grafica_fundo') || ''; } catch (e) {}

            var opcoesCategorias = CATEGORIAS_SAIDA.map(function (c) {
                return '<option value="' + c.id + '">' + escapeHtml(c.nome) + '</option>';
            }).join('');
            document.getElementById('saidaCategoria').innerHTML = opcoesCategorias;
            document.getElementById('contaCategoria').innerHTML = opcoesCategorias;
            document.getElementById('contaVencimento').value = chaveData(hoje);
            document.getElementById('compraData').value = chaveData(hoje);

            atualizarAvisoOffline();
            montarBotoesPagamento();
            const salvo = localStorage.getItem('grafica_pagamento');
            if (salvo && FORMAS_PAGAMENTO.some(function (f) { return f.id === salvo; })) pagamentoSelecionado = salvo;
            atualizarBotoesPagamento();
            atualizarCampoCliente();
            adicionarLinhaDesconto('', '');
            definirValidadeOrcamento();
            renderItensOrcamento();
            inicializarCalculadora();

            let abaSalva = 'inicio';
            try { abaSalva = localStorage.getItem('grafica_aba') || 'inicio'; } catch (e) {}
            trocarAba(Object.prototype.hasOwnProperty.call(PAGINAS, abaSalva) ? abaSalva : 'inicio', true);

            setInterval(verificarVirada, 60000);
            document.addEventListener('visibilitychange', function () {
                if (document.hidden) pararMedicaoTaxaAtualizacao();
                else { verificarVirada(); if (abaAtual === 'ajustes') iniciarMedicaoTaxaAtualizacao(); }
            });
            // Esc fecha o menu no celular
            document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { fecharMenu(); fecharPainelMes(); } });

            auth.onAuthStateChanged(function (user) {
                if (user) {
                    document.getElementById('telaLogin').classList.add('hidden-app');
                    document.getElementById('telaApp').classList.remove('hidden-app');
                    document.getElementById('emailLogado').textContent = user.email || '';
                    document.getElementById('emailAjustes').textContent = 'Conectado como ' + (user.email || '');
                    iniciarEscutas();
                    if (abaAtual === 'relatorios') carregarRelatorio(false);
                    if (abaAtual === 'balcao') renderBalcao();
                } else {
                    pararEscutas();
                    fecharMenu();
                    fecharPainelMes();
                    document.getElementById('telaApp').classList.add('hidden-app');
                    document.getElementById('toast').classList.add('hidden-app');
                    pararMedicaoTaxaAtualizacao();
                    document.getElementById('telaLogin').classList.remove('hidden-app');
                }
            });
        };

        // Se o app ficar aberto de um dia para o outro, passa a acompanhar o novo dia
        function verificarVirada() {
            const agora = chaveData(new Date());
            if (!hojeChave || agora === hojeChave) return;
            const seguia = (diaCaixa === hojeChave);
            hojeChave = agora;
            if (seguia) {
                diaCaixa = hojeChave;
                document.getElementById('caixaData').value = diaCaixa;
            }
            if (auth.currentUser) { escutarHoje(); escutarDia(); escutarMetas(); }
        }

        // ---------- MENU LATERAL E PÁGINAS ----------
        function normalizarTextoMenu(texto) {
            return String(texto == null ? '' : texto)
                .normalize('NFD')
                .replace(/[\u0300-\u036f]/g, '')
                .toLowerCase()
                .trim();
        }

        function filtrarGruposMenu(busca) {
            var termo = normalizarTextoMenu(busca);
            return GRUPOS_MENU.map(function (grupo) {
                var abas = grupo.abas.filter(function (aba) {
                    if (!termo) return true;
                    return normalizarTextoMenu(ROTULOS_MENU[aba]).indexOf(termo) !== -1 ||
                        normalizarTextoMenu(PAGINAS[aba]).indexOf(termo) !== -1;
                });
                return { id: grupo.id, nome: grupo.nome, abas: abas };
            }).filter(function (grupo) { return grupo.abas.length > 0; });
        }

        function primeiraAbaBuscaMenu(busca) {
            var grupos = filtrarGruposMenu(busca);
            return grupos.length && grupos[0].abas.length ? grupos[0].abas[0] : null;
        }

        function grupoDaAbaMenu(aba) {
            for (var i = 0; i < GRUPOS_MENU.length; i++) {
                if (GRUPOS_MENU[i].abas.indexOf(aba) !== -1) return GRUPOS_MENU[i].id;
            }
            return null;
        }

        function renderMenuLateral() {
            if (!document.querySelectorAll) return;
            var buscando = normalizarTextoMenu(buscaMenuTxt).length > 0;
            var filtrados = filtrarGruposMenu(buscaMenuTxt);
            var visiveisPorGrupo = {};
            filtrados.forEach(function (grupo) { visiveisPorGrupo[grupo.id] = grupo.abas; });

            Array.prototype.forEach.call(document.querySelectorAll('[data-grupo-menu]'), function (secao) {
                var grupoId = secao.dataset.grupoMenu;
                var temResultado = Object.prototype.hasOwnProperty.call(visiveisPorGrupo, grupoId);
                secao.classList.toggle('hidden-app', buscando && !temResultado);
            });
            Array.prototype.forEach.call(document.querySelectorAll('[data-grupo-lista]'), function (lista) {
                var grupoId = lista.dataset.grupoLista;
                var aberto = buscando
                    ? Object.prototype.hasOwnProperty.call(visiveisPorGrupo, grupoId)
                    : !!gruposMenuAbertos[grupoId];
                lista.classList.toggle('hidden-app', !aberto);
            });
            Array.prototype.forEach.call(document.querySelectorAll('[data-grupo-cabecalho]'), function (cabecalho) {
                var grupoId = cabecalho.dataset.grupoCabecalho;
                var aberto = buscando
                    ? Object.prototype.hasOwnProperty.call(visiveisPorGrupo, grupoId)
                    : !!gruposMenuAbertos[grupoId];
                cabecalho.setAttribute('aria-expanded', aberto ? 'true' : 'false');
            });
            Array.prototype.forEach.call(document.querySelectorAll('#menuLateral .nav-item'), function (botao) {
                var aba = botao.dataset.aba;
                var grupoId = grupoDaAbaMenu(aba);
                var visivel = !buscando ||
                    (visiveisPorGrupo[grupoId] && visiveisPorGrupo[grupoId].indexOf(aba) !== -1);
                botao.classList.toggle('hidden-app', !visivel);
            });

            var semResultados = document.getElementById('menuSemResultados');
            if (semResultados) semResultados.classList.toggle('hidden-app', !(buscando && filtrados.length === 0));
            var btnLimpar = document.getElementById('btnLimparBuscaMenu');
            if (btnLimpar) btnLimpar.classList.toggle('hidden-app', !buscaMenuTxt);
        }

        function filtrarMenuLateral(valor) {
            buscaMenuTxt = String(valor == null ? '' : valor);
            renderMenuLateral();
        }

        function limparBuscaMenu() {
            buscaMenuTxt = '';
            var campo = document.getElementById('buscaMenu');
            if (campo) {
                campo.value = '';
                campo.focus();
            }
            renderMenuLateral();
        }

        function alternarGrupoMenu(grupoId) {
            if (!Object.prototype.hasOwnProperty.call(gruposMenuAbertos, grupoId)) return;
            gruposMenuAbertos[grupoId] = !gruposMenuAbertos[grupoId];
            renderMenuLateral();
        }

        function teclaBuscaMenu(event) {
            if (!event || event.key !== 'Enter') return;
            event.preventDefault();
            var aba = primeiraAbaBuscaMenu(buscaMenuTxt);
            if (!aba) return;
            buscaMenuTxt = '';
            var campo = document.getElementById('buscaMenu');
            if (campo) campo.value = '';
            renderMenuLateral();
            trocarAba(aba);
        }

        function abrirMenu() {
            document.getElementById('sidebar').classList.add('aberto');
            document.getElementById('overlayMenu').classList.remove('hidden-app');
        }

        function fecharMenu() {
            document.getElementById('sidebar').classList.remove('aberto');
            document.getElementById('overlayMenu').classList.add('hidden-app');
        }

        function trocarAba(aba, semFechar) {
            if (!Object.prototype.hasOwnProperty.call(PAGINAS, aba)) aba = 'inicio';
            abaAtual = aba;
            var grupoAtivo = grupoDaAbaMenu(aba);
            if (!gruposMenuInicializados) {
                gruposMenuAbertos = { vendas: false, administracao: false };
                gruposMenuInicializados = true;
            }
            if (grupoAtivo) gruposMenuAbertos[grupoAtivo] = true;
            buscaMenuTxt = '';
            var campoBuscaMenu = document.getElementById('buscaMenu');
            if (campoBuscaMenu) campoBuscaMenu.value = '';
            renderMenuLateral();
            Object.keys(PAGINAS).forEach(function (a) {
                document.getElementById('aba-' + a).classList.toggle('hidden-app', a !== aba);
            });
            document.querySelectorAll('.nav-item').forEach(function (b) {
                const ativo = b.dataset.aba === aba;
                b.classList.toggle('accent-bg', ativo);
                b.classList.toggle('text-white', ativo);
                b.classList.toggle('text-subtle', !ativo);
                if (ativo) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
            });
            document.getElementById('tituloPagina').textContent = PAGINAS[aba];
            try { localStorage.setItem('grafica_aba', aba); } catch (e) {}
            if (!semFechar) fecharMenu();
            ativarEscutasDaAba(aba);
            if (aba === 'ajustes') iniciarMedicaoTaxaAtualizacao();
            else pararMedicaoTaxaAtualizacao();
            if (aba === 'catalogo' && typeof trocarSubabaCatalogo === 'function') trocarSubabaCatalogo('produtos');
            if (aba === 'balcao') renderBalcao();
            if (aba === 'relatorios') { carregarRelatorio(false); renderMeta(); }
            if (aba === 'ajustes') { renderLixeira(); renderAuditoria(); renderUltimoBackup(); }
            if (aba === 'inicio') { renderMeta(); renderUltimoBackup(); }
            window.scrollTo(0, 0);
        }

        // ---------- LOGIN ----------
        async function fazerLogin(event) {
            event.preventDefault();
            const email = document.getElementById('loginEmail').value.trim();
            const senha = document.getElementById('loginSenha').value;
            const erro = document.getElementById('loginErro');
            const btn = document.getElementById('btnLogin');

            erro.classList.add('hidden-app');
            btn.disabled = true;
            btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> <span>A entrar...</span>';

            try {
                await auth.signInWithEmailAndPassword(email, senha);
                document.getElementById('loginSenha').value = '';
            } catch (err) {
                const msgs = {
                    'auth/invalid-credential': 'E-mail ou senha incorretos.',
                    'auth/wrong-password': 'E-mail ou senha incorretos.',
                    'auth/user-not-found': 'E-mail ou senha incorretos.',
                    'auth/invalid-email': 'E-mail inválido.',
                    'auth/too-many-requests': 'Muitas tentativas. Aguarde alguns minutos e tente de novo.',
                    'auth/network-request-failed': 'Sem conexão com a internet.'
                };
                erro.textContent = msgs[err.code] || ('Erro ao entrar: ' + err.message);
                erro.classList.remove('hidden-app');
            } finally {
                btn.disabled = false;
                btn.innerHTML = '<span>Entrar</span>';
            }
        }

        function sair() {
            auth.signOut();
        }

