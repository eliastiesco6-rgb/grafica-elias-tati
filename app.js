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
            calculadoras: 'Calculadoras',
            relatorios: 'Relatórios de gestão',
            caixa:   'Caixa do dia',
            ajustes: 'Ajustes'
        };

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

        function somaCent(lista) {
            return lista.reduce(function (acc, v) { return acc + toCentavos(v.valor); }, 0);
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
            if (isFinite(valor) && valor > 0 && isFinite(parcelas) && parcelas >= 1 && parcelas <= 60) {
                var totalCent = Math.round(valor * 100);
                var primeira = Math.ceil(totalCent / parcelas);
                ajuda.textContent = parcelas === 1
                    ? 'Pagamento único de ' + formatarReais(totalCent) + ': só entra na tabela do mês em que for pago.'
                    : parcelas + ' parcelas de cerca de ' + formatarReais(primeira) + ': cada parcela só entra na tabela do mês em que for paga.';
            } else {
                ajuda.textContent = 'O valor só entra na tabela do mês quando o cliente pagar.';
            }
        }
        function atualizarCampoPedidoParcelas() {
            var campo = document.getElementById('campoPedidoParcelas');
            var select = document.getElementById('pedidoPagamento');
            if (campo && select) campo.classList.toggle('hidden-app', select.value !== 'fiado');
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
            if (aba === 'ajustes') iniciarMedicaoTaxaAtualizacao();
            else pararMedicaoTaxaAtualizacao();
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
            escutarFechamentos();
            escutarClientes();
            escutarFornecedores();
            escutarCompras();
            escutarCatalogo();
            escutarOrcamentos();
            escutarMetas();
            escutarLixeira();
            escutarAuditoria();
            escutarMovimentacoesEstoque();
            escutarConfiguracaoBackup();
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
            listaEl.innerHTML = lista.length === 0
                ? '<div class="py-8 text-center text-subtle text-xs italic">Nenhuma conta neste filtro.</div>'
                : lista.map(function (c) {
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
                }).join('');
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
            alvo.innerHTML = lista.map(function (c) {
                var historico = historicoCliente(c.nome);
                var whatsapp = telefoneWhatsApp(c.telefone);
                var resumo = historico.pedidos + ' pedido(s) · ' + historico.orcamentos + ' orçamento(s) · ' + historico.fiados + ' fiado(s)';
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
            }).join('');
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
            if (qtd) qtd.textContent = fornecedores.length + ' fornecedor(es)';
            if (!lista.length) {
                alvo.innerHTML = '<p class="text-sm text-subtle py-4 text-center">' + (fornecedores.length ? 'Nenhum fornecedor encontrado.' : 'Nenhum fornecedor cadastrado ainda.') + '</p>';
                return;
            }
            alvo.innerHTML = lista.map(function (f) {
                var historico = comprasDoFornecedor(f);
                var total = historico.reduce(function (acc, c) { return acc + toCentavos(c.valorTotal); }, 0);
                var ultima = historico[0];
                var resumo = historico.length + ' compra(s) · total ' + formatarReais(total);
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
            }).join('');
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
            if (resumo) resumo.textContent = lista.length + ' compra(s) · ' + formatarReais(lista.reduce(function (acc, c) { return acc + toCentavos(c.valorTotal); }, 0));
            if (!lista.length) {
                alvo.innerHTML = '<p class="text-sm text-subtle py-4 text-center">' + (compras.length ? 'Nenhuma compra encontrada.' : 'Nenhuma compra registrada ainda.') + '</p>';
                return;
            }
            alvo.innerHTML = lista.map(function (c) {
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
            }).join('');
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
            alvo.innerHTML = lista.map(function (p) {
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
                    (sinalPedidoCent(p) > 0 ? '<div class="text-[11px] font-bold mt-1">Sinal: ' + formatarReais(sinalPedidoCent(p)) + ' · Restante: ' + formatarReais(restantePedidoCent(p)) + '</div>' : '') +
                    '</div>' +
                    '<div class="lista-item-acoes flex w-full min-w-0 max-w-full flex-wrap items-center justify-between gap-2 sm:w-auto sm:justify-end">' +
                    '<div class="font-mono font-bold text-sm whitespace-nowrap shrink-0">' + formatarReais(toCentavos(p.valor)) + '</div>' +
                    '<div class="lista-item-botoes flex min-w-0 max-w-full flex-1 flex-wrap items-center justify-end gap-1">' + botoes + '</div>' +
                    '</div></div>';
            }).join('');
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
            if (!isFinite(sinal) || sinal < 0 || sinal > valor) {
                alert('O sinal precisa ser entre R$ 0,00 e o valor total do pedido.');
                return;
            }
            var dadosPedido = {
                cliente: cliente, obs: obs, valor: Math.round(valor * 100) / 100, entrega: entrega, horaEntrega: horaEntrega,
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
            document.getElementById('pedidoValor').value = Number(p.valor).toFixed(2).replace('.', ',');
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
            var textoEntrega = sinalPedidoCent(p) > 0
                ? 'Entregar o pedido de ' + p.cliente + '? Sinal já recebido: ' + formatarReais(sinalPedidoCent(p)) + '. Restante: ' + formatarReais(restanteCent) + (restanteCent > 0 ? ' como ' + nomePagamento(p.pagamento) + '.' : '.')
                : 'Entregar o pedido de ' + p.cliente + ' e registrar a venda de ' + formatarReais(toCentavos(p.valor)) + ' como ' + nomePagamento(p.pagamento) + '?';
            if (!confirm(textoEntrega)) return;
            if (restanteCent <= 0) {
                db.collection('pedidos').doc(id).update({ status: 'entregue', etapa: 'pronto', vendaId: p.sinalVendaId || '' })
                    .catch(function (err) { alert('Erro ao entregar o pedido: ' + err.message); });
                return;
            }
            db.collection('vendas').add({
                valor: restanteCent / 100,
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
            alvo.innerHTML = nomes.map(function (nome) {
                var lista = porCliente[nome].slice().sort(function (a, b) { return new Date(b.data) - new Date(a.data); });
                var itens = lista.map(function (v) {
                    var totalParcelas = parcelasTotalFiado(v);
                    var pagas = parcelasPagasFiado(v);
                    var saldo = saldoFiadoCent(v);
                    var proxima = proximaParcelaFiadoCent(v);
                    return '<div class="lista-item-card flex flex-col gap-2 py-3 border-b border-subtle sm:flex-row sm:items-center sm:gap-3">' +
                        '<div class="lista-item-texto min-w-0 w-full flex-1">' +
                        '<div class="font-semibold text-sm break-words">' + escapeHtml(v.obs) + '</div>' +
                        '<div class="text-[11px] text-subtle font-mono mt-0.5 break-words">' + dataCSV(v.data) + ' · venda de ' + formatarReais(toCentavos(v.valor)) + ' · ' + pagas + '/' + totalParcelas + ' parcela(s) paga(s)</div>' +
                        '</div>' +
                        '<div class="flex w-full items-center justify-between gap-2 sm:w-auto sm:justify-end">' +
                        '<div class="text-left shrink-0 sm:text-right"><div class="font-mono font-bold text-sm whitespace-nowrap">' + formatarReais(saldo) + '</div><div class="text-[10px] text-subtle">falta receber</div></div>' +
                        '<div class="flex flex-col gap-1 shrink-0">' +
                        '<button type="button" data-id="' + escapeHtml(v.id) + '" class="btn-fiado-pago no-print accent-bg text-white text-xs font-bold px-3 py-1.5 rounded-lg" title="Receber a próxima parcela">' + (totalParcelas > 1 ? 'Receber ' + formatarReais(proxima) : 'Pago') + '</button>' +
                        '<button type="button" data-id="' + escapeHtml(v.id) + '" class="btn-fiado-parcelas no-print text-subtle text-[11px] font-bold px-2 py-1" title="Alterar número de parcelas">Parcelas: ' + totalParcelas + 'x</button>' +
                        '</div></div></div>';
                }).join('');
                var saldoCliente = lista.reduce(function (acc, v) { return acc + saldoFiadoCent(v); }, 0);
                var botaoWhatsFiado = linkWhatsAppCliente(nome, 'Olá, ' + nome + '! Passando para lembrar do saldo em aberto na Gráfica e Papelaria Elias & Tati: ' + formatarReais(saldoCliente) + '. Quando puder, me chama por aqui para combinarmos o pagamento. Obrigado!', 'Cobrar');
                return '<div class="py-2"><div class="flex flex-wrap justify-between items-center gap-2"><span class="font-bold text-sm">' + escapeHtml(nome) + '</span><span class="flex items-center gap-2"><span class="font-mono font-bold text-sm">' + formatarReais(saldoCliente) + ' · ' + lista.length + ' venda(s)</span>' + botaoWhatsFiado + '</span></div>' + itens + '</div>';
            }).join('');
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
            var campo = document.getElementById('campoCliente');
            if (campo) campo.classList.toggle('hidden-app', pagamentoSelecionado !== 'fiado');
            atualizarAjudaParcelasFiado();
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
            document.getElementById('valorInput').value = Number(v.valor).toFixed(2).replace('.', ',');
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
            const originalVenda = editandoVendaId ? vendasMes.find(function (x) { return x.id === editandoVendaId; }) : null;
            var pagamentosOriginais = originalVenda ? pagamentosFiadoReais(originalVenda).slice() : [];
            if (originalVenda && originalVenda.pagamento === 'fiado' && originalVenda.quitado && pagamentosOriginais.length === 0) {
                pagamentosOriginais = [{ valor: Number(originalVenda.valor) || 0, data: originalVenda.data, parcela: 1 }];
            }
            var recebidoOriginalCent = pagamentosOriginais.reduce(function (acc, p) { return acc + toCentavos(p.valor); }, 0);
            if (editandoVendaId && recebidoOriginalCent > 0 && pagamentoSelecionado !== 'fiado') {
                alert('Esta venda já tem parcela(s) de fiado recebida(s). Para não duplicar o valor na tabela, ela precisa continuar como Fiado.');
                return;
            }
            if (editandoVendaId && pagamentoSelecionado === 'fiado' && Math.round(valor * 100) < recebidoOriginalCent) {
                alert('O valor da venda não pode ficar menor que o já recebido no fiado (' + formatarReais(recebidoOriginalCent) + ').');
                return;
            }
            if (editandoVendaId && pagamentoSelecionado === 'fiado') {
                var minimoParcelas = pagamentosOriginais.length + (Math.round(valor * 100) > recebidoOriginalCent ? 1 : 0);
                if (parcelasFiado < minimoParcelas) {
                    alert('As parcelas não podem ser menos que ' + minimoParcelas + ', porque já há pagamento(s) registrado(s).');
                    return;
                }
            }
            if (editandoVendaId) {
                db.collection('vendas').doc(editandoVendaId).update({
                    valor: Math.round(valor * 100) / 100,
                    obs: obs,
                    pagamento: pagamentoSelecionado,
                    cliente: pagamentoSelecionado === 'fiado' ? cliente : '',
                    parcelasTotal: parcelasFiado,
                    pagamentosFiado: pagamentoSelecionado === 'fiado' ? pagamentosOriginais : [],
                    quitado: pagamentoSelecionado === 'fiado' ? recebidoOriginalCent >= Math.round(valor * 100) : false,
                    data: dataISO
                }).catch(function (err) {
                    alert('Erro ao editar na nuvem: ' + err.message);
                });
                editandoVendaId = null;
            } else {
                db.collection('vendas').add({
                    valor: Math.round(valor * 100) / 100,
                    obs: obs,
                    pagamento: pagamentoSelecionado,
                    cliente: pagamentoSelecionado === 'fiado' ? cliente : '',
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
            document.getElementById('clienteInput').value = '';
            document.getElementById('parcelasFiadoInput').value = '1';
            document.getElementById('dataInput').value = hojeInput();
            atualizarCampoCliente();
            document.getElementById('valorInput').focus();
            const btn = document.getElementById('btnSalvar');
            btn.innerHTML = '<i class="fa-solid fa-check"></i> <span>Salvo!</span>';
            setTimeout(function () { btn.innerHTML = '<span>Adicionar Entrada</span>'; }, 1200);
        }

        function mudarQtd(delta) {
            qtd = Math.min(99, Math.max(1, qtd + delta));
            document.getElementById('qtdValor').textContent = qtd + 'x';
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
            var obs = q > 1 ? (q + 'x ' + p.nome) : p.nome;
            var ref = db.collection('vendas').doc();
            var batchVenda = db.batch();
            batchVenda.set(ref, {
                valor: centavos / 100,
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
            mostrarToast('✓ ' + obs + ' · ' + formatarReais(centavos) + ' · ' + nomePagamento(pagamentoSelecionado), function () {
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
            qtd = 1;
            document.getElementById('qtdValor').textContent = '1x';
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
            document.getElementById('formCatalogo').scrollIntoView({ behavior: 'smooth', block: 'start' });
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
            var termo = document.getElementById('buscaCatalogo').value;
            var lista = filtrarCatalogo(termo);
            var emAlerta = catalogo.filter(function (p) {
                return p.controlarEstoque && !estoqueCompartilhadoIdItem(p) && estoqueAtualItem(p) <= estoqueMinimoItem(p);
            }).length;
            document.getElementById('qtdCatalogo').textContent = lista.length + ' item(ns)' + (emAlerta ? ' · ⚠️ ' + emAlerta + ' em alerta de estoque' : '');
            alvo.innerHTML = lista.length === 0
                ? '<div class="py-8 text-center text-subtle text-xs italic">Nenhum produto/serviço encontrado. Cadastre o primeiro acima.</div>'
                : lista.map(function (p) {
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
                }).join('');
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
            document.getElementById('qtdOrcamentos').textContent = lista.length + ' orçamento(s)';
            alvo.innerHTML = lista.length === 0
                ? '<div class="py-8 text-center text-subtle text-xs italic">Nenhum orçamento salvo ainda.</div>'
                : lista.map(function (o) {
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
                }).join('');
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
            if (!confirm('Transformar o orçamento de ' + o.cliente + ' (' + formatarReais(toCentavos(o.total)) + ') em pedido pendente?' + avisoEstoque)) return;
            var pedidoRef = db.collection('pedidos').doc();
            var baixas = baixasEstoqueOrcamento(o);
            var batch = db.batch();
            batch.set(pedidoRef, {
                cliente: o.cliente,
                obs: descricao || 'Pedido do orçamento aprovado',
                valor: Math.round(Number(o.total) * 100) / 100,
                entrega: '',
                pagamento: 'pix',
                parcelasFiado: 1,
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

        // ---------- RENDERIZAÇÃO ----------
        function renderResumoHoje() {
            const ent = vendasHoje.filter(function (v) { return v.pagamento !== 'fiado'; })
                .reduce(function (acc, v) { return acc + toCentavos(v.valor); }, 0) + totalRecebidoFiadoDiaCent(hojeChave);
            const sai = somaCent(saidasHoje);
            document.getElementById('hojeEnt').textContent = formatarReais(ent);
            document.getElementById('hojeSai').textContent = formatarReais(sai);
            corSaldo('hojeSal', ent - sai);
            document.getElementById('qtdHoje').textContent = vendasHoje.length + ' venda(s) · ' + saidasHoje.length + ' saída(s)';
        }

        function dataCSV(iso) {
            var d = new Date(iso);
            if (isNaN(d)) return '';
            return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear();
        }
        var COLECOES_BACKUP = ['vendas', 'saidas', 'produtos', 'pedidos', 'contas', 'fechamentos', 'clientes', 'fornecedores', 'compras', 'catalogo', 'orcamentos', 'movimentacoesEstoque', 'metas', 'auditoria', 'lixeira'];
        var backupParaRestaurar = null;
        var backupParaRestaurarAntigo = false;
        function obterDadosBackup() {
            return Promise.all(COLECOES_BACKUP.map(function (c) { return db.collection(c).get(); })).then(function (snaps) {
                var dados = { app: 'Gráfica e Papelaria Elias & Tati', exportadoEm: new Date().toISOString() };
                snaps.forEach(function (snap, i) {
                    dados[COLECOES_BACKUP[i]] = [];
                    snap.forEach(function (doc) { var d = doc.data(); d.id = doc.id; dados[COLECOES_BACKUP[i]].push(d); });
                });
                return dados;
            });
        }
        function contagensBackup(dados) {
            var contagens = {};
            COLECOES_BACKUP.forEach(function (colecao) {
                contagens[colecao] = dados && Array.isArray(dados[colecao]) ? dados[colecao].length : 0;
            });
            return contagens;
        }
        function totalRegistrosBackup(dados) {
            var contagens = contagensBackup(dados);
            return COLECOES_BACKUP.reduce(function (total, colecao) { return total + contagens[colecao]; }, 0);
        }
        function valorCanonicoBackup(valor) {
            if (Array.isArray(valor)) return valor.map(valorCanonicoBackup);
            if (valor && typeof valor === 'object') {
                var ordenado = {};
                Object.keys(valor).sort().forEach(function (chave) {
                    ordenado[chave] = valorCanonicoBackup(valor[chave]);
                });
                return ordenado;
            }
            return valor;
        }
        // O hash cobre exatamente: app, exportadoEm, versaoFormato e as 15
        // coleções de dados como exportadas. A passagem por JSON faz a
        // representação ser a mesma que vai para o arquivo; depois as chaves
        // dos objetos são ordenadas recursivamente (arrays mantêm a ordem).
        function conteudoProtegidoBackup(dados) {
            var conteudo = {
                app: dados && dados.app,
                exportadoEm: dados && dados.exportadoEm,
                versaoFormato: dados && dados.versaoFormato
            };
            COLECOES_BACKUP.forEach(function (colecao) {
                conteudo[colecao] = dados ? dados[colecao] : undefined;
            });
            return valorCanonicoBackup(JSON.parse(JSON.stringify(conteudo)));
        }
        function webCryptoDisponivel() {
            return typeof crypto !== 'undefined' && !!crypto.subtle &&
                typeof crypto.subtle.digest === 'function' && typeof TextEncoder !== 'undefined';
        }
        function calcularHashBackup(dados) {
            if (!webCryptoDisponivel()) {
                return Promise.reject(new Error('Web Crypto não está disponível neste aparelho.'));
            }
            var texto = JSON.stringify(conteudoProtegidoBackup(dados));
            return crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto)).then(function (buffer) {
                return Array.prototype.map.call(new Uint8Array(buffer), function (byte) {
                    return byte.toString(16).padStart(2, '0');
                }).join('');
            });
        }
        function prepararBackupParaDownload(dados) {
            dados.versaoFormato = 2;
            delete dados.integridade;
            if (!webCryptoDisponivel()) {
                var confirmarSemIntegridade = confirm('Este aparelho não consegue calcular a conferência de integridade (SHA-256) do backup.\n\nBaixar mesmo assim, SEM essa proteção? O arquivo será um backup antigo, sem conferência de integridade.');
                if (!confirmarSemIntegridade) {
                    var cancelado = new Error('Download cancelado porque não foi possível proteger o backup neste aparelho.');
                    cancelado.backupCanceladoSemIntegridade = true;
                    return Promise.reject(cancelado);
                }
                delete dados.versaoFormato;
                return Promise.resolve({ dados: dados, comIntegridade: false });
            }
            return calcularHashBackup(dados).then(function (hash) {
                dados.integridade = {
                    algoritmo: 'SHA-256',
                    hash: hash,
                    contagens: contagensBackup(dados)
                };
                return { dados: dados, comIntegridade: true };
            });
        }
        function verificarIntegridadeBackup(bruto) {
            if (!bruto || typeof bruto !== 'object' || Array.isArray(bruto)) {
                return Promise.reject(new Error('O arquivo não contém um objeto JSON de backup.'));
            }
            if (!Object.prototype.hasOwnProperty.call(bruto, 'integridade')) {
                if (Object.prototype.hasOwnProperty.call(bruto, 'versaoFormato')) {
                    return Promise.reject(new Error('Arquivo recusado: ele declara um formato novo de backup, mas está sem a conferência de integridade. O arquivo pode ter sido alterado ou corrompido.'));
                }
                return Promise.resolve({ temIntegridade: false, antigo: true });
            }
            var integridade = bruto.integridade;
            var recusar = function () {
                return Promise.reject(new Error('Arquivo recusado: a conferência de integridade não bateu. O backup pode ter sido alterado ou corrompido.'));
            };
            if (bruto.versaoFormato !== 2 || !integridade || typeof integridade !== 'object' || Array.isArray(integridade) ||
                integridade.algoritmo !== 'SHA-256' || typeof integridade.hash !== 'string' ||
                !/^[0-9a-f]{64}$/i.test(integridade.hash) ||
                !integridade.contagens || typeof integridade.contagens !== 'object' || Array.isArray(integridade.contagens)) {
                return recusar();
            }
            var chavesContagens = Object.keys(integridade.contagens);
            var contagensOk = chavesContagens.length === COLECOES_BACKUP.length && COLECOES_BACKUP.every(function (colecao) {
                return Array.isArray(bruto[colecao]) &&
                    Number.isInteger(integridade.contagens[colecao]) &&
                    integridade.contagens[colecao] >= 0 &&
                    integridade.contagens[colecao] === bruto[colecao].length;
            });
            if (!contagensOk) return recusar();
            if (!webCryptoDisponivel()) {
                return Promise.reject(new Error('Arquivo recusado: este aparelho não consegue verificar a integridade (SHA-256) deste backup. Tente em outro aparelho ou navegador atualizado.'));
            }
            return calcularHashBackup(bruto).then(function (hash) {
                if (hash.toLowerCase() !== integridade.hash.toLowerCase()) {
                    throw new Error('Arquivo recusado: a conferência de integridade não bateu. O backup pode ter sido alterado ou corrompido.');
                }
                return { temIntegridade: true, antigo: false };
            });
        }
        function nomeArquivoBackup(prefixo, data) {
            var d = data || new Date();
            return prefixo + '-' + d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) +
                '-' + pad(d.getHours()) + pad(d.getMinutes()) + pad(d.getSeconds()) + '.json';
        }
        function baixarDadosBackup(dados, nomeArquivo) {
            var blob = new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json;charset=utf-8' });
            var a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = nomeArquivo;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
        }
        function registrarUltimoBackup(dados, tipo) {
            var registro = {
                ultimoBackupEm: dados.exportadoEm || new Date().toISOString(),
                autor: ((auth.currentUser && auth.currentUser.email) || '').slice(0, 200),
                tipo: tipo === 'antes-restaurar' ? 'antes-restaurar' : 'manual',
                totalRegistros: totalRegistrosBackup(dados)
            };
            return db.collection('configuracoes').doc('backup').set(registro).then(function () {
                return { registroOk: true, registro: registro };
            }).catch(function (err) {
                console.warn('Não foi possível atualizar o lembrete do backup:', err);
                return { registroOk: false, registro: registro, erroRegistro: err };
            });
        }
        function gerarBackupArquivo(tipo, prefixo) {
            return obterDadosBackup().then(function (dados) {
                return prepararBackupParaDownload(dados).then(function (preparado) {
                    baixarDadosBackup(preparado.dados, nomeArquivoBackup(prefixo, new Date(preparado.dados.exportadoEm)));
                    return registrarUltimoBackup(preparado.dados, tipo).then(function (registro) {
                        return {
                            dados: preparado.dados,
                            comIntegridade: preparado.comIntegridade,
                            registroOk: registro.registroOk,
                            erroRegistro: registro.erroRegistro || null
                        };
                    });
                });
            });
        }
        function idadeBackupMs(info, agoraMs) {
            if (!info || !info.ultimoBackupEm) return null;
            var quando = new Date(info.ultimoBackupEm).getTime();
            if (!isFinite(quando)) return null;
            return (typeof agoraMs === 'number' ? agoraMs : Date.now()) - quando;
        }
        function precisaLembreteBackup(info, agoraMs) {
            var idade = idadeBackupMs(info, agoraMs);
            return idade === null || idade >= 7 * 24 * 60 * 60 * 1000;
        }
        function nomeTipoBackup(tipo) {
            return tipo === 'antes-restaurar' ? 'backup de segurança antes de restaurar' : 'backup manual';
        }
        function renderUltimoBackup() {
            var infoEl = document.getElementById('ultimoBackupInfo');
            var alerta = document.getElementById('alertaBackup');
            if (infoEl) {
                if (erroUltimoBackup) {
                    infoEl.textContent = 'Não foi possível conferir o último backup gerado pelo app. ' + erroUltimoBackup;
                } else if (!ultimoBackupCarregado) {
                    infoEl.textContent = 'Conferindo o último backup gerado pelo app...';
                } else if (!ultimoBackupInfo) {
                    infoEl.textContent = 'Nenhum backup registrado ainda. Baixe um backup completo e guarde o arquivo num lugar seguro.';
                } else {
                    infoEl.textContent = 'Último backup gerado pelo app: ' + formatarDataHora(ultimoBackupInfo.ultimoBackupEm) +
                        (ultimoBackupInfo.autor ? ' · ' + ultimoBackupInfo.autor : '') +
                        ' · ' + nomeTipoBackup(ultimoBackupInfo.tipo) +
                        ' · ' + (Number(ultimoBackupInfo.totalRegistros) || 0) + ' registro(s). ' +
                        'Isso mostra quando o arquivo foi gerado; não garante que ele continua guardado.';
                }
            }
            if (alerta) {
                var mostrar = ultimoBackupCarregado && !erroUltimoBackup && precisaLembreteBackup(ultimoBackupInfo);
                alerta.classList.toggle('hidden-app', !mostrar);
                if (mostrar) {
                    var idade = idadeBackupMs(ultimoBackupInfo);
                    var detalhe = !ultimoBackupInfo || idade === null
                        ? 'Nenhum backup foi registrado ainda.'
                        : 'O último backup gerado pelo app foi há ' + Math.floor(idade / (24 * 60 * 60 * 1000)) + ' dia(s).';
                    alerta.innerHTML = '<div class="flex flex-wrap items-center justify-between gap-2 min-w-0">' +
                        '<div class="min-w-0"><div class="text-sm font-black">💾 Hora de fazer backup</div>' +
                        '<div class="text-xs text-subtle mt-1 break-words">' + escapeHtml(detalhe) + ' Guarde o arquivo num lugar seguro.</div></div>' +
                        '<button type="button" onclick="trocarAba(\'ajustes\')" class="accent-bg text-white text-xs font-bold px-3 py-2 rounded-xl">Fazer backup</button></div>';
                } else {
                    alerta.innerHTML = '';
                }
            }
        }
        function escutarConfiguracaoBackup() {
            cancelar('configuracaoBackup');
            try {
                unsubs.configuracaoBackup = db.collection('configuracoes').doc('backup').onSnapshot(function (doc) {
                    erroUltimoBackup = '';
                    ultimoBackupCarregado = true;
                    ultimoBackupInfo = doc.exists ? doc.data() : null;
                    renderUltimoBackup();
                }, function (error) {
                    console.warn('Não foi possível ler o lembrete do backup:', error);
                    ultimoBackupCarregado = true;
                    ultimoBackupInfo = null;
                    erroUltimoBackup = error && error.code === 'permission-denied'
                        ? 'Publique as regras novas do Firestore para ativar o lembrete compartilhado.'
                        : 'Tente novamente quando a conexão voltar.';
                    renderUltimoBackup();
                });
            } catch (err) {
                console.warn('Não foi possível iniciar o lembrete do backup:', err);
                ultimoBackupCarregado = true;
                ultimoBackupInfo = null;
                erroUltimoBackup = 'Tente novamente quando a conexão voltar.';
                renderUltimoBackup();
            }
        }
        function resumoBackup(dados) {
            return dados.vendas.length + ' venda(s), ' + dados.saidas.length + ' saída(s), ' + dados.produtos.length + ' produto(s), ' + dados.pedidos.length + ' pedido(s), ' + (dados.contas ? dados.contas.length : 0) + ' conta(s), ' + (dados.fechamentos ? dados.fechamentos.length : 0) + ' fechamento(s), ' + dados.clientes.length + ' cliente(s), ' + (dados.fornecedores ? dados.fornecedores.length : 0) + ' fornecedor(es), ' + (dados.compras ? dados.compras.length : 0) + ' compra(s), ' + dados.catalogo.length + ' item(ns) do catálogo, ' + dados.orcamentos.length + ' orçamento(s), ' + (dados.movimentacoesEstoque ? dados.movimentacoesEstoque.length : 0) + ' movimentação(ões) de estoque, ' + (dados.metas ? dados.metas.length : 0) + ' meta(s), ' + (dados.auditoria ? dados.auditoria.length : 0) + ' evento(s) de auditoria, ' + (dados.lixeira ? dados.lixeira.length : 0) + ' item(ns) na lixeira';
        }
        function baixarBackupCompleto(btn) {
            if (btn) { btn.disabled = true; btn.textContent = 'A preparar backup...'; }
            gerarBackupArquivo('manual', 'backup-grafica').then(function (resultado) {
                var mensagem = 'Backup completo baixado: ' + resumoBackup(resultado.dados) + '. Guarde o arquivo num lugar seguro.';
                if (resultado.comIntegridade) mensagem += '\n\nO arquivo saiu com conferência de integridade (SHA-256).';
                else mensagem += '\n\nAtenção: este arquivo saiu SEM conferência de integridade, porque o aparelho não conseguiu calculá-la.';
                if (!resultado.registroOk) mensagem += '\n\nO arquivo baixou, mas o lembrete do último backup não foi atualizado.';
                alert(mensagem);
            }).catch(function (err) {
                if (!err.backupCanceladoSemIntegridade) alert('Erro ao baixar o backup: ' + err.message);
                else alert(err.message);
            }).finally(function () {
                if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-cloud-arrow-down"></i> Baixar backup completo (JSON)'; }
            });
        }
        function textoValidoBackup(valor, maximo, obrigatorio) {
            return typeof valor === 'string' && valor.length <= maximo && (!obrigatorio || valor.trim().length > 0);
        }
        function numeroValidoBackup(valor, permitirZero) {
            return typeof valor === 'number' && isFinite(valor) && (permitirZero ? valor >= 0 : valor > 0);
        }

        function numeroBackup(valor) {
            if (typeof valor === 'number') return valor;
            if (typeof valor === 'string') return Number(valor.replace(/\./g, '').replace(',', '.'));
            return NaN;
        }
        function textoBackup(valor, maximo, padrao) {
            var texto = typeof valor === 'string' ? valor.trim() : '';
            if (!texto) texto = padrao || '';
            return texto.slice(0, maximo);
        }
        function dataBackup(valor, padrao) {
            if (typeof valor === 'string' && valor) return valor;
            if (valor && typeof valor === 'object') {
                var segundos = Number(valor.seconds != null ? valor.seconds : valor._seconds);
                if (isFinite(segundos)) return new Date(segundos * 1000).toISOString();
            }
            return padrao;
        }
        function chaveBackup(valor) {
            return String(valor || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim().toLowerCase();
        }
        function pagamentoBackup(valor) {
            var chave = chaveBackup(valor);
            if (chave.indexOf('fiado') !== -1) return 'fiado';
            if (chave.indexOf('dinheiro') !== -1) return 'dinheiro';
            if (chave.indexOf('cart') !== -1) return 'cartao';
            return 'pix';
        }
        function validarERegularizarBackup(dados) {
            var erros = [];
            if (!dados || typeof dados !== 'object' || Array.isArray(dados)) return { erros: ['O arquivo não contém um objeto JSON de backup.'] };
            if (dados.app && dados.app !== 'Gráfica e Papelaria Elias & Tati') erros.push('O arquivo parece ser de outro aplicativo: ' + dados.app);
            var presentes = COLECOES_BACKUP.filter(function (c) { return Object.prototype.hasOwnProperty.call(dados, c); });
            if (!presentes.length) erros.push('Nenhuma coleção conhecida da gráfica foi encontrada.');
            var agora = new Date().toISOString();
            var autorAtual = (auth.currentUser && auth.currentUser.email) || '';
            var resultado = { app: 'Gráfica e Papelaria Elias & Tati', exportadoEm: dados.exportadoEm || '' };
            COLECOES_BACKUP.forEach(function (colecao) {
                var lista = dados[colecao] == null ? [] : dados[colecao];
                if (!Array.isArray(lista)) { erros.push(colecao + ' não é uma lista.'); lista = []; }
                var ids = {};
                resultado[colecao] = lista.map(function (original, indice) {
                    if (!original || typeof original !== 'object' || Array.isArray(original)) {
                        erros.push(colecao + '[' + indice + '] não é um registro válido.');
                        return null;
                    }
                    var d = JSON.parse(JSON.stringify(original));
                    var id = typeof d.id === 'string' && d.id && d.id.indexOf('/') === -1 ? d.id : '';
                    if (!id) id = colecao + '-restaurado-' + (indice + 1) + '-' + Date.now();
                    if (ids[id]) erros.push(colecao + ' tem ID duplicado: ' + id);
                    ids[id] = true;
                    delete d.id;
                    if (colecao === 'vendas') {
                        d.valor = numeroBackup(d.valor);
                        d.obs = textoBackup(d.obs || d.descricao || d.cliente, 200, 'Venda restaurada');
                        d.pagamento = pagamentoBackup(d.pagamento || d.formaPagamento);
                        d.data = dataBackup(d.data || d.criado, agora);
                        d.autor = typeof d.autor === 'string' ? d.autor : autorAtual;
                        if (!numeroValidoBackup(d.valor) || !textoValidoBackup(d.obs, 200, true) || ['pix','dinheiro','cartao','fiado'].indexOf(d.pagamento) === -1 || typeof d.data !== 'string') erros.push('vendas[' + indice + '] está incompleta ou inválida.');
                    } else if (colecao === 'saidas') {
                        d.valor = numeroBackup(d.valor);
                        d.obs = textoBackup(d.obs || d.descricao, 200, 'Saída restaurada');
                        var categoriaChave = chaveBackup(d.categoria);
                        d.categoria = ['material','contas','pessoal','manutencao','outros'].indexOf(categoriaChave) !== -1 ? categoriaChave : 'outros';
                        d.forma = chaveBackup(d.forma).indexOf('dinheiro') !== -1 ? 'dinheiro' : 'outro';
                        d.data = dataBackup(d.data || d.criado, agora);
                        d.autor = typeof d.autor === 'string' ? d.autor : autorAtual;
                        if (!numeroValidoBackup(d.valor) || !textoValidoBackup(d.obs, 200, true) || ['material','contas','pessoal','manutencao','outros'].indexOf(d.categoria) === -1 || ['dinheiro','outro'].indexOf(d.forma) === -1 || typeof d.data !== 'string') erros.push('saidas[' + indice + '] está incompleta ou inválida.');
                    } else if (colecao === 'produtos') {
                        d.nome = textoBackup(d.nome, 100, 'Produto restaurado');
                        d.preco = numeroBackup(d.preco != null ? d.preco : d.valor);
                        d.criado = dataBackup(d.criado, agora);
                        if (!textoValidoBackup(d.nome, 100, true) || !numeroValidoBackup(d.preco)) erros.push('produtos[' + indice + '] está incompleto ou inválido.');
                    } else if (colecao === 'pedidos') {
                        d.cliente = textoBackup(d.cliente, 100, 'Cliente restaurado');
                        d.obs = textoBackup(d.obs || d.descricao, 200, 'Pedido restaurado');
                        d.valor = numeroBackup(d.valor != null ? d.valor : d.total);
                        d.data = dataBackup(d.data || d.criado, agora);
                        var statusChave = chaveBackup(d.status);
                        d.status = statusChave === 'concluido' || statusChave === 'entregue' ? 'entregue' : (['pendente','pronto','cancelado'].indexOf(statusChave) !== -1 ? statusChave : 'pendente');
                        d.pagamento = pagamentoBackup(d.pagamento);
                        d.entrega = typeof d.entrega === 'string' ? d.entrega : '';
                        d.vendaId = typeof d.vendaId === 'string' ? d.vendaId : '';
                        d.autor = typeof d.autor === 'string' ? d.autor : autorAtual;
                        if (!textoValidoBackup(d.cliente, 100, true) || !textoValidoBackup(d.obs, 200, true) || !numeroValidoBackup(d.valor) || typeof d.data !== 'string' || ['pendente','pronto','entregue','cancelado'].indexOf(d.status) === -1 || ['pix','dinheiro','cartao','fiado'].indexOf(d.pagamento) === -1) erros.push('pedidos[' + indice + '] está incompleto ou inválido.');
                    } else if (colecao === 'contas') {
                        d.tipo = chaveBackup(d.tipo).indexOf('receb') !== -1 ? 'receber' : 'pagar';
                        d.descricao = textoBackup(d.descricao || d.obs, 200, 'Conta restaurada');
                        d.pessoa = textoBackup(d.pessoa || d.cliente, 100, '');
                        d.valor = numeroBackup(d.valor);
                        d.vencimento = typeof d.vencimento === 'string' && d.vencimento ? d.vencimento.slice(0,10) : chaveData(new Date());
                        var categoriaConta = chaveBackup(d.categoria);
                        d.categoria = ['material','contas','pessoal','manutencao','outros'].indexOf(categoriaConta) !== -1 ? categoriaConta : 'outros';
                        d.formaPagamento = pagamentoBackup(d.formaPagamento || d.pagamento);
                        if (d.formaPagamento === 'fiado') d.formaPagamento = 'pix';
                        d.obs = textoBackup(d.obs, 300, '');
                        d.status = chaveBackup(d.status) === 'pago' ? 'pago' : 'pendente';
                        d.pagoEm = typeof d.pagoEm === 'string' ? d.pagoEm : '';
                        d.lancamentoId = typeof d.lancamentoId === 'string' ? d.lancamentoId : '';
                        d.criado = dataBackup(d.criado, agora);
                        d.autor = typeof d.autor === 'string' ? d.autor : autorAtual;
                        if (!numeroValidoBackup(d.valor)) erros.push('contas[' + indice + '] está incompleta ou inválida.');
                    } else if (colecao === 'fechamentos') {
                        d.data = typeof d.data === 'string' && d.data ? d.data.slice(0,10) : chaveData(new Date());
                        ['entradasPix','entradasDinheiro','entradasCartao','fiadoRecebido','entradasOutro','totalRecebido','saidasDinheiro','saidasOutro','totalSaidas','fundo','esperado','contado'].forEach(function (campo) {
                            d[campo] = Math.max(0, numeroBackup(d[campo]) || 0);
                        });
                        d.resultado = numeroBackup(d.resultado) || 0;
                        d.diferenca = numeroBackup(d.diferenca) || 0;
                        d.qtdVendas = Math.max(0, parseInt(d.qtdVendas, 10) || 0);
                        d.qtdSaidas = Math.max(0, parseInt(d.qtdSaidas, 10) || 0);
                        d.obs = textoBackup(d.obs, 300, '');
                        d.fechadoEm = dataBackup(d.fechadoEm, agora);
                        d.autor = typeof d.autor === 'string' ? d.autor : autorAtual;
                    } else if (colecao === 'clientes') {
                        d.nome = textoBackup(d.nome, 100, 'Cliente restaurado');
                        d.telefone = textoBackup(d.telefone, 13, '');
                        d.obs = textoBackup(d.obs, 300, '');
                        d.criado = dataBackup(d.criado, agora);
                        d.autor = typeof d.autor === 'string' ? d.autor : autorAtual;
                        if (!textoValidoBackup(d.nome, 100, true) || d.telefone.length > 13 || d.obs.length > 300) erros.push('clientes[' + indice + '] está incompleto ou inválido.');
                    } else if (colecao === 'fornecedores') {
                        d = {
                            nome: textoBackup(d.nome, 100, 'Fornecedor restaurado'),
                            telefone: somenteDigitos(d.telefone).slice(0, 13),
                            materiais: textoBackup(d.materiais, 300, ''),
                            obs: textoBackup(d.obs, 300, ''),
                            criado: dataBackup(d.criado, agora),
                            autor: typeof d.autor === 'string' ? d.autor.slice(0, 200) : autorAtual
                        };
                        if (!textoValidoBackup(d.nome, 100, true) || d.telefone.length > 13) erros.push('fornecedores[' + indice + '] está incompleto ou inválido.');
                    } else if (colecao === 'compras') {
                        var dataCompraBackup = typeof d.dataCompra === 'string' && d.dataCompra ? d.dataCompra.slice(0, 10) : dataBackup(d.data || d.criado, agora).slice(0, 10);
                        var pagamentoCompra = pagamentoBackup(d.pagamento || d.formaPagamento);
                        if (pagamentoCompra === 'fiado') pagamentoCompra = 'pix';
                        var estoqueQuantidadeBackup = Math.max(0, Math.floor(numeroBackup(d.estoqueQuantidade) || 0));
                        var itemCatalogoBackup = textoBackup(d.itemCatalogoId, 128, '');
                        var estoqueAplicadoBackup = d.estoqueAplicado === true && !!itemCatalogoBackup && estoqueQuantidadeBackup > 0;
                        var saidaIdBackup = textoBackup(d.saidaId, 128, '');
                        d = {
                            fornecedor: textoBackup(d.fornecedor, 100, 'Fornecedor restaurado'),
                            fornecedorId: textoBackup(d.fornecedorId, 128, ''),
                            material: textoBackup(d.material || d.descricao, 200, 'Compra restaurada'),
                            quantidade: numeroBackup(d.quantidade),
                            valorTotal: numeroBackup(d.valorTotal != null ? d.valorTotal : d.valor),
                            dataCompra: dataCompraBackup,
                            pagamento: pagamentoCompra,
                            obs: textoBackup(d.obs, 300, ''),
                            lancarSaida: d.lancarSaida === true || !!saidaIdBackup,
                            saidaId: saidaIdBackup,
                            itemCatalogoId: estoqueAplicadoBackup ? itemCatalogoBackup : '',
                            estoqueAplicado: estoqueAplicadoBackup,
                            estoqueQuantidade: estoqueAplicadoBackup ? estoqueQuantidadeBackup : 0,
                            criado: dataBackup(d.criado, agora),
                            autor: typeof d.autor === 'string' ? d.autor.slice(0, 200) : autorAtual
                        };
                        if (d.lancarSaida && !d.saidaId) d.lancarSaida = false;
                        if (!textoValidoBackup(d.fornecedor, 100, true) || !textoValidoBackup(d.material, 200, true) || !numeroValidoBackup(d.quantidade) || !numeroValidoBackup(d.valorTotal) || d.dataCompra.length !== 10) erros.push('compras[' + indice + '] está incompleta ou inválida.');
                    } else if (colecao === 'catalogo') {
                        d.nome = textoBackup(d.nome, 100, 'Item restaurado');
                        d.descricao = textoBackup(d.descricao, 500, '');
                        d.tipo = chaveBackup(d.tipo).indexOf('serv') !== -1 ? 'servico' : 'produto';
                        d.preco = numeroBackup(d.preco != null ? d.preco : d.valor);
                        if (typeof d.codigoBarras !== 'string' || d.codigoBarras.length !== 13) d.codigoBarras = gerarCodigoBarras();
                        d.descontosQuantidade = Array.isArray(d.descontosQuantidade) ? d.descontosQuantidade.slice(0, 10) : [];
                        d.produtoRapido = d.produtoRapido === true;
                        d.estoqueCompartilhadoId = textoBackup(d.estoqueCompartilhadoId, 128, '');
                        if (d.estoqueCompartilhadoId) {
                            d.controlarEstoque = false;
                            d.estoqueAtual = 0;
                            d.estoqueMinimo = 0;
                        } else {
                            d.controlarEstoque = d.controlarEstoque === true;
                            d.estoqueAtual = d.controlarEstoque ? Math.floor(numeroBackup(d.estoqueAtual) || 0) : 0;
                            d.estoqueMinimo = d.controlarEstoque ? Math.floor(numeroBackup(d.estoqueMinimo) || 0) : 0;
                            if (d.estoqueAtual < -1000000 || d.estoqueAtual > 1000000 || d.estoqueMinimo < 0 || d.estoqueMinimo > 1000000) erros.push('catalogo[' + indice + '] tem estoque fora do limite.');
                        }
                        d.criado = dataBackup(d.criado, agora);
                        d.autor = typeof d.autor === 'string' ? d.autor : autorAtual;
                        if (!textoValidoBackup(d.nome, 100, true) || d.descricao.length > 500 || ['produto','servico'].indexOf(d.tipo) === -1 || !numeroValidoBackup(d.preco) || typeof d.codigoBarras !== 'string' || d.codigoBarras.length !== 13 || d.descontosQuantidade.length > 10 || d.estoqueCompartilhadoId.length > 128 || d.estoqueCompartilhadoId.indexOf('/') !== -1 || d.estoqueCompartilhadoId === id) erros.push('catalogo[' + indice + '] está incompleto ou inválido.');
                    } else if (colecao === 'orcamentos') {
                        d.cliente = textoBackup(d.cliente, 100, 'Cliente restaurado');
                        d.total = numeroBackup(d.total != null ? d.total : d.valor);
                        d.subtotal = numeroBackup(d.subtotal);
                        if (!isFinite(d.subtotal)) d.subtotal = d.total;
                        d.descontoTotal = numeroBackup(d.descontoTotal);
                        if (!isFinite(d.descontoTotal)) d.descontoTotal = Math.max(0, d.subtotal - d.total);
                        if (!Array.isArray(d.itens) || !d.itens.length) d.itens = [{ nome: 'Item do orçamento', quantidade: 1, preco: d.total }];
                        d.itens = d.itens.slice(0, 100);
                        d.data = dataBackup(d.data || d.criado, agora);
                        d.validade = typeof d.validade === 'string' ? d.validade : '';
                        d.obs = textoBackup(d.obs, 500, '');
                        d.status = ['aberto','aprovado','recusado'].indexOf(d.status) !== -1 ? d.status : 'aberto';
                        d.autor = typeof d.autor === 'string' ? d.autor : autorAtual;
                        if (!textoValidoBackup(d.cliente, 100, true) || !Array.isArray(d.itens) || !d.itens.length || d.itens.length > 100 || !numeroValidoBackup(d.subtotal, true) || !numeroValidoBackup(d.descontoTotal, true) || !numeroValidoBackup(d.total, true) || d.obs.length > 500 || typeof d.data !== 'string') erros.push('orcamentos[' + indice + '] está incompleto ou inválido.');
                    } else if (colecao === 'movimentacoesEstoque') {
                        var deltaMov = numeroBackup(d.delta);
                        var saldoMov = numeroBackup(d.saldoConhecidoAntes);
                        d = {
                            catalogoId: textoBackup(d.catalogoId, 128, ''),
                            itemNome: textoBackup(d.itemNome, 100, ''),
                            delta: deltaMov,
                            saldoConhecidoAntes: saldoMov,
                            origem: textoBackup(d.origem, 50, ''),
                            referenciaId: textoBackup(d.referenciaId, 128, ''),
                            descricao: textoBackup(d.descricao, 300, ''),
                            autor: typeof d.autor === 'string' ? d.autor.slice(0, 200) : autorAtual,
                            criado: typeof d.criado === 'string' ? d.criado : ''
                        };
                        if (!d.catalogoId || d.catalogoId.indexOf('/') !== -1 || !textoValidoBackup(d.itemNome, 100, true) ||
                            !Number.isInteger(d.delta) || d.delta === 0 || Math.abs(d.delta) > 2000000 ||
                            !Number.isInteger(d.saldoConhecidoAntes) || Math.abs(d.saldoConhecidoAntes) > 1000000 ||
                            ORIGENS_MOVIMENTACAO_ESTOQUE.indexOf(d.origem) === -1 ||
                            d.referenciaId.indexOf('/') !== -1 || !d.criado || isNaN(new Date(d.criado))) {
                            erros.push('movimentacoesEstoque[' + indice + '] está incompleta ou inválida.');
                        }
                    } else if (colecao === 'metas') {
                        var mesMeta = typeof d.mes === 'string' && /^\d{4}-\d{2}$/.test(d.mes) ? d.mes : (/^\d{4}-\d{2}$/.test(id) ? id : '');
                        d = {
                            mes: mesMeta,
                            metaEntradas: Math.max(0, numeroBackup(d.metaEntradas) || 0),
                            metaLucro: Math.max(0, numeroBackup(d.metaLucro) || 0),
                            atualizadoEm: dataBackup(d.atualizadoEm, agora),
                            autor: typeof d.autor === 'string' ? d.autor.slice(0, 200) : autorAtual
                        };
                        if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(d.mes) || !numeroValidoBackup(d.metaEntradas, true) || !numeroValidoBackup(d.metaLucro, true)) erros.push('metas[' + indice + '] está incompleta ou inválida.');
                    } else if (colecao === 'auditoria') {
                        d = {
                            acao: textoBackup(d.acao, 50, ''),
                            colecao: textoBackup(d.colecao, 50, ''),
                            registroId: textoBackup(d.registroId, 128, ''),
                            descricao: textoBackup(d.descricao, 300, 'Evento de auditoria'),
                            autor: typeof d.autor === 'string' ? d.autor.slice(0, 200) : autorAtual,
                            criado: dataBackup(d.criado, agora)
                        };
                        if (['exclusao','restauracao-lixeira','exclusao-definitiva','meta','restauracao-backup','fechamento-caixa'].indexOf(d.acao) === -1 || !textoValidoBackup(d.descricao, 300, true)) erros.push('auditoria[' + indice + '] está incompleta ou inválida.');
                    } else if (colecao === 'lixeira') {
                        var dadosLixeira = d.dados && typeof d.dados === 'object' && !Array.isArray(d.dados) ? JSON.parse(JSON.stringify(d.dados)) : null;
                        if (dadosLixeira) delete dadosLixeira.id;
                        d = {
                            colecaoOriginal: textoBackup(d.colecaoOriginal, 50, ''),
                            idOriginal: textoBackup(d.idOriginal, 128, ''),
                            descricao: textoBackup(d.descricao, 300, 'Registro excluído'),
                            dados: dadosLixeira || {},
                            excluidoEm: dataBackup(d.excluidoEm, agora),
                            autor: typeof d.autor === 'string' ? d.autor.slice(0, 200) : autorAtual
                        };
                        var colecoesLixeiraBackup = ['vendas','saidas','produtos','pedidos','contas','fechamentos','clientes','fornecedores','compras','catalogo','orcamentos'];
                        if (colecoesLixeiraBackup.indexOf(d.colecaoOriginal) === -1 || !d.idOriginal || d.idOriginal.indexOf('/') !== -1 || !dadosLixeira || JSON.stringify(d.dados).length > 900000) erros.push('lixeira[' + indice + '] está incompleta ou inválida.');
                    }
                    return { id: id, dados: d };
                }).filter(Boolean);
            });
            return { dados: resultado, erros: erros };
        }
        function previsualizarBackup(input) {
            var arquivo = input.files && input.files[0];
            var previa = document.getElementById('previaBackup');
            var botao = document.getElementById('btnRestaurarBackup');
            backupParaRestaurar = null;
            backupParaRestaurarAntigo = false;
            botao.disabled = true;
            if (!arquivo) { previa.classList.add('hidden-app'); previa.innerHTML = ''; return; }
            arquivo.text().then(function (texto) {
                var bruto;
                try { bruto = JSON.parse(texto); } catch (e) { throw new Error('O arquivo não é um JSON válido.'); }
                // Integridade primeiro, sobre o JSON bruto, antes de normalizar.
                return verificarIntegridadeBackup(bruto).then(function (integridade) {
                    var validacao = validarERegularizarBackup(bruto);
                    previa.classList.remove('hidden-app');
                    if (validacao.erros.length) {
                        previa.innerHTML = '<div class="font-black" style="color:#dc2626">Arquivo recusado</div>' +
                            validacao.erros.slice(0, 8).map(function (erro) { return '<div>• ' + escapeHtml(erro) + '</div>'; }).join('') +
                            (validacao.erros.length > 8 ? '<div>• E mais ' + (validacao.erros.length - 8) + ' problema(s).</div>' : '');
                        return;
                    }
                    backupParaRestaurar = validacao.dados;
                    backupParaRestaurarAntigo = !!integridade.antigo;
                    var contagens = {};
                    COLECOES_BACKUP.forEach(function (c) { contagens[c] = backupParaRestaurar[c].length; });
                    previa.innerHTML = '<div class="font-black">Prévia do backup</div>' +
                        '<div>Arquivo: ' + escapeHtml(arquivo.name) + '</div>' +
                        (backupParaRestaurar.exportadoEm ? '<div>Exportado em: ' + escapeHtml(dataCSV(backupParaRestaurar.exportadoEm)) + '</div>' : '') +
                        (integridade.temIntegridade
                            ? '<div class="font-bold">✅ Integridade conferida (SHA-256): o arquivo não foi alterado desde que foi gerado.</div>'
                            : '<div class="font-bold" style="color:#b45309">⚠️ Backup antigo, sem conferência de integridade. Confira a data e as quantidades antes de restaurar.</div>') +
                        '<div>' + escapeHtml(resumoBackup(contagens)) + '.</div>' +
                        '<div class="font-bold">Ao confirmar, esses dados substituem os atuais. Um backup de segurança dos dados atuais será baixado antes.</div>';
                    botao.disabled = false;
                });
            }).catch(function (err) {
                backupParaRestaurar = null;
                backupParaRestaurarAntigo = false;
                botao.disabled = true;
                previa.classList.remove('hidden-app');
                previa.innerHTML = '<div class="font-black" style="color:#dc2626">Arquivo recusado</div><div>' + escapeHtml(err.message) + '</div>';
            });
        }
        function executarOperacoesBackup(operacoes) {
            var fila = Promise.resolve();
            for (var i = 0; i < operacoes.length; i += 400) {
                (function (lote) {
                    fila = fila.then(function () {
                        var batch = db.batch();
                        lote.forEach(function (op) {
                            var ref = db.collection(op.colecao).doc(op.id);
                            if (op.tipo === 'delete') batch.delete(ref);
                            else batch.set(ref, op.dados);
                        });
                        return batch.commit();
                    });
                })(operacoes.slice(i, i + 400));
            }
            return fila;
        }
        // Ordem segura da restauração: primeiro grava/atualiza tudo que está no
        // backup; só depois apaga os registros atuais que não existem nele.
        // Se falhar no meio, o banco não fica vazio (pode ficar uma mistura
        // parcial, recuperável pelo backup de segurança baixado antes).
        function operacoesRestauracaoBackup(atuais, backup) {
            var gravacoes = [];
            var exclusoes = [];
            COLECOES_BACKUP.forEach(function (colecao) {
                var idsBackup = {};
                (backup[colecao] || []).forEach(function (doc) {
                    idsBackup[doc.id] = true;
                    gravacoes.push({ tipo: 'set', colecao: colecao, id: doc.id, dados: doc.dados });
                });
                (atuais[colecao] || []).forEach(function (doc) {
                    if (!idsBackup[doc.id]) exclusoes.push({ tipo: 'delete', colecao: colecao, id: doc.id });
                });
            });
            return { gravacoes: gravacoes, exclusoes: exclusoes };
        }
        function restaurarBackup(btn) {
            if (!backupParaRestaurar) { alert('Escolha um backup válido primeiro.'); return; }
            var contagens = {};
            COLECOES_BACKUP.forEach(function (c) { contagens[c] = backupParaRestaurar[c].length; });
            var avisoAntigo = backupParaRestaurarAntigo ? '\n\n⚠️ Este é um backup antigo, sem conferência de integridade.' : '';
            if (!confirm('Restaurar este backup e substituir TODOS os dados atuais?\n\n' + resumoBackup(contagens) + '.' + avisoAntigo + '\n\nAntes, o app baixará um backup de segurança dos dados atuais.')) return;
            if (btn) { btn.disabled = true; btn.textContent = 'Restaurando...'; }
            var backupSegurancaBaixado = false;
            var avisoRegistroSeguranca = '';
            var avisoIntegridadeSeguranca = '';
            gerarBackupArquivo('antes-restaurar', 'backup-antes-restaurar').then(function (seguranca) {
                backupSegurancaBaixado = true;
                if (!seguranca.comIntegridade) avisoIntegridadeSeguranca = '\n\nAtenção: o backup de segurança saiu sem conferência de integridade, porque o aparelho não conseguiu calculá-la.';
                if (!seguranca.registroOk) avisoRegistroSeguranca = '\n\nO backup de segurança baixou, mas o lembrete do último backup não foi atualizado.';
                return seguranca.dados;
            }).then(function (atuais) {
                var operacoes = operacoesRestauracaoBackup(atuais, backupParaRestaurar);
                return executarOperacoesBackup(operacoes.gravacoes).then(function () {
                    return executarOperacoesBackup(operacoes.exclusoes);
                });
            }).then(function () {
                return registrarAuditoria('restauracao-backup', 'backup', '', 'Backup restaurado: ' + resumoBackup(contagens))
                    .catch(function (err) { console.warn('Auditoria da restauração não registrada:', err); });
            }).then(function () {
                alert('Backup restaurado com sucesso: ' + resumoBackup(contagens) + '.' + avisoIntegridadeSeguranca + avisoRegistroSeguranca);
                backupParaRestaurar = null;
                backupParaRestaurarAntigo = false;
                document.getElementById('arquivoBackup').value = '';
                document.getElementById('previaBackup').classList.add('hidden-app');
                document.getElementById('previaBackup').innerHTML = '';
            }).catch(function (err) {
                if (!backupSegurancaBaixado) {
                    alert('Restauração cancelada antes de alterar os dados: ' + err.message);
                } else {
                    alert('Erro ao restaurar o backup: ' + err.message + '\n\nA restauração pode ter ficado parcial, com uma mistura dos dados atuais e do backup escolhido. O backup de segurança dos dados anteriores foi baixado antes da tentativa; guarde esse arquivo.' + avisoIntegridadeSeguranca + avisoRegistroSeguranca);
                }
            }).finally(function () {
                if (btn) { btn.disabled = !backupParaRestaurar; btn.innerHTML = '<i class="fa-solid fa-cloud-arrow-up"></i> Restaurar backup escolhido'; }
            });
        }
        function metadeCentavos(totalCentavos) {
            return Math.round(totalCentavos / 2);
        }
        function nomeMesPainel(mes) {
            var p = String(mes || '').split('-').map(Number);
            if (!p[0] || !p[1]) return 'Mês consultado';
            var texto = new Date(p[0], p[1] - 1, 1).toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' });
            return texto.charAt(0).toUpperCase() + texto.slice(1);
        }
        function fecharPainelMes() {
            var painel = document.getElementById('painelMes');
            if (painel) painel.classList.add('hidden-app');
            document.body.style.overflow = '';
        }
        function metricaPainel(rotulo, valor, detalhe, cor) {
            return '<div class="painel-mes-metrica">' +
                '<div class="text-[10px] font-black uppercase tracking-wider text-subtle">' + escapeHtml(rotulo) + '</div>' +
                '<div class="text-base sm:text-xl font-black font-mono break-words mt-1"' + (cor ? ' style="color:' + cor + '"' : '') + '>' + formatarReais(valor) + '</div>' +
                '<div class="text-[11px] text-subtle mt-1">' + escapeHtml(detalhe) + '</div></div>';
        }
        function renderPainelMes(mes, comparacao, erroGrafico) {
            var entradas = entradasRecebidasMes(mes);
            var ent = entradas.reduce(function (acc, e) { return acc + e.valorCent; }, 0);
            var sai = somaCent(saidasMes);
            var lucro = metadeCentavos(ent);
            var reposicao = ent - lucro;
            var saldo = ent - sai;

            document.getElementById('painelMesTitulo').textContent = 'Planilha de ' + nomeMesPainel(mes).toLowerCase();
            document.getElementById('painelMesSubtitulo').textContent = entradas.length + ' entrada(s) recebida(s) · ' + saidasMes.length + ' saída(s) · fiado só entra quando a parcela é paga';
            document.getElementById('painelMesResumo').innerHTML =
                metricaPainel('Entradas', ent, 'Total recebido no mês') +
                metricaPainel('Caixa de reposição', reposicao, '50% do recebido', '#4A74A7') +
                metricaPainel('Lucro', lucro, '50% do recebido', '#C724B1') +
                metricaPainel('Saídas', sai, 'Total de saídas', '#dc2626') +
                metricaPainel('Saldo do mês', saldo, 'Entradas − saídas', saldo < 0 ? '#dc2626' : '#16a34a');

            var todos = [];
            entradas.forEach(function (e) { todos.push({ tipo: e.tipo, data: e.data, obs: e.obs, cliente: e.cliente || '', detalhe: e.detalhe, forma: e.forma || '', valor: e.valorCent }); });
            saidasMes.forEach(function (s) { todos.push({ tipo: 'Saída', data: s.data, obs: s.obs, cliente: '', detalhe: nomeCategoria(s.categoria), forma: s.forma === 'dinheiro' ? 'Dinheiro do caixa' : 'Pix / Cartão / Conta', valor: -toCentavos(s.valor) }); });
            todos.sort(function (a, b) { return new Date(a.data) - new Date(b.data); });

            document.getElementById('painelMesTabela').innerHTML = todos.length === 0
                ? '<tr><td colspan="7" class="text-center text-subtle italic py-8">Nenhum lançamento neste mês.</td></tr>'
                : todos.map(function (r) {
                    return '<tr>' +
                        '<td class="whitespace-nowrap">' + escapeHtml(dataCSV(r.data)) + '</td>' +
                        '<td class="font-bold">' + escapeHtml(r.tipo) + '</td>' +
                        '<td>' + escapeHtml(r.obs || '') + '</td>' +
                        '<td>' + escapeHtml(r.cliente || '—') + '</td>' +
                        '<td>' + escapeHtml(r.detalhe || '—') + '</td>' +
                        '<td>' + escapeHtml(r.forma || '—') + '</td>' +
                        '<td style="color:' + (r.valor < 0 ? '#dc2626' : '#16a34a') + '">' + formatarReais(r.valor) + '</td>' +
                        '</tr>';
                }).join('');

            function linhaTotal(rotulo, valor, cor) {
                return '<tr><td colspan="6">' + escapeHtml(rotulo) + '</td><td' + (cor ? ' style="color:' + cor + '"' : '') + '>' + formatarReais(valor) + '</td></tr>';
            }
            document.getElementById('painelMesTotais').innerHTML =
                linhaTotal('Total de entradas', ent, '#16a34a') +
                linhaTotal('Total de saídas', -sai, '#dc2626') +
                linhaTotal('Caixa de reposição (50% do recebido)', reposicao, '#4A74A7') +
                linhaTotal('Lucro do mês (50% do recebido)', lucro, '#C724B1') +
                linhaTotal('Saldo do mês (entradas − saídas)', saldo, saldo < 0 ? '#dc2626' : '#16a34a');

            var grafico = document.getElementById('painelMesGrafico');
            if (erroGrafico) {
                grafico.innerHTML = '<div class="w-full grid place-items-center text-center text-xs font-bold text-subtle px-4">Não foi possível carregar a comparação agora.<br>' + escapeHtml(erroGrafico) + '</div>';
                return;
            }
            if (!comparacao) {
                grafico.innerHTML = '<div class="w-full grid place-items-center text-center text-xs font-bold text-subtle">Carregando comparação dos meses...</div>';
                return;
            }
            var maximo = 0;
            comparacao.forEach(function (m) { maximo = Math.max(maximo, m.entradas, m.lucro, m.saidas); });
            function altura(valor) { return maximo > 0 ? Math.max(2, Math.round(valor / maximo * 100)) : 2; }
            grafico.innerHTML = comparacao.map(function (m) {
                var p = m.mes.split('-').map(Number);
                var rotulo = new Date(p[0], p[1] - 1, 1).toLocaleDateString('pt-BR', { month: 'short' }).replace('.', '') + '/' + String(p[0]).slice(2);
                return '<div class="painel-mes-coluna' + (m.mes === mes ? ' selecionado' : '') + '">' +
                    '<div class="painel-mes-barras">' +
                        '<div class="painel-mes-barra entradas" style="height:' + altura(m.entradas) + '%" title="Entradas de ' + escapeHtml(nomeMesPainel(m.mes)) + ': ' + formatarReais(m.entradas) + '"></div>' +
                        '<div class="painel-mes-barra lucro" style="height:' + altura(m.lucro) + '%" title="Lucro (50%) de ' + escapeHtml(nomeMesPainel(m.mes)) + ': ' + formatarReais(m.lucro) + '"></div>' +
                        '<div class="painel-mes-barra saidas" style="height:' + altura(m.saidas) + '%" title="Saídas de ' + escapeHtml(nomeMesPainel(m.mes)) + ': ' + formatarReais(m.saidas) + '"></div>' +
                    '</div>' +
                    '<div class="painel-mes-rotulo">' + escapeHtml(rotulo) + (m.mes === mes ? '<br><span style="color:#C724B1">consultado</span>' : '') + '</div>' +
                    '</div>';
            }).join('');
        }
        function abrirPainelMes() {
            var mes = mesSelecionado() || (new Date().getFullYear() + '-' + pad(new Date().getMonth() + 1));
            var painel = document.getElementById('painelMes');
            renderPainelMes(mes, null, '');
            painel.classList.remove('hidden-app');
            document.body.style.overflow = 'hidden';
            document.getElementById('btnFecharPainelMes').focus();

            var p = mes.split('-').map(Number);
            var inicioData = new Date(p[0], p[1] - 12, 1);
            var fimData = new Date(p[0], p[1], 1);
            var meses = [];
            var porMes = {};
            for (var i = 0; i < 12; i++) {
                var d = new Date(inicioData.getFullYear(), inicioData.getMonth() + i, 1);
                var chave = d.getFullYear() + '-' + pad(d.getMonth() + 1);
                var item = { mes: chave, entradas: 0, saidas: 0, lucro: 0 };
                meses.push(item);
                porMes[chave] = item;
            }
            function somarSnapshot(snap, campo, somenteNaoFiado) {
                snap.forEach(function (doc) {
                    var dados = doc.data();
                    if (somenteNaoFiado && dados.pagamento === 'fiado') return;
                    var data = new Date(dados.data);
                    if (isNaN(data)) return;
                    var chave = data.getFullYear() + '-' + pad(data.getMonth() + 1);
                    if (porMes[chave]) porMes[chave][campo] += toCentavos(dados.valor);
                });
            }
            Promise.all([
                db.collection('vendas').where('data', '>=', inicioData.toISOString()).where('data', '<', fimData.toISOString()).get(),
                db.collection('saidas').where('data', '>=', inicioData.toISOString()).where('data', '<', fimData.toISOString()).get(),
                db.collection('vendas').where('pagamento', '==', 'fiado').get()
            ]).then(function (snaps) {
                somarSnapshot(snaps[0], 'entradas', true);
                somarSnapshot(snaps[1], 'saidas', false);
                snaps[2].forEach(function (doc) {
                    var dados = doc.data();
                    pagamentosFiado(dados).forEach(function (p) {
                        var chave = chaveMesDeData(p.data);
                        if (porMes[chave]) porMes[chave].entradas += toCentavos(p.valor);
                    });
                });
                meses.forEach(function (m) { m.lucro = metadeCentavos(m.entradas); });
                if (!painel.classList.contains('hidden-app') && mesSelecionado() === mes) renderPainelMes(mes, meses, '');
            }).catch(function (err) {
                if (!painel.classList.contains('hidden-app') && mesSelecionado() === mes) renderPainelMes(mes, null, err.message || 'Tente novamente.');
            });
        }

        function renderMes() {
            const mesAtual = mesSelecionado();
            const ent = totalRecebidoMesCent(mesAtual);
            const sai = somaCent(saidasMes);
            document.getElementById('mesEnt').textContent = formatarReais(ent);
            document.getElementById('mesSai').textContent = formatarReais(sai);
            corSaldo('mesLuc', metadeCentavos(ent));

            const porPag = {};
            entradasRecebidasMes(mesAtual).forEach(function (e) {
                const k = e.pagamento || 'outro';
                porPag[k] = (porPag[k] || 0) + e.valorCent;
            });
            const chaves = Object.keys(porPag);
            document.getElementById('resumoPagamento').innerHTML = chaves.length === 0
                ? '<span class="text-subtle font-medium">Nenhuma entrada recebida neste mês.</span>'
                : chaves.map(function (k) {
                    const nome = k === 'outro' ? 'Sem forma' : nomePagamento(k);
                    return '<span class="input-bg border rounded-lg px-2.5 py-1">' + escapeHtml(nome) + ': <span class="font-mono">' + formatarReais(porPag[k]) + '</span></span>';
                }).join('');

            renderEntradas();
            renderSaidas();
            renderMeta();
        }

        // Histórico em lista (cabe no celular, sem rolagem lateral)
        function itemLista(cls, titulo, detalhe, valorHtml, id, editCls, botoesExtras) {
            var btnEditar = editCls ? '<button type="button" data-id="' + escapeHtml(id) + '" class="' + editCls + ' no-print text-subtle hover:text-blue-600 p-2" title="Editar" aria-label="Editar"><i class="fa-solid fa-pen"></i></button>' : '';
            return '<div class="lista-item-card flex flex-col gap-2 py-3 border-b border-subtle sm:flex-row sm:items-center sm:gap-3">' +
                '<div class="lista-item-texto min-w-0 w-full flex-1">' +
                    '<div class="font-semibold text-sm break-words">' + titulo + '</div>' +
                    '<div class="text-[11px] text-subtle font-mono mt-0.5 break-words">' + detalhe + '</div>' +
                '</div>' +
                '<div class="lista-item-acoes flex w-full min-w-0 max-w-full flex-wrap items-center justify-between gap-2 sm:w-auto sm:justify-end">' +
                '<div class="font-mono font-bold text-sm whitespace-nowrap shrink-0">' + valorHtml + '</div>' +
                '<div class="lista-item-botoes flex min-w-0 max-w-full flex-1 flex-wrap items-center justify-end gap-1">' + (botoesExtras || '') + btnEditar +
                '<button type="button" data-id="' + escapeHtml(id) + '" class="' + cls + ' no-print text-subtle hover:text-red-500 p-2 -mr-2" title="Excluir" aria-label="Excluir"><i class="fa-solid fa-trash-can"></i></button>' +
                '</div></div></div>';
        }

        var buscaVendasTxt = '', buscaSaidasTxt = '', buscaFiadosTxt = '', buscaPedidosTxt = '';
        function contemBusca(texto, termo) { return !termo || String(texto || '').toLowerCase().indexOf(String(termo).toLowerCase()) !== -1; }
        function renderEntradas() {
            const alvo = document.getElementById('listaVendas');
            let lista = vendasMes.slice().sort(function (a, b) { return new Date(b.data) - new Date(a.data); });
            var termoBusca = buscaVendasTxt.trim().toLowerCase();
            if (termoBusca) { lista = lista.filter(function (v) { return contemBusca((v.obs || '') + ' ' + (v.cliente || ''), termoBusca); }); }
            document.getElementById('qtdVendas').textContent = lista.length + ' registo(s)';

            if (lista.length === 0) {
                alvo.innerHTML = '<div class="py-8 text-center text-subtle text-xs italic">' + (termoBusca ? 'Nenhuma venda encontrada para essa busca.' : 'Nenhuma entrada registada neste mês.') + '</div>';
                return;
            }

            alvo.innerHTML = lista.map(function (v) {
                var detalheFiado = v.pagamento === 'fiado'
                    ? ' · ' + escapeHtml(v.cliente || 'Sem cliente') + ' · ' + parcelasPagasFiado(v) + '/' + parcelasTotalFiado(v) + ' parcela(s) paga(s)' + (saldoFiadoCent(v) > 0 ? ' · falta ' + formatarReais(saldoFiadoCent(v)) : ' · quitado')
                    : '';
                var botoesRecibo = '<button type="button" data-id="' + escapeHtml(v.id) + '" class="btn-venda-recibo no-print input-bg border text-xs font-bold px-2.5 py-1.5 rounded-lg" title="Imprimir recibo"><i class="fa-solid fa-receipt"></i> Recibo</button>' +
                    linkWhatsAppRecibo(v.cliente, textoReciboVenda(v));
                return itemLista('btn-excluir',
                    escapeHtml(v.obs),
                    formatarDataHora(v.data) + ' · ' + escapeHtml(nomePagamento(v.pagamento)) + detalheFiado,
                    '<span class="accent-text">' + formatarReais(toCentavos(v.valor)) + '</span>',
                    v.id, 'btn-editar-venda', botoesRecibo);
            }).join('');
        }

        function renderSaidas() {
            const alvo = document.getElementById('listaSaidas');
            let lista = saidasMes.slice().sort(function (a, b) { return new Date(b.data) - new Date(a.data); });
            var termoBuscaS = buscaSaidasTxt.trim().toLowerCase();
            if (termoBuscaS) { lista = lista.filter(function (s) { return contemBusca((s.obs || '') + ' ' + nomeCategoria(s.categoria), termoBuscaS); }); }
            document.getElementById('qtdSaidas').textContent = lista.length + ' registo(s)';

            const porCat = {};
            lista.forEach(function (s) {
                const k = s.categoria || 'outros';
                porCat[k] = (porCat[k] || 0) + toCentavos(s.valor);
            });
            document.getElementById('resumoCategorias').innerHTML = Object.keys(porCat).map(function (k) {
                return '<span class="input-bg border rounded-lg px-2.5 py-1">' + escapeHtml(nomeCategoria(k)) + ': <span class="font-mono">' + formatarReais(porCat[k]) + '</span></span>';
            }).join('');

            if (lista.length === 0) {
                alvo.innerHTML = '<div class="py-8 text-center text-subtle text-xs italic">' + (termoBuscaS ? 'Nenhuma saída encontrada para essa busca.' : 'Nenhuma saída registada neste mês.') + '</div>';
                return;
            }

            alvo.innerHTML = lista.map(function (s) {
                return itemLista('btn-excluir-saida',
                    escapeHtml(s.obs),
                    formatarDataHora(s.data) + ' · ' + escapeHtml(nomeCategoria(s.categoria)) + ' · ' + (s.forma === 'dinheiro' ? 'do caixa' : 'Pix/Cartão/Conta'),
                    '<span style="color:#dc2626">- ' + formatarReais(toCentavos(s.valor)) + '</span>',
                    s.id, 'btn-editar-saida');
            }).join('');
        }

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
            var f = fechamentoDoDia(diaCaixa);
            el.textContent = f ? '✓ Fechamento deste dia já salvo em ' + formatarDataHora(f.fechadoEm) + '. Salvar de novo atualiza.' : 'Este dia ainda não foi fechado.';
        }
        function salvarFechamentoCaixa() {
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
            document.getElementById('resumoFechamentos').textContent = lista.length + ' fechamento(s)';
            listaEl.innerHTML = lista.length === 0
                ? '<div class="py-8 text-center text-subtle text-xs italic">Nenhum fechamento salvo ainda.</div>'
                : lista.map(function (f) {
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
                }).join('');
        }

        // ---------- CLIQUES (botões criados dinamicamente) ----------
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
        function removerItemBalcao(chave) {
            itensBalcao = itensBalcao.filter(function (l) { return chaveItemBalcao(l.origem, l.id) !== chave; });
            renderBalcao();
        }
        function limparBalcao() {
            if (itensBalcao.length && !confirm('Limpar o carrinho do balcão?')) return;
            itensBalcao = [];
            var recebido = document.getElementById('balcaoRecebido');
            if (recebido) recebido.value = '';
            renderBalcao();
        }
        function selecionarPagamentoBalcao(id) {
            pagamentoBalcao = id;
            renderBalcao();
        }
        function renderBalcao() {
            var grade = document.getElementById('gradeBalcao');
            if (!grade) return;
            var buscaEl = document.getElementById('buscaBalcao');
            var termo = normalizarBusca(buscaEl ? buscaEl.value : '');
            var digitos = String(buscaEl ? buscaEl.value : '').replace(/\D/g, '');
            var disponiveis = listaItensBalcaoDisponiveis().filter(function (p) {
                if (!termo) return true;
                return normalizarBusca(p.nome).indexOf(termo) !== -1 ||
                    normalizarBusca(p.descricao).indexOf(termo) !== -1 ||
                    (digitos && String(p.codigoBarras || '').indexOf(digitos) !== -1);
            });
            var exibidos = disponiveis.slice(0, 60);
            var qtdNoCarrinho = {};
            itensBalcao.forEach(function (l) { qtdNoCarrinho[chaveItemBalcao(l.origem, l.id)] = l.quantidade; });
            grade.innerHTML = exibidos.length === 0
                ? '<div class="col-span-2 sm:col-span-3 py-6 text-center text-subtle text-xs italic">Nenhum item encontrado. Cadastre no Catálogo ou ajuste a busca.</div>'
                : exibidos.map(function (p) {
                    var noCarrinho = qtdNoCarrinho[chaveItemBalcao(p.origemBalcao, p.id)] || 0;
                    return '<button type="button" data-id="' + escapeHtml(p.id) + '" data-origem="' + p.origemBalcao + '" class="btn-balcao-add balcao-item-card input-bg border rounded-xl px-3 py-3 text-left active:scale-95 transition-transform min-w-0">' +
                        '<div class="text-sm font-bold leading-tight break-words">' + escapeHtml(p.nome || '') + (p.origemBalcao === 'legado' ? ' <span class="text-[10px] text-subtle">(antigo)</span>' : '') + '</div>' +
                        '<div class="text-xs font-mono font-bold accent-text mt-0.5 break-words">' + formatarReais(toCentavos(p.preco)) + '</div>' +
                        (p.origemBalcao === 'catalogo' && usaEstoqueItem(p) ? '<div class="text-[11px] font-bold mt-0.5 break-words">' + escapeHtml(textoEstoqueItem(p)) + '</div>' : '') +
                        (p.origemBalcao === 'catalogo' && descontosDoItem(p).length ? '<div class="text-[11px] text-subtle mt-0.5 break-words">' + escapeHtml(textoDescontos(p)) + '</div>' : '') +
                        (noCarrinho ? '<div class="text-[11px] font-black mt-1">No carrinho: ' + noCarrinho + '</div>' : '') +
                        '</button>';
                }).join('');
            var aviso = document.getElementById('avisoBalcaoItens');
            if (aviso) aviso.textContent = disponiveis.length > exibidos.length
                ? 'Mostrando ' + exibidos.length + ' de ' + disponiveis.length + ' itens. Use a busca para encontrar os outros.'
                : disponiveis.length + ' item(ns) disponível(is).';
            var linhas = linhasBalcaoResolvidas();
            var lista = document.getElementById('listaBalcaoItens');
            lista.innerHTML = linhas.length === 0
                ? '<div class="py-6 text-center text-subtle text-xs italic">Carrinho vazio. Toque num item acima para adicionar.</div>'
                : linhas.map(function (linha) {
                    if (!linha.item) {
                        return '<div class="flex flex-wrap items-center justify-between gap-2 py-2 border-b border-subtle min-w-0">' +
                            '<div class="text-sm font-bold break-words">Item removido do catálogo</div>' +
                            '<button type="button" data-chave="' + escapeHtml(linha.chave) + '" class="btn-balcao-remover input-bg border text-xs font-bold px-3 py-2 rounded-xl">Remover</button></div>';
                    }
                    return '<div class="py-2 border-b border-subtle min-w-0">' +
                        '<div class="flex flex-wrap items-baseline justify-between gap-2 min-w-0">' +
                        '<div class="min-w-0 flex-1"><div class="text-sm font-bold break-words">' + escapeHtml(linha.item.nome || '') + '</div>' +
                        '<div class="text-[11px] text-subtle break-words">' + formatarReais(linha.calc.unitario) + ' cada' +
                        (linha.calc.percentual > 0 ? ' · desconto de ' + Number(linha.calc.percentual).toLocaleString('pt-BR') + '% (-' + formatarReais(linha.calc.desconto) + ')' : '') +
                        (linha.origem === 'catalogo' && usaEstoqueItem(linha.item) ? ' · ' + escapeHtml(textoEstoqueItem(linha.item)) : '') + '</div></div>' +
                        '<div class="font-mono font-black break-words">' + formatarReais(linha.calc.total) + '</div></div>' +
                        '<div class="balcao-linha-acoes flex items-center gap-2 mt-2">' +
                        '<button type="button" data-chave="' + escapeHtml(linha.chave) + '" class="btn-balcao-menos input-bg border rounded-lg w-9 h-9 flex items-center justify-center" aria-label="Diminuir quantidade"><i class="fa-solid fa-minus"></i></button>' +
                        '<span class="font-mono font-bold w-10 text-center">' + linha.calc.quantidade + 'x</span>' +
                        '<button type="button" data-chave="' + escapeHtml(linha.chave) + '" class="btn-balcao-mais input-bg border rounded-lg w-9 h-9 flex items-center justify-center" aria-label="Aumentar quantidade"><i class="fa-solid fa-plus"></i></button>' +
                        '<button type="button" data-chave="' + escapeHtml(linha.chave) + '" class="btn-balcao-remover input-bg border text-xs font-bold px-3 py-2 rounded-xl" style="color:#dc2626"><i class="fa-solid fa-trash-can"></i> Remover</button>' +
                        '</div></div>';
                }).join('');
            document.getElementById('grupoPagamentoBalcao').innerHTML = FORMAS_PAGAMENTO.map(function (f) {
                var ativo = f.id === pagamentoBalcao;
                return '<button type="button" onclick="selecionarPagamentoBalcao(\'' + f.id + '\')" class="input-bg border rounded-xl px-3.5 py-2 text-xs font-bold flex items-center gap-2' + (ativo ? ' accent-bg text-white' : '') + '">' +
                    '<i class="fa-solid ' + f.icone + '"></i> ' + f.nome + '</button>';
            }).join('');
            renderBalcaoResumo();
        }
        function renderBalcaoResumo() {
            var totaisEl = document.getElementById('balcaoTotais');
            if (!totaisEl) return;
            var totais = totaisBalcao();
            totaisEl.innerHTML =
                '<div class="flex flex-wrap justify-between gap-2"><span class="text-subtle font-bold">Subtotal</span><span class="font-mono font-bold">' + formatarReais(totais.brutoCent) + '</span></div>' +
                (totais.descontoCent > 0 ? '<div class="flex flex-wrap justify-between gap-2"><span class="text-subtle font-bold">Descontos por quantidade</span><span class="font-mono font-bold">-' + formatarReais(totais.descontoCent) + '</span></div>' : '') +
                '<div class="flex flex-wrap justify-between gap-2 text-base"><span class="font-black">Total</span><span class="font-mono font-black">' + formatarReais(totais.totalCent) + '</span></div>';
            var campoParcelas = document.getElementById('balcaoCampoParcelas');
            if (campoParcelas) campoParcelas.classList.toggle('hidden-app', pagamentoBalcao !== 'fiado');
            var campoRecebido = document.getElementById('balcaoCampoRecebido');
            if (campoRecebido) campoRecebido.classList.toggle('hidden-app', pagamentoBalcao !== 'dinheiro');
            var trocoEl = document.getElementById('balcaoTroco');
            if (trocoEl) {
                var recebidoEl = document.getElementById('balcaoRecebido');
                var recebidoTxt = recebidoEl ? recebidoEl.value.trim() : '';
                if (pagamentoBalcao !== 'dinheiro' || !recebidoTxt) {
                    trocoEl.textContent = '';
                } else {
                    var recebido = parseValor(recebidoTxt);
                    if (!isFinite(recebido) || recebido < 0) {
                        trocoEl.textContent = 'Confira o valor recebido.';
                        trocoEl.style.color = '#dc2626';
                    } else {
                        var troco = trocoBalcaoCent(totais.totalCent, Math.round(recebido * 100));
                        trocoEl.textContent = troco >= 0 ? 'Troco: ' + formatarReais(troco) : 'Falta: ' + formatarReais(-troco);
                        trocoEl.style.color = troco >= 0 ? '#16a34a' : '#dc2626';
                    }
                }
            }
            var btn = document.getElementById('btnFinalizarBalcao');
            if (btn) btn.disabled = itensBalcao.length === 0 || totais.faltando > 0;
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
                document.getElementById('balcaoCliente').focus();
                return;
            }
            if (pagamentoBalcao === 'fiado' && (!isFinite(parcelas) || parcelas < 1 || parcelas > 60)) {
                alert('Informe as parcelas do fiado entre 1 e 60.');
                return;
            }
            var recebidoCent = null;
            if (pagamentoBalcao === 'dinheiro') {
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
            linhas.forEach(function (linha) {
                if (linha.calc.total > 0) {
                    var ref = db.collection('vendas').doc();
                    refsVendas.push(ref);
                    batch.set(ref, {
                        valor: linha.calc.total / 100,
                        obs: ((linha.calc.quantidade > 1 ? linha.calc.quantidade + 'x ' : '') + (linha.item.nome || '')).slice(0, 200),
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
            mostrarToast('✓ Balcão · ' + formatarReais(totalCent) + ' · ' + pagamentoNome +
                (troco !== null && troco > 0 ? ' · troco ' + formatarReais(troco) : ''), function () {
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
            renderBalcao();
        }

        // ---------- TEMAS ----------
        function atualizarCorBarrasSistema(cor) {
            const cores = { branco: '#DCEAF7', preto: '#130F40', marinho: '#081426', 'preto-puro': '#000000' };
            const corBarras = cores[cor] || cores.marinho;
            document.querySelectorAll('meta[name="theme-color"]').forEach(meta => meta.remove());
            const meta = document.createElement('meta');
            meta.setAttribute('name', 'theme-color');
            meta.setAttribute('content', corBarras);
            document.head.appendChild(meta);
            document.documentElement.style.backgroundColor = corBarras;
            const temaManifest = cores[cor] ? cor : 'marinho';
            const linkManifest = document.querySelector('link[rel="manifest"]');
            if (linkManifest) linkManifest.setAttribute('href', 'manifest-' + temaManifest + '.json');
            try {
                if (navigator.serviceWorker) {
                    const mensagem = { type: 'grafica-tema-barras', tema: temaManifest };
                    if (navigator.serviceWorker.controller) navigator.serviceWorker.controller.postMessage(mensagem);
                    navigator.serviceWorker.ready.then(registro => {
                        if (registro.active) registro.active.postMessage(mensagem);
                    }).catch(() => {});
                }
            } catch (e) {}
        }

        function aplicarBotoesDoFundo(cor) {
            const botoesPorFundo = { branco: 'azul', preto: 'rosa', marinho: 'azul', 'preto-puro': 'preto' };
            const corBotoes = botoesPorFundo[cor] || botoesPorFundo.marinho;
            document.body.classList.remove('theme-accent-azul', 'theme-accent-rosa', 'theme-accent-amarelo', 'theme-accent-vinho', 'theme-accent-branco', 'theme-accent-preto');
            document.body.classList.add('theme-accent-' + corBotoes);
        }

        function alterarFundo(cor) {
            document.body.classList.remove('theme-bg-branco', 'theme-bg-preto', 'theme-bg-marinho', 'theme-bg-preto-puro');
            document.body.classList.add('theme-bg-' + cor);
            aplicarBotoesDoFundo(cor);
            atualizarCorBarrasSistema(cor);
            try { localStorage.setItem('grafica_theme_bg', cor); } catch (e) {}
        }

        function aplicarAnimacoes(ativadas) {
            document.body.classList.toggle('sem-animacoes', !ativadas);
            const toggle = document.getElementById('toggleAnimacoes');
            if (toggle) toggle.checked = !!ativadas;
        }

        function alterarAnimacoes(ativadas) {
            aplicarAnimacoes(ativadas);
            try { localStorage.setItem('grafica_animacoes', ativadas ? '1' : '0'); } catch (e) {}
            mostrarToast(ativadas ? 'Animações ativadas.' : 'Animações desativadas.');
        }

        let medicaoTaxaAtualizacaoId = null;

        function pararMedicaoTaxaAtualizacao() {
            if (medicaoTaxaAtualizacaoId !== null) cancelAnimationFrame(medicaoTaxaAtualizacaoId);
            medicaoTaxaAtualizacaoId = null;
        }

        function iniciarMedicaoTaxaAtualizacao() {
            pararMedicaoTaxaAtualizacao();
            const valor = document.getElementById('taxaAtualizacaoValor');
            const detalhe = document.getElementById('taxaAtualizacaoDetalhe');
            if (!valor || !detalhe || document.hidden) return;
            valor.textContent = 'Medindo...';
            detalhe.textContent = 'Medindo a tela deste aparelho...';

            let ultimoQuadro = null;
            let ultimaAtualizacao = 0;
            const intervalos = [];
            const taxasComuns = [24, 30, 48, 50, 60, 72, 75, 90, 100, 120, 144, 165, 180, 240, 360];

            function quadro(agora) {
                if (abaAtual !== 'ajustes' || document.hidden) {
                    medicaoTaxaAtualizacaoId = null;
                    return;
                }
                if (ultimoQuadro !== null) {
                    const intervalo = agora - ultimoQuadro;
                    if (intervalo > 2 && intervalo < 100) {
                        intervalos.push(intervalo);
                        if (intervalos.length > 90) intervalos.shift();
                    }
                }
                ultimoQuadro = agora;

                if (intervalos.length >= 20 && agora - ultimaAtualizacao >= 500) {
                    const ordenados = intervalos.slice().sort(function (a, b) { return a - b; });
                    const meio = Math.floor(ordenados.length / 2);
                    const mediana = ordenados.length % 2
                        ? ordenados[meio]
                        : (ordenados[meio - 1] + ordenados[meio]) / 2;
                    let hz = 1000 / mediana;
                    for (let i = 0; i < taxasComuns.length; i++) {
                        if (Math.abs(hz - taxasComuns[i]) / taxasComuns[i] <= 0.025) {
                            hz = taxasComuns[i];
                            break;
                        }
                    }
                    valor.textContent = '≈ ' + Math.round(hz) + ' Hz';
                    detalhe.textContent = 'Medida agora neste aparelho. Pode variar com taxa adaptativa ou economia de bateria.';
                    ultimaAtualizacao = agora;
                }
                medicaoTaxaAtualizacaoId = requestAnimationFrame(quadro);
            }
            medicaoTaxaAtualizacaoId = requestAnimationFrame(quadro);
        }

        // ---------- CALCULADORAS: CUSTO E MARGEM REAL (Passo 39) ----------
        // Ferramenta local: não grava no Firestore nem altera vendas/pedidos.
        // Os tipos só ajustam rótulos/unidades; nenhum preço vem preenchido.
        const CALC_TIPOS = {
            impressao: { nome: 'Impressão', unidade: 'página', quantidade: 'Quantidade de páginas', dimensoes: 'Tamanho de cada página (opcional)', modo: 'unidade', medida: 'cm', folhaAberta: false },
            foto:      { nome: 'Foto', unidade: 'foto', quantidade: 'Quantidade de fotos', dimensoes: 'Tamanho de cada foto', modo: 'unidade', medida: 'cm', folhaAberta: false },
            banner:    { nome: 'Banner', unidade: 'banner', quantidade: 'Quantidade de banners', dimensoes: 'Tamanho de cada banner', modo: 'm2', medida: 'm', folhaAberta: false },
            adesivo:   { nome: 'Adesivo', unidade: 'adesivo', quantidade: 'Quantidade de adesivos', dimensoes: 'Tamanho de cada adesivo', modo: 'folha', medida: 'cm', folhaAberta: true },
            caneca:    { nome: 'Caneca', unidade: 'caneca', quantidade: 'Quantidade de canecas', dimensoes: 'Tamanho da arte (opcional)', modo: 'unidade', medida: 'cm', folhaAberta: false },
            camiseta:  { nome: 'Camiseta', unidade: 'camiseta', quantidade: 'Quantidade de camisetas', dimensoes: 'Tamanho da arte (opcional)', modo: 'unidade', medida: 'cm', folhaAberta: false },
            folha:     { nome: 'Aproveitamento de folha', unidade: 'peça', quantidade: 'Quantidade de peças', dimensoes: 'Tamanho de cada peça', modo: 'folha', medida: 'cm', folhaAberta: true }
        };
        const CALC_CAMPOS = ['calcTipo', 'calcQuantidade', 'calcLargura', 'calcAltura', 'calcUnidadeMedida',
            'calcModoMaterial', 'calcCustoMaterial', 'calcTempoMin', 'calcValorHora', 'calcOutrosCustos',
            'calcEntrega', 'calcFolhaLargura', 'calcFolhaAltura', 'calcEspacamento', 'calcMargem',
            'calcDesconto', 'calcTaxaCartao', 'calcPrecoFinal'];
        var calculadoraAtual = null;

        function calcNumero(id) {
            var el = document.getElementById(id);
            var n = el ? parseValor(el.value) : NaN;
            return isFinite(n) ? Math.max(0, n) : 0;
        }
        function calcReais(valor) { return formatarReais(Math.round((Number(valor) || 0) * 100)); }
        function calcPercentual(valor) {
            return (Number(valor) || 0).toLocaleString('pt-BR', { minimumFractionDigits: 0, maximumFractionDigits: 2 }) + '%';
        }
        function calcAreaTexto(areaM2) {
            if (!(areaM2 > 0)) return '';
            if (areaM2 < 0.01) return Math.round(areaM2 * 10000).toLocaleString('pt-BR') + ' cm²';
            return areaM2.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 4 }) + ' m²';
        }
        function tipoCalculadoraAtual() {
            var el = document.getElementById('calcTipo');
            return CALC_TIPOS[el && el.value] ? el.value : 'impressao';
        }

        function atualizarRotulosCalculadora() {
            var tipo = CALC_TIPOS[tipoCalculadoraAtual()];
            var modo = document.getElementById('calcModoMaterial').value;
            document.getElementById('calcQuantidadeLabel').textContent = tipo.quantidade;
            document.getElementById('calcDimensoesLabel').textContent = tipo.dimensoes;
            var rotuloCusto = 'Custo do material por ' + tipo.unidade + ' (R$)';
            var ajuda = 'Multiplicado pela quantidade.';
            if (modo === 'm2') { rotuloCusto = 'Custo do material por m² (R$)'; ajuda = 'Usa a área de cada ' + tipo.unidade + ' × quantidade.'; }
            if (modo === 'folha') { rotuloCusto = 'Custo de cada folha (R$)'; ajuda = 'Usa as folhas necessárias do aproveitamento abaixo.'; }
            document.getElementById('calcCustoMaterialLabel').textContent = rotuloCusto;
            document.getElementById('calcAjudaMaterial').textContent = ajuda;
        }

        function aplicarTipoCalculadora() {
            var tipo = CALC_TIPOS[tipoCalculadoraAtual()];
            document.getElementById('calcModoMaterial').value = tipo.modo;
            document.getElementById('calcUnidadeMedida').value = tipo.medida;
            document.getElementById('calcFolhaDetalhes').open = !!tipo.folhaAberta;
            atualizarCalculadora();
        }

        function salvarCalculadora() {
            try {
                var dados = {};
                CALC_CAMPOS.forEach(function (id) { dados[id] = document.getElementById(id).value; });
                dados.calcPermitirRotacao = document.getElementById('calcPermitirRotacao').checked;
                localStorage.setItem('grafica_calculadora', JSON.stringify(dados));
            } catch (e) {}
        }

        function inicializarCalculadora() {
            if (!document.getElementById('calcTipo')) return;
            try {
                var dados = JSON.parse(localStorage.getItem('grafica_calculadora') || 'null');
                if (dados) {
                    CALC_CAMPOS.forEach(function (id) {
                        if (dados[id] != null) document.getElementById(id).value = dados[id];
                    });
                    if (typeof dados.calcPermitirRotacao === 'boolean') {
                        document.getElementById('calcPermitirRotacao').checked = dados.calcPermitirRotacao;
                    }
                    document.getElementById('calcFolhaDetalhes').open = !!CALC_TIPOS[tipoCalculadoraAtual()].folhaAberta;
                }
            } catch (e) {}
            atualizarCalculadora();
        }

        function calcularAproveitamentoFolha(quantidade, pecaLarguraCm, pecaAlturaCm) {
            var folhaLargura = calcNumero('calcFolhaLargura');
            var folhaAltura = calcNumero('calcFolhaAltura');
            var espacamento = calcNumero('calcEspacamento');
            if (!(folhaLargura > 0 && folhaAltura > 0 && pecaLarguraCm > 0 && pecaAlturaCm > 0)) return null;
            function grade(larguraPeca, alturaPeca) {
                var colunas = Math.floor((folhaLargura + espacamento) / (larguraPeca + espacamento));
                var linhas = Math.floor((folhaAltura + espacamento) / (alturaPeca + espacamento));
                return { colunas: Math.max(0, colunas), linhas: Math.max(0, linhas), total: Math.max(0, colunas) * Math.max(0, linhas) };
            }
            var normal = grade(pecaLarguraCm, pecaAlturaCm);
            var melhor = normal;
            var girada = false;
            if (document.getElementById('calcPermitirRotacao').checked && pecaLarguraCm !== pecaAlturaCm) {
                var rotacionada = grade(pecaAlturaCm, pecaLarguraCm);
                if (rotacionada.total > normal.total) { melhor = rotacionada; girada = true; }
            }
            var aproveitamento = melhor.total > 0
                ? (melhor.total * pecaLarguraCm * pecaAlturaCm) / (folhaLargura * folhaAltura) * 100
                : 0;
            return {
                colunas: melhor.colunas, linhas: melhor.linhas, porFolha: melhor.total, girada: girada,
                aproveitamento: aproveitamento,
                folhasNecessarias: melhor.total > 0 ? Math.ceil(quantidade / melhor.total) : 0
            };
        }

        function linhaResultadoCalculadora(rotulo, valor, forte) {
            return '<div class="flex justify-between gap-3 py-1 ' + (forte ? 'font-black' : '') + '">' +
                '<span class="text-subtle">' + escapeHtml(rotulo) + '</span>' +
                '<span class="font-mono text-right">' + escapeHtml(valor) + '</span></div>';
        }

        function atualizarCalculadora() {
            if (!document.getElementById('calcTipo')) return;
            atualizarRotulosCalculadora();
            var tipo = CALC_TIPOS[tipoCalculadoraAtual()];
            var quantidade = calcNumero('calcQuantidade');
            var avisos = [];
            if (!(quantidade > 0)) { avisos.push('Informe uma quantidade maior que zero.'); quantidade = 0; }

            var medida = document.getElementById('calcUnidadeMedida').value;
            var largura = calcNumero('calcLargura');
            var altura = calcNumero('calcAltura');
            var larguraM = medida === 'm' ? largura : largura / 100;
            var alturaM = medida === 'm' ? altura : altura / 100;
            var areaCadaM2 = larguraM * alturaM;
            document.getElementById('calcAreaInfo').textContent = areaCadaM2 > 0
                ? 'Área de cada ' + tipo.unidade + ': ' + calcAreaTexto(areaCadaM2) +
                  (quantidade > 0 ? ' · área total: ' + calcAreaTexto(areaCadaM2 * quantidade) : '')
                : '';

            var folha = calcularAproveitamentoFolha(quantidade, larguraM * 100, alturaM * 100);
            var folhaEl = document.getElementById('calcFolhaResultado');
            if (folha && folha.porFolha > 0) {
                folhaEl.innerHTML =
                    '<div><strong>' + folha.porFolha + ' peça(s) por folha</strong> (' + folha.colunas + ' × ' + folha.linhas +
                    (folha.girada ? ', peça girada' : ', peça sem girar') + ')</div>' +
                    '<div>Aproveitamento: <strong>' + calcPercentual(folha.aproveitamento) + '</strong> · desperdício: ' +
                    calcPercentual(Math.max(0, 100 - folha.aproveitamento)) + '</div>' +
                    '<div>Folhas necessárias para ' + quantidade.toLocaleString('pt-BR') + ' peça(s): <strong>' + folha.folhasNecessarias + '</strong></div>';
            } else if (folha) {
                folhaEl.innerHTML = '<div style="color:#dc2626"><strong>A peça não cabe nesta folha</strong> com o espaçamento informado.</div>';
            } else {
                folhaEl.innerHTML = '<div class="text-subtle">Informe o tamanho da peça (acima) e da folha para calcular quantas peças cabem.</div>';
            }

            var modo = document.getElementById('calcModoMaterial').value;
            var custoMaterialUnitario = calcNumero('calcCustoMaterial');
            var custoMaterial = 0;
            if (modo === 'm2') {
                custoMaterial = areaCadaM2 * quantidade * custoMaterialUnitario;
                if (!(areaCadaM2 > 0) && custoMaterialUnitario > 0) avisos.push('Informe largura e altura para calcular o material por m².');
            } else if (modo === 'folha') {
                custoMaterial = folha ? folha.folhasNecessarias * custoMaterialUnitario : 0;
                if ((!folha || folha.porFolha === 0) && custoMaterialUnitario > 0) avisos.push('Confira o aproveitamento de folha para calcular o material por folha.');
            } else {
                custoMaterial = quantidade * custoMaterialUnitario;
            }
            var custoTempo = (calcNumero('calcTempoMin') / 60) * calcNumero('calcValorHora');
            var outrosCustos = calcNumero('calcOutrosCustos');
            var entrega = calcNumero('calcEntrega');
            var custoTotal = custoMaterial + custoTempo + outrosCustos + entrega;
            if (!(custoTotal > 0)) avisos.push('Informe pelo menos um custo para ver o preço sugerido.');

            var margem = calcNumero('calcMargem');
            var desconto = calcNumero('calcDesconto');
            var taxa = calcNumero('calcTaxaCartao');
            var percentuaisValidos = margem < 100 && desconto < 100 && taxa < 100;
            if (!percentuaisValidos) avisos.push('Margem, desconto e taxa precisam ser menores que 100%.');

            var precoSugerido = 0, liquidoSugerido = 0, lucroSugerido = 0;
            if (custoTotal > 0 && percentuaisValidos) {
                liquidoSugerido = custoTotal / (1 - margem / 100);
                precoSugerido = liquidoSugerido / ((1 - desconto / 100) * (1 - taxa / 100));
                lucroSugerido = liquidoSugerido - custoTotal;
            }

            var precoFinal = calcNumero('calcPrecoFinal');
            var liquidoFinal = 0, lucroFinal = 0, margemReal = null;
            if (precoFinal > 0 && percentuaisValidos) {
                liquidoFinal = precoFinal * (1 - desconto / 100) * (1 - taxa / 100);
                lucroFinal = liquidoFinal - custoTotal;
                margemReal = liquidoFinal > 0 ? (lucroFinal / liquidoFinal) * 100 : null;
            }

            var avisoEl = document.getElementById('calcAviso');
            avisoEl.textContent = avisos.join(' ');
            avisoEl.classList.toggle('hidden-app', avisos.length === 0);

            var html = '<div class="grid grid-cols-1 sm:grid-cols-3 gap-3">' +
                '<div class="input-bg border rounded-2xl p-4"><div class="text-[11px] font-bold uppercase text-subtle">Custo total</div>' +
                '<div class="text-xl font-black font-mono mt-1">' + calcReais(custoTotal) + '</div>' +
                '<div class="text-[11px] text-subtle mt-1">' + (quantidade > 0 ? calcReais(custoTotal / quantidade) + ' por ' + escapeHtml(tipo.unidade) : '') + '</div></div>' +
                '<div class="input-bg border rounded-2xl p-4"><div class="text-[11px] font-bold uppercase text-subtle">Preço sugerido total</div>' +
                '<div class="text-xl font-black font-mono accent-text mt-1">' + calcReais(precoSugerido) + '</div>' +
                '<div class="text-[11px] text-subtle mt-1">' + (quantidade > 0 && precoSugerido > 0 ? calcReais(precoSugerido / quantidade) + ' por ' + escapeHtml(tipo.unidade) : 'antes do desconto e da taxa') + '</div></div>' +
                '<div class="input-bg border rounded-2xl p-4"><div class="text-[11px] font-bold uppercase text-subtle">Lucro no preço sugerido</div>' +
                '<div class="text-xl font-black font-mono mt-1">' + calcReais(lucroSugerido) + '</div>' +
                '<div class="text-[11px] text-subtle mt-1">margem de ' + calcPercentual(margem) + ' sobre o líquido</div></div></div>';

            html += '<div class="text-sm border-t border-subtle pt-2">' +
                linhaResultadoCalculadora('Material', calcReais(custoMaterial)) +
                linhaResultadoCalculadora('Tempo de produção', calcReais(custoTempo)) +
                linhaResultadoCalculadora('Outros custos', calcReais(outrosCustos)) +
                linhaResultadoCalculadora('Entrega', calcReais(entrega)) +
                linhaResultadoCalculadora('Custo total', calcReais(custoTotal), true);
            if (precoSugerido > 0) {
                html += linhaResultadoCalculadora('Preço sugerido (antes do desconto/taxa)', calcReais(precoSugerido), true) +
                    linhaResultadoCalculadora('Líquido após desconto e taxa', calcReais(liquidoSugerido));
            }
            html += '</div>';

            if (precoFinal > 0 && percentuaisValidos) {
                var corLucro = lucroFinal < 0 ? ' style="color:#dc2626"' : '';
                html += '<div class="input-bg border rounded-2xl p-4 text-sm">' +
                    '<div class="font-black mb-1">Com o preço de venda informado</div>' +
                    linhaResultadoCalculadora('Preço de venda total', calcReais(precoFinal)) +
                    linhaResultadoCalculadora('Desconto (' + calcPercentual(desconto) + ')', '- ' + calcReais(precoFinal * desconto / 100)) +
                    linhaResultadoCalculadora('Taxa do cartão (' + calcPercentual(taxa) + ' após o desconto)', '- ' + calcReais(precoFinal * (1 - desconto / 100) * taxa / 100)) +
                    linhaResultadoCalculadora('Valor líquido recebido', calcReais(liquidoFinal), true) +
                    '<div class="flex justify-between gap-3 py-1 font-black"><span class="text-subtle">Lucro real</span><span class="font-mono text-right"' + corLucro + '>' + calcReais(lucroFinal) + '</span></div>' +
                    '<div class="flex justify-between gap-3 py-1 font-black"><span class="text-subtle">Margem real</span><span class="font-mono text-right"' + corLucro + '>' + (margemReal === null ? '—' : calcPercentual(margemReal)) + '</span></div>' +
                    (quantidade > 0 ? linhaResultadoCalculadora('Preço de venda por ' + tipo.unidade, calcReais(precoFinal / quantidade)) : '') +
                    '</div>';
            }
            document.getElementById('calcResultado').innerHTML = html;

            var resumo = [tipo.nome + ' — ' + quantidade.toLocaleString('pt-BR') + ' ' + tipo.unidade + '(s)',
                'Custo total: ' + calcReais(custoTotal) + ' (material ' + calcReais(custoMaterial) +
                ', tempo ' + calcReais(custoTempo) + ', outros ' + calcReais(outrosCustos) +
                ', entrega ' + calcReais(entrega) + ')'];
            if (folha && folha.porFolha > 0) resumo.push('Folha: ' + folha.porFolha + ' peça(s)/folha, ' + folha.folhasNecessarias + ' folha(s), aproveitamento de ' + calcPercentual(folha.aproveitamento) + '.');
            if (precoSugerido > 0) resumo.push('Preço sugerido: ' + calcReais(precoSugerido) + ' (margem desejada de ' + calcPercentual(margem) + '; líquido após desconto/taxa: ' + calcReais(liquidoSugerido) + ').');
            if (precoFinal > 0 && percentuaisValidos) resumo.push('Preço de venda: ' + calcReais(precoFinal) + '; líquido: ' + calcReais(liquidoFinal) + '; lucro real: ' + calcReais(lucroFinal) + '; margem real: ' + (margemReal === null ? '—' : calcPercentual(margemReal)) + '.');
            calculadoraAtual = { precoSugerido: precoSugerido, resumo: resumo.join('\n') };
            salvarCalculadora();
        }

        function usarPrecoSugeridoCalculadora() {
            if (!calculadoraAtual || !(calculadoraAtual.precoSugerido > 0)) return;
            document.getElementById('calcPrecoFinal').value = calculadoraAtual.precoSugerido.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
            atualizarCalculadora();
        }

        function copiarResumoCalculadora(botao) {
            if (!calculadoraAtual) atualizarCalculadora();
            var texto = calculadoraAtual ? calculadoraAtual.resumo : '';
            function confirmar() {
                if (!botao) return;
                var original = botao.innerHTML;
                botao.innerHTML = '<i class="fa-solid fa-check"></i> Copiado';
                setTimeout(function () { botao.innerHTML = original; }, 1600);
            }
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(texto).then(confirmar).catch(function () { prompt('Copie o resumo:', texto); });
            } else {
                prompt('Copie o resumo:', texto);
            }
        }

        function limparCalculadora() {
            CALC_CAMPOS.forEach(function (id) {
                if (id !== 'calcTipo') document.getElementById(id).value = '';
            });
            document.getElementById('calcQuantidade').value = '1';
            document.getElementById('calcMargem').value = '50';
            document.getElementById('calcPermitirRotacao').checked = true;
            try { localStorage.removeItem('grafica_calculadora'); } catch (e) {}
            aplicarTipoCalculadora();
        }

        // ---------- PASSO 42: EXPORTAÇÕES, METAS, AUDITORIA E LIXEIRA ----------
        // Coleções novas: metas (documento YYYY-MM), auditoria e lixeira.
        // Exclusões normais gravam snapshot + auditoria + exclusão no mesmo
        // batch. Desfazer venda rápida/balcão, migração de produto antigo,
        // remoção de vínculo ao editar e restauração de backup não geram
        // itens individuais na lixeira (limitação documentada na tela/README).
        var COLECOES_LIXEIRA = ['vendas', 'saidas', 'produtos', 'pedidos', 'contas', 'fechamentos', 'clientes', 'fornecedores', 'compras', 'catalogo', 'orcamentos'];
        var NOMES_COLECOES = {
            vendas: 'Venda', saidas: 'Saída', produtos: 'Produto antigo', pedidos: 'Pedido',
            contas: 'Conta', fechamentos: 'Fechamento', clientes: 'Cliente',
            fornecedores: 'Fornecedor', compras: 'Compra', catalogo: 'Item do catálogo',
            orcamentos: 'Orçamento', metas: 'Meta', backup: 'Backup'
        };
        function autorAtualEmail() {
            return (auth.currentUser && auth.currentUser.email) || '';
        }
        function nomeColecaoRegistro(colecao) {
            return NOMES_COLECOES[colecao] || colecao;
        }
        function descricaoRegistro(colecao, r) {
            r = r || {};
            var texto = '';
            if (colecao === 'vendas' || colecao === 'saidas') texto = (r.obs || '') + ' · ' + formatarReais(toCentavos(r.valor));
            else if (colecao === 'produtos' || colecao === 'catalogo') texto = (r.nome || '') + ' · ' + formatarReais(toCentavos(r.preco));
            else if (colecao === 'pedidos') texto = (r.cliente || '') + ' — ' + (r.obs || '') + ' · ' + formatarReais(toCentavos(r.valor));
            else if (colecao === 'contas') texto = (r.descricao || '') + ' · ' + formatarReais(toCentavos(r.valor));
            else if (colecao === 'fechamentos') texto = 'Fechamento de ' + String(r.data || '').split('-').reverse().join('/');
            else if (colecao === 'clientes' || colecao === 'fornecedores') texto = r.nome || '';
            else if (colecao === 'compras') texto = (r.material || '') + ' · ' + (r.fornecedor || '') + ' · ' + formatarReais(toCentavos(r.valorTotal));
            else if (colecao === 'orcamentos') texto = (r.cliente || '') + ' · ' + formatarReais(toCentavos(r.total));
            else texto = r.nome || r.descricao || r.obs || r.cliente || '';
            return (nomeColecaoRegistro(colecao) + ': ' + texto).slice(0, 300);
        }
        function snapshotRegistro(registro) {
            var dados = JSON.parse(JSON.stringify(registro || {}));
            delete dados.id;
            return dados;
        }
        function adicionarAuditoriaBatch(batch, acao, colecao, registroId, descricao) {
            batch.set(db.collection('auditoria').doc(), {
                acao: acao,
                colecao: String(colecao || '').slice(0, 50),
                registroId: String(registroId || '').slice(0, 128),
                descricao: String(descricao || '').slice(0, 300),
                autor: autorAtualEmail().slice(0, 200),
                criado: new Date().toISOString()
            });
        }
        function registrarAuditoria(acao, colecao, registroId, descricao) {
            return db.collection('auditoria').add({
                acao: acao,
                colecao: String(colecao || '').slice(0, 50),
                registroId: String(registroId || '').slice(0, 128),
                descricao: String(descricao || '').slice(0, 300),
                autor: autorAtualEmail().slice(0, 200),
                criado: new Date().toISOString()
            });
        }
        function adicionarExclusaoLixeiraBatch(batch, colecao, registro) {
            var descricao = descricaoRegistro(colecao, registro);
            batch.set(db.collection('lixeira').doc(), {
                colecaoOriginal: colecao,
                idOriginal: String(registro.id || '').slice(0, 128),
                descricao: descricao,
                dados: snapshotRegistro(registro),
                excluidoEm: new Date().toISOString(),
                autor: autorAtualEmail().slice(0, 200)
            });
            adicionarAuditoriaBatch(batch, 'exclusao', colecao, registro.id, 'Excluído: ' + descricao);
        }
        function excluirRegistroComLixeira(colecao, registro, prepararBatch) {
            if (!registro || !registro.id) return Promise.reject(new Error('registro não encontrado'));
            if (COLECOES_LIXEIRA.indexOf(colecao) === -1) return Promise.reject(new Error('coleção não permitida na lixeira'));
            var batch = db.batch();
            if (prepararBatch) prepararBatch(batch);
            adicionarExclusaoLixeiraBatch(batch, colecao, registro);
            batch.delete(db.collection(colecao).doc(registro.id));
            return batch.commit();
        }
        function obterDocumentoVinculado(colecao, id) {
            if (!id) return Promise.resolve(null);
            return db.collection(colecao).doc(id).get().then(function (doc) {
                return doc.exists ? Object.assign({ id: doc.id }, doc.data()) : null;
            }).catch(function () { return null; });
        }
        function tratarErroPasso42(colecao, definirErro, renderizar) {
            return function (error) {
                console.error('Erro em ' + colecao + ':', error);
                definirErro(error && error.code === 'permission-denied'
                    ? 'Sem permissão para acessar "' + colecao + '". Publique as regras novas do Firestore.'
                    : 'Não foi possível sincronizar "' + colecao + '".');
                renderizar();
            };
        }

        // ----- Metas mensais compartilhadas -----
        function mesAtualChave() {
            var hoje = new Date();
            return hoje.getFullYear() + '-' + pad(hoje.getMonth() + 1);
        }
        function entradasMetaAtualCent() {
            var mes = mesAtualChave();
            var total = vendasMetaMes.filter(function (v) { return v.pagamento !== 'fiado'; })
                .reduce(function (acc, v) { return acc + toCentavos(v.valor); }, 0);
            vendasFiadoTodas.forEach(function (v) {
                pagamentosFiado(v).forEach(function (p) {
                    if (chaveMesDeData(p.data) === mes) total += toCentavos(p.valor);
                });
            });
            return total;
        }
        function calcularProgressoMeta(atualCent, metaCent) {
            atualCent = Math.max(0, Math.round(Number(atualCent) || 0));
            metaCent = Math.max(0, Math.round(Number(metaCent) || 0));
            if (!metaCent) return { atualCent: atualCent, metaCent: 0, percentual: 0, percentualBarra: 0, faltaCent: 0, atingida: false };
            var percentual = atualCent / metaCent * 100;
            return {
                atualCent: atualCent, metaCent: metaCent,
                percentual: percentual,
                percentualBarra: Math.min(100, Math.max(0, percentual)),
                faltaCent: Math.max(0, metaCent - atualCent),
                atingida: atualCent >= metaCent
            };
        }
        function htmlProgressoMeta(rotulo, progresso, cor) {
            if (!progresso.metaCent) {
                return '<div class="min-w-0"><div class="flex flex-wrap justify-between gap-2 text-sm"><span class="font-bold break-words">' + escapeHtml(rotulo) + '</span>' +
                    '<span class="font-mono font-black break-words">' + formatarReais(progresso.atualCent) + '</span></div>' +
                    '<p class="text-[11px] text-subtle mt-1">Sem meta definida para este mês.</p></div>';
            }
            var percentualTxt = progresso.percentual.toLocaleString('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) + '%';
            var detalhe = progresso.atingida
                ? 'Meta atingida' + (progresso.atualCent > progresso.metaCent ? ' · passou ' + formatarReais(progresso.atualCent - progresso.metaCent) : '')
                : 'Falta ' + formatarReais(progresso.faltaCent);
            return '<div class="min-w-0"><div class="flex flex-wrap justify-between gap-2 text-sm">' +
                '<span class="font-bold break-words">' + escapeHtml(rotulo) + '</span>' +
                '<span class="font-mono font-black break-words">' + formatarReais(progresso.atualCent) + ' de ' + formatarReais(progresso.metaCent) + ' · ' + percentualTxt + '</span></div>' +
                '<div class="meta-progresso mt-2" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + Math.round(progresso.percentualBarra) + '"><div style="width:' + progresso.percentualBarra + '%;background:' + cor + '"></div></div>' +
                '<p class="text-[11px] text-subtle mt-1">' + escapeHtml(detalhe) + '</p></div>';
        }
        function renderMeta() {
            var inicio = document.getElementById('metaInicioConteudo');
            var relatorio = document.getElementById('metaRelatorioConteudo');
            if (!inicio && !relatorio) return;
            var entradasCent = entradasMetaAtualCent();
            var lucroCent = Math.round(entradasCent / 2);
            var html;
            if (erroMetasPasso42) {
                html = '<p class="text-sm text-subtle break-words">' + escapeHtml(erroMetasPasso42) + '</p>';
            } else {
                html = '<p class="text-[11px] text-subtle">' + escapeHtml(nomeMesPainel(mesAtualChave())) + ' · entradas recebidas e lucro de 50%</p>' +
                    htmlProgressoMeta('Entradas recebidas', calcularProgressoMeta(entradasCent, toCentavos(metaAtual && metaAtual.metaEntradas)), '#4A74A7') +
                    htmlProgressoMeta('Lucro (50%)', calcularProgressoMeta(lucroCent, toCentavos(metaAtual && metaAtual.metaLucro)), '#C724B1');
            }
            if (inicio) inicio.innerHTML = html;
            if (relatorio) relatorio.innerHTML = html;
            var inputEntradas = document.getElementById('metaEntradasInput');
            var inputLucro = document.getElementById('metaLucroInput');
            if (inputEntradas && document.activeElement !== inputEntradas) {
                inputEntradas.value = metaAtual && Number(metaAtual.metaEntradas) > 0 ? Number(metaAtual.metaEntradas).toFixed(2).replace('.', ',') : '';
            }
            if (inputLucro && document.activeElement !== inputLucro) {
                inputLucro.value = metaAtual && Number(metaAtual.metaLucro) > 0 ? Number(metaAtual.metaLucro).toFixed(2).replace('.', ',') : '';
            }
        }
        function escutarMetas() {
            cancelar('metas');
            cancelar('vendasMeta');
            var mes = mesAtualChave();
            var p = mes.split('-').map(Number);
            var inicio = new Date(p[0], p[1] - 1, 1).toISOString();
            var fim = new Date(p[0], p[1], 1).toISOString();
            unsubs.metas = db.collection('metas').doc(mes).onSnapshot(function (doc) {
                erroMetasPasso42 = '';
                metaAtual = doc.exists ? Object.assign({ id: doc.id }, doc.data()) : null;
                renderMeta();
            }, tratarErroPasso42('metas', function (e) { erroMetasPasso42 = e; }, renderMeta));
            unsubs.vendasMeta = db.collection('vendas').where('data', '>=', inicio).where('data', '<', fim).onSnapshot(function (snap) {
                vendasMetaMes = snap.docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); });
                renderMeta();
            }, tratarErroPasso42('metas', function (e) { erroMetasPasso42 = e; }, renderMeta));
        }
        function salvarMetaMensal(event) {
            event.preventDefault();
            var txtEntradas = document.getElementById('metaEntradasInput').value.trim();
            var txtLucro = document.getElementById('metaLucroInput').value.trim();
            var metaEntradas = txtEntradas ? parseValor(txtEntradas) : 0;
            var metaLucro = txtLucro ? parseValor(txtLucro) : 0;
            if (!isFinite(metaEntradas) || metaEntradas < 0 || !isFinite(metaLucro) || metaLucro < 0) {
                alert('Informe metas válidas, sem valor negativo. Use zero para deixar sem meta.');
                return;
            }
            var mes = mesAtualChave();
            var dados = {
                mes: mes,
                metaEntradas: Math.round(metaEntradas * 100) / 100,
                metaLucro: Math.round(metaLucro * 100) / 100,
                atualizadoEm: new Date().toISOString(),
                autor: autorAtualEmail().slice(0, 200)
            };
            var batch = db.batch();
            batch.set(db.collection('metas').doc(mes), dados);
            adicionarAuditoriaBatch(batch, 'meta', 'metas', mes,
                'Meta de ' + mes + ' alterada: entradas ' + formatarReais(toCentavos(dados.metaEntradas)) + ', lucro ' + formatarReais(toCentavos(dados.metaLucro)));
            batch.commit().then(function () {
                mostrarToast('Meta do mês salva.');
            }).catch(function (err) { alert('Erro ao salvar a meta: ' + err.message); });
        }

        // ----- Lixeira e auditoria -----
        function escutarLixeira() {
            cancelar('lixeira');
            unsubs.lixeira = db.collection('lixeira').orderBy('excluidoEm', 'desc').limit(100).onSnapshot(function (snap) {
                erroLixeiraPasso42 = '';
                lixeira = snap.docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); });
                renderLixeira();
            }, tratarErroPasso42('lixeira', function (e) { erroLixeiraPasso42 = e; }, renderLixeira));
        }
        function escutarAuditoria() {
            cancelar('auditoria');
            unsubs.auditoria = db.collection('auditoria').orderBy('criado', 'desc').limit(50).onSnapshot(function (snap) {
                erroAuditoriaPasso42 = '';
                auditoria = snap.docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); });
                renderAuditoria();
            }, tratarErroPasso42('auditoria', function (e) { erroAuditoriaPasso42 = e; }, renderAuditoria));
        }
        function escutarMovimentacoesEstoque() {
            cancelar('movimentacoesEstoque');
            unsubs.movimentacoesEstoque = db.collection('movimentacoesEstoque').orderBy('criado', 'desc').limit(100).onSnapshot(function (snap) {
                erroMovimentacoesEstoque = '';
                movimentacoesEstoque = snap.docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); });
                renderHistoricoEstoque();
            }, tratarErroPasso42('movimentacoesEstoque', function (e) { erroMovimentacoesEstoque = e; }, renderHistoricoEstoque));
        }
        function renderHistoricoEstoque() {
            var alvo = document.getElementById('listaHistoricoEstoque');
            if (!alvo) return;
            if (erroMovimentacoesEstoque) {
                alvo.innerHTML = '<p class="text-sm text-subtle break-words">' + escapeHtml(erroMovimentacoesEstoque) + '</p>';
                return;
            }
            if (!movimentacoesEstoque.length) {
                alvo.innerHTML = '<p class="text-sm text-subtle text-center py-3">Nenhuma movimentação de estoque ainda. Vendas, compras e ajustes vão aparecer aqui.</p>';
                return;
            }
            alvo.innerHTML = movimentacoesEstoque.slice(0, 50).map(function (mov) {
                var delta = Math.trunc(Number(mov.delta) || 0);
                return '<article class="input-bg border rounded-2xl p-3 min-w-0">' +
                    '<div class="flex flex-wrap items-baseline justify-between gap-2 min-w-0">' +
                    '<div class="font-black text-sm break-words min-w-0">' + escapeHtml(mov.itemNome || 'Item do catálogo') + '</div>' +
                    '<div class="font-mono font-black whitespace-nowrap" style="color:' + (delta < 0 ? '#dc2626' : '#16a34a') + '">' +
                    (delta > 0 ? '+' : '−') + Math.abs(delta) + '</div></div>' +
                    '<div class="text-xs mt-1 break-words">' + escapeHtml(nomeOrigemMovimentacaoEstoque(mov.origem)) +
                    (mov.descricao ? ' · ' + escapeHtml(mov.descricao) : '') + '</div>' +
                    '<div class="text-[11px] text-subtle font-bold mt-1 break-words">' + escapeHtml(formatarDataHora(mov.criado)) +
                    (mov.autor ? ' · ' + escapeHtml(mov.autor) : '') +
                    (mov.referenciaId ? ' · ref. ' + escapeHtml(mov.referenciaId) : '') + '</div></article>';
            }).join('');
        }
        function renderLixeira() {
            var alvo = document.getElementById('listaLixeira');
            if (!alvo) return;
            if (erroLixeiraPasso42) {
                alvo.innerHTML = '<p class="text-sm text-subtle break-words">' + escapeHtml(erroLixeiraPasso42) + '</p>';
                return;
            }
            if (!lixeira.length) {
                alvo.innerHTML = '<p class="text-sm text-subtle text-center py-3">Lixeira vazia.</p>';
                return;
            }
            alvo.innerHTML = lixeira.map(function (item) {
                return '<article class="input-bg border rounded-2xl p-3 passo42-card">' +
                    '<div class="font-black text-sm break-words">' + escapeHtml(item.descricao || descricaoRegistro(item.colecaoOriginal, item.dados)) + '</div>' +
                    '<div class="text-[11px] text-subtle font-bold mt-1 break-words">' + escapeHtml(nomeColecaoRegistro(item.colecaoOriginal)) +
                    ' · excluído em ' + escapeHtml(formatarDataHora(item.excluidoEm)) +
                    (item.autor ? ' · ' + escapeHtml(item.autor) : '') + '</div>' +
                    '<div class="passo42-botoes mt-3">' +
                    '<button type="button" data-id="' + escapeHtml(item.id) + '" class="btn-lixeira-restaurar accent-bg text-white text-xs font-bold px-3 py-2 rounded-xl"><i class="fa-solid fa-rotate-left"></i> Restaurar</button>' +
                    '<button type="button" data-id="' + escapeHtml(item.id) + '" class="btn-lixeira-excluir input-bg border text-xs font-bold px-3 py-2 rounded-xl" style="color:#dc2626"><i class="fa-solid fa-trash-can"></i> Excluir definitivamente</button>' +
                    '</div></article>';
            }).join('');
        }
        function nomeAcaoAuditoria(acao) {
            return {
                'exclusao': 'Exclusão',
                'restauracao-lixeira': 'Restauração da lixeira',
                'exclusao-definitiva': 'Exclusão definitiva',
                'meta': 'Alteração de meta',
                'restauracao-backup': 'Restauração de backup',
                'fechamento-caixa': 'Fechamento de caixa'
            }[acao] || acao || 'Evento';
        }
        function renderAuditoria() {
            var alvo = document.getElementById('listaAuditoria');
            if (!alvo) return;
            if (erroAuditoriaPasso42) {
                alvo.innerHTML = '<p class="text-sm text-subtle break-words">' + escapeHtml(erroAuditoriaPasso42) + '</p>';
                return;
            }
            if (!auditoria.length) {
                alvo.innerHTML = '<p class="text-sm text-subtle text-center py-3">Nenhum evento de auditoria ainda.</p>';
                return;
            }
            alvo.innerHTML = auditoria.map(function (evento) {
                return '<article class="input-bg border rounded-2xl p-3 passo42-card">' +
                    '<div class="font-black text-sm break-words">' + escapeHtml(nomeAcaoAuditoria(evento.acao)) + '</div>' +
                    '<div class="text-xs mt-1 break-words">' + escapeHtml(evento.descricao || '') + '</div>' +
                    '<div class="text-[11px] text-subtle font-bold mt-1 break-words">' + escapeHtml(formatarDataHora(evento.criado)) +
                    (evento.autor ? ' · ' + escapeHtml(evento.autor) : '') + '</div></article>';
            }).join('');
        }
        function validarRegistroLixeira(item) {
            if (!item || COLECOES_LIXEIRA.indexOf(item.colecaoOriginal) === -1) return { erro: 'Coleção original não permitida.' };
            if (!item.idOriginal || typeof item.idOriginal !== 'string' || item.idOriginal.indexOf('/') !== -1 || item.idOriginal.length > 128) return { erro: 'ID original inválido.' };
            if (!item.dados || typeof item.dados !== 'object' || Array.isArray(item.dados)) return { erro: 'Dados do registro inválidos.' };
            var fake = {};
            fake[item.colecaoOriginal] = [Object.assign({}, item.dados, { id: item.idOriginal })];
            var validacao = validarERegularizarBackup(fake);
            if (validacao.erros.length) return { erro: validacao.erros.join(' ') };
            return { dados: validacao.dados[item.colecaoOriginal][0].dados };
        }
        function entradasVinculadasLixeira(item, dadosValidados) {
            var vinculadas = [];
            if (item.colecaoOriginal === 'contas' && dadosValidados.status === 'pago' && dadosValidados.lancamentoId) {
                var colecao = dadosValidados.tipo === 'receber' ? 'vendas' : 'saidas';
                var entradaConta = lixeira.find(function (x) { return x.colecaoOriginal === colecao && x.idOriginal === dadosValidados.lancamentoId; });
                if (entradaConta) vinculadas.push(entradaConta);
            }
            if (item.colecaoOriginal === 'compras' && dadosValidados.saidaId) {
                var entradaCompra = lixeira.find(function (x) { return x.colecaoOriginal === 'saidas' && x.idOriginal === dadosValidados.saidaId; });
                if (entradaCompra) vinculadas.push(entradaCompra);
            }
            return vinculadas;
        }
        function restaurarDaLixeira(id) {
            var item = lixeira.find(function (x) { return x.id === id; });
            if (!item) return;
            var validacao = validarRegistroLixeira(item);
            if (validacao.erro) { alert('Não foi possível restaurar: ' + validacao.erro); return; }
            var vinculados = entradasVinculadasLixeira(item, validacao.dados);
            var todos = [{ item: item, dados: validacao.dados }];
            for (var i = 0; i < vinculados.length; i++) {
                var v = validarRegistroLixeira(vinculados[i]);
                if (v.erro) { alert('Não foi possível restaurar o vínculo: ' + v.erro); return; }
                todos.push({ item: vinculados[i], dados: v.dados });
            }
            var aviso = 'Restaurar "' + (item.descricao || descricaoRegistro(item.colecaoOriginal, item.dados)) + '"?';
            if (vinculados.length) aviso += ' O lançamento vinculado que está na lixeira também será restaurado.';
            if (!confirm(aviso)) return;
            Promise.all(todos.map(function (entrada) {
                return db.collection(entrada.item.colecaoOriginal).doc(entrada.item.idOriginal).get();
            })).then(function (snaps) {
                for (var j = 0; j < snaps.length; j++) {
                    if (snaps[j].exists) throw new Error('já existe um registro com o mesmo ID em ' + nomeColecaoRegistro(todos[j].item.colecaoOriginal) + '; restauração cancelada para não sobrescrever');
                }
                var batch = db.batch();
                var dadosPrincipal = todos[0].dados;
                // Reaplica estoque somente quando o item controlado ainda existe.
                if (item.colecaoOriginal === 'compras' && dadosPrincipal.estoqueAplicado) {
                    var itemEstoque = itemEstoqueCompartilhado(itemCatalogoPorId(dadosPrincipal.itemCatalogoId));
                    if (itemEstoque) {
                        dadosPrincipal.itemCatalogoId = itemEstoque.id;
                        adicionarMovimentacaoEstoqueBatch(batch, itemEstoque,
                            Math.max(0, Math.floor(Number(dadosPrincipal.estoqueQuantidade) || 0)),
                            'compra-restauracao', item.idOriginal,
                            'Compra restaurada da lixeira: ' + dadosPrincipal.material + ' — ' + dadosPrincipal.fornecedor);
                    } else {
                        if (!confirm('O item de estoque desta compra não existe mais ou não é controlado. Restaurar a compra sem reaplicar a entrada no estoque?')) throw new Error('restauração cancelada');
                        dadosPrincipal.estoqueAplicado = false;
                        dadosPrincipal.itemCatalogoId = '';
                        dadosPrincipal.estoqueQuantidade = 0;
                    }
                }
                if (item.colecaoOriginal === 'pedidos' && dadosPrincipal.estoqueDevolvido && Array.isArray(dadosPrincipal.estoqueBaixado) && dadosPrincipal.estoqueBaixado.length &&
                    (dadosPrincipal.status === 'pendente' || dadosPrincipal.status === 'pronto')) {
                    var baixasRestaurar = agregarBaixasEstoque(dadosPrincipal.estoqueBaixado.map(function (baixa) {
                        return { item: itemCatalogoPorId(baixa.catalogoId), quantidade: baixa.quantidade };
                    }));
                    var qtdBaixasValidas = baixasRestaurar.reduce(function (acc, baixa) { return acc + baixa.quantidade; }, 0);
                    var qtdBaixasOriginais = dadosPrincipal.estoqueBaixado.reduce(function (acc, baixa) {
                        return acc + Math.max(0, Math.floor(Number(baixa.quantidade) || 0));
                    }, 0);
                    var faltando = qtdBaixasValidas < qtdBaixasOriginais;
                    if (faltando) {
                        if (!confirm('Algum item de estoque deste pedido não existe mais ou não é controlado. Restaurar o pedido sem baixar o estoque de novo?')) throw new Error('restauração cancelada');
                    } else {
                        baixasRestaurar.forEach(function (baixa) {
                            adicionarMovimentacaoEstoqueBatch(batch, baixa.item, -baixa.quantidade,
                                'pedido-restauracao', item.idOriginal,
                                'Pedido restaurado da lixeira: ' + dadosPrincipal.cliente + ' — ' + dadosPrincipal.obs);
                        });
                        dadosPrincipal.estoqueBaixado = baixasRestaurar.map(function (baixa) {
                            return { catalogoId: baixa.catalogoId, quantidade: baixa.quantidade };
                        });
                        dadosPrincipal.estoqueDevolvido = false;
                    }
                }
                todos.forEach(function (entrada) {
                    batch.set(db.collection(entrada.item.colecaoOriginal).doc(entrada.item.idOriginal), entrada.dados);
                    batch.delete(db.collection('lixeira').doc(entrada.item.id));
                    adicionarAuditoriaBatch(batch, 'restauracao-lixeira', entrada.item.colecaoOriginal, entrada.item.idOriginal,
                        'Restaurado da lixeira: ' + (entrada.item.descricao || descricaoRegistro(entrada.item.colecaoOriginal, entrada.dados)));
                });
                return batch.commit();
            }).then(function () {
                mostrarToast('Registro restaurado da lixeira.');
            }).catch(function (err) {
                if (err.message !== 'restauração cancelada') alert('Erro ao restaurar: ' + err.message);
            });
        }
        function excluirDefinitivamenteDaLixeira(id) {
            var item = lixeira.find(function (x) { return x.id === id; });
            if (!item) return;
            if (!confirm('Excluir definitivamente "' + (item.descricao || 'registro') + '" da lixeira? Não será possível restaurar pelo app.')) return;
            var batch = db.batch();
            batch.delete(db.collection('lixeira').doc(id));
            adicionarAuditoriaBatch(batch, 'exclusao-definitiva', item.colecaoOriginal, item.idOriginal,
                'Excluído definitivamente da lixeira: ' + (item.descricao || descricaoRegistro(item.colecaoOriginal, item.dados)));
            batch.commit().then(function () {
                mostrarToast('Registro excluído definitivamente.');
            }).catch(function (err) { alert('Erro ao excluir definitivamente: ' + err.message); });
        }

        // ----- Exportações CSV e relatório impresso -----
        function celulaCSV(valor) {
            if (valor === null || valor === undefined) return '';
            if (typeof valor === 'number') return isFinite(valor) ? valor.toFixed(2).replace('.', ',') : '';
            if (typeof valor === 'boolean') return valor ? 'Sim' : 'Não';
            var texto = String(valor);
            if (/^[=+\-@]/.test(texto.trim())) texto = "'" + texto;
            return '"' + texto.replace(/"/g, '""') + '"';
        }
        function montarCSV(cabecalho, linhas) {
            var todas = [cabecalho].concat(linhas || []);
            return '\uFEFF' + todas.map(function (linha) {
                return linha.map(celulaCSV).join(';');
            }).join('\r\n') + '\r\n';
        }
        function baixarCSV(nomeArquivo, conteudo) {
            var blob = new Blob([conteudo], { type: 'text/csv;charset=utf-8' });
            var a = document.createElement('a');
            a.href = URL.createObjectURL(blob);
            a.download = nomeArquivo;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
        }
        function dataHoraCSV(iso) {
            var d = new Date(iso);
            if (isNaN(d)) return '';
            return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear() + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
        }
        function dataChaveCSV(chave) {
            return chaveDataValidaRelatorio(chave) ? String(chave).split('-').reverse().join('/') : '';
        }
        function linhasExportacao(tipo, periodo, vendasPeriodo, saidasPeriodo) {
            if (tipo === 'vendas') {
                return {
                    cabecalho: ['Data', 'Descrição', 'Cliente', 'Pagamento', 'Valor (R$)', 'Parcelas fiado', 'Recebido fiado (R$)', 'Saldo fiado (R$)'],
                    linhas: (vendasPeriodo || []).slice().sort(function (a, b) { return new Date(a.data) - new Date(b.data); }).map(function (v) {
                        return [dataHoraCSV(v.data), v.obs || '', v.cliente || '', nomePagamento(v.pagamento), Number(v.valor) || 0,
                            v.pagamento === 'fiado' ? parcelasTotalFiado(v) : '',
                            v.pagamento === 'fiado' ? valorRecebidoFiadoCent(v) / 100 : '',
                            v.pagamento === 'fiado' ? saldoFiadoCent(v) / 100 : ''];
                    })
                };
            }
            if (tipo === 'saidas') {
                return {
                    cabecalho: ['Data', 'Descrição', 'Categoria', 'Forma', 'Valor (R$)'],
                    linhas: (saidasPeriodo || []).slice().sort(function (a, b) { return new Date(a.data) - new Date(b.data); }).map(function (s) {
                        return [dataHoraCSV(s.data), s.obs || '', nomeCategoria(s.categoria), s.forma === 'dinheiro' ? 'Dinheiro do caixa' : 'Pix/Cartão/Conta', Number(s.valor) || 0];
                    })
                };
            }
            if (tipo === 'pedidos') {
                return {
                    cabecalho: ['Data do pedido', 'Cliente', 'Descrição', 'Status', 'Etapa', 'Prioridade', 'Entrega', 'Hora', 'Pagamento', 'Valor (R$)', 'Sinal (R$)', 'Restante (R$)'],
                    linhas: pedidos.filter(function (p) { return dataNoPeriodoRelatorio(p.data, periodo); })
                        .sort(function (a, b) { return new Date(a.data) - new Date(b.data); }).map(function (p) {
                            return [dataHoraCSV(p.data), p.cliente || '', p.obs || '', nomeStatusPedido(p.status), nomeEtapaPedido(p.etapa),
                                nomePrioridadePedido(p.prioridade), dataChaveCSV(p.entrega), p.horaEntrega || '', nomePagamento(p.pagamento),
                                Number(p.valor) || 0, sinalPedidoCent(p) / 100, restantePedidoCent(p) / 100];
                        })
                };
            }
            if (tipo === 'clientes') {
                return {
                    cabecalho: ['Nome', 'Telefone/WhatsApp', 'Observações', 'Cadastrado em'],
                    linhas: clientes.slice().sort(function (a, b) { return String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR'); }).map(function (c) {
                        return [c.nome || '', c.telefone ? formatarTelefone(c.telefone) : '', c.obs || '', dataHoraCSV(c.criado)];
                    })
                };
            }
            if (tipo === 'catalogo') {
                return {
                    cabecalho: ['Nome', 'Descrição', 'Tipo', 'Preço (R$)', 'Código de barras', 'Produto rápido', 'Controla estoque', 'Estoque compartilhado com', 'Estoque disponível', 'Falta no controle', 'Estoque mínimo', 'Descontos por quantidade'],
                    linhas: catalogo.slice().sort(function (a, b) { return String(a.nome || '').localeCompare(String(b.nome || ''), 'pt-BR'); }).map(function (item) {
                        var descontos = descontosDoItem(item).map(function (d) { return d.quantidadeMinima + '+ un.: ' + d.percentual + '%'; }).join(' | ');
                        var dono = itemEstoqueCompartilhado(item);
                        var compartilhadoCom = estoqueCompartilhadoIdItem(item)
                            ? (dono ? (dono.nome || 'compartilhado') : 'compartilhado (principal indisponível)')
                            : '';
                        return [item.nome || '', item.descricao || '', nomeTipoCatalogo(item.tipo), Number(item.preco) || 0, item.codigoBarras || '',
                            !!item.produtoRapido, usaEstoqueItem(item), compartilhadoCom,
                            dono ? estoqueAtualItem(item) : '', dono ? faltaEstoqueItem(item) : '', dono ? estoqueMinimoItem(item) : '', descontos];
                    })
                };
            }
            if (tipo === 'contas') {
                return {
                    cabecalho: ['Tipo', 'Descrição', 'Pessoa', 'Valor (R$)', 'Vencimento', 'Categoria', 'Forma de pagamento', 'Status', 'Pago/recebido em', 'Observações'],
                    linhas: contas.filter(function (c) { return chaveDataValidaRelatorio(c.vencimento) && c.vencimento >= periodo.inicio && c.vencimento <= periodo.fim; })
                        .sort(function (a, b) { return String(a.vencimento).localeCompare(String(b.vencimento)); }).map(function (c) {
                            return [c.tipo === 'receber' ? 'A receber' : 'A pagar', c.descricao || '', c.pessoa || '', Number(c.valor) || 0,
                                dataChaveCSV(c.vencimento), nomeCategoria(c.categoria), nomePagamento(c.formaPagamento),
                                c.status === 'pago' ? (c.tipo === 'receber' ? 'Recebido' : 'Pago') : 'Pendente',
                                c.pagoEm ? dataHoraCSV(c.pagoEm) : '', c.obs || ''];
                        })
                };
            }
            if (tipo === 'compras') {
                return {
                    cabecalho: ['Data da compra', 'Fornecedor', 'Material', 'Quantidade', 'Valor total (R$)', 'Valor unitário (R$)', 'Pagamento', 'Lançou em Saídas', 'Entrou no estoque', 'Observações'],
                    linhas: compras.filter(function (c) { return chaveDataValidaRelatorio(c.dataCompra) && c.dataCompra >= periodo.inicio && c.dataCompra <= periodo.fim; })
                        .sort(function (a, b) { return String(a.dataCompra).localeCompare(String(b.dataCompra)); }).map(function (c) {
                            var qtd = Number(c.quantidade) || 0;
                            return [dataChaveCSV(c.dataCompra), c.fornecedor || '', c.material || '', qtd, Number(c.valorTotal) || 0,
                                qtd > 0 ? (Number(c.valorTotal) || 0) / qtd : '', nomePagamento(c.pagamento), !!c.lancarSaida, !!c.estoqueAplicado, c.obs || ''];
                        })
                };
            }
            return { cabecalho: [], linhas: [] };
        }
        function consultarVendasSaidasPeriodo(periodo) {
            return Promise.all([
                db.collection('vendas').where('data', '>=', isoInicioDia(periodo.inicio)).where('data', '<', isoProximoDia(periodo.fim)).get(),
                db.collection('saidas').where('data', '>=', isoInicioDia(periodo.inicio)).where('data', '<', isoProximoDia(periodo.fim)).get()
            ]).then(function (snaps) {
                return {
                    vendas: snaps[0].docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); }),
                    saidas: snaps[1].docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); })
                };
            });
        }
        function exportarCSV(tipo) {
            var periodo = periodoRelatorioAtual();
            if (!periodo) { alert('Confira as datas do período antes de exportar.'); return; }
            if (!auth.currentUser) { alert('Entre no app para exportar.'); return; }
            var consulta = (tipo === 'vendas' || tipo === 'saidas')
                ? consultarVendasSaidasPeriodo(periodo)
                : Promise.resolve({ vendas: [], saidas: [] });
            consulta.then(function (dados) {
                var exportacao = linhasExportacao(tipo, periodo, dados.vendas, dados.saidas);
                if (!exportacao.linhas.length) {
                    alert('Nenhum registro para exportar neste período/cadastro.');
                    return;
                }
                var hoje = new Date();
                var sufixoPeriodo = (tipo === 'clientes' || tipo === 'catalogo')
                    ? chaveData(hoje)
                    : periodo.inicio + '-a-' + periodo.fim;
                baixarCSV('grafica-' + tipo + '-' + sufixoPeriodo + '.csv', montarCSV(exportacao.cabecalho, exportacao.linhas));
                mostrarToast('CSV de ' + tipo + ' baixado: ' + exportacao.linhas.length + ' linha(s).');
            }).catch(function (err) { alert('Erro ao exportar: ' + err.message); });
        }
        function imprimirRelatorioGestao() {
            var periodo = periodoRelatorioAtual();
            if (!periodo) { alert('Confira as datas do período antes de imprimir.'); return; }
            if (!auth.currentUser) { alert('Entre no app para imprimir o relatório.'); return; }
            consultarVendasSaidasPeriodo(periodo).then(function (dados) {
                var r = calcularRelatorioGestao({
                    periodo: periodo, hojeChave: hojeChave || chaveData(new Date()),
                    vendas: dados.vendas, saidas: dados.saidas, vendasFiadoTodas: vendasFiadoTodas,
                    pedidos: pedidos, contas: contas, catalogo: catalogo, compras: compras, fornecedores: fornecedores
                });
                function linha(rotulo, valorCent) {
                    return '<tr><td>' + escapeHtml(rotulo) + '</td><td>' + formatarReais(valorCent) + '</td></tr>';
                }
                var pagamentos = FORMAS_PAGAMENTO.map(function (f) { return linha(f.nome, r.porPagamento[f.id] || 0); }).join('');
                var categorias = CATEGORIAS_SAIDA.filter(function (c) { return (r.porCategoria[c.id] || 0) > 0; })
                    .map(function (c) { return linha(c.nome, r.porCategoria[c.id] || 0); }).join('') ||
                    '<tr><td colspan="2">Nenhuma saída neste período.</td></tr>';
                var corpo = '<h1>Gráfica e Papelaria Elias &amp; Tati</h1>' +
                    '<p class="muted">Relatório de gestão · ' + escapeHtml(formatarEntrega(periodo.inicio)) + ' a ' + escapeHtml(formatarEntrega(periodo.fim)) + '</p>' +
                    '<h2>Resumo</h2><table><tbody>' +
                    linha('Entradas recebidas', r.entradasCent) + linha('Lucro (50%)', r.lucroCent) +
                    linha('Caixa de reposição (50%)', r.reposicaoCent) + linha('Saídas', r.saidasCent) +
                    linha('Resultado', r.resultadoCent) + '</tbody></table>' +
                    '<h2>Entradas por forma de pagamento</h2><table><tbody>' + pagamentos + '</tbody></table>' +
                    '<h2>Saídas por categoria</h2><table><tbody>' + categorias + '</tbody></table>' +
                    '<h2>Outros indicadores</h2><table><tbody>' +
                    linha('Pedidos criados no período (valor total, não é entrada)', r.pedidosPeriodoCent) +
                    linha('Falta receber de pedidos abertos hoje', r.faltaReceberPedidosCent) +
                    linha('Fiado em aberto hoje', r.fiadoAbertoCent) +
                    linha('Compras no período (informativo)', r.comprasCent) +
                    '</tbody></table>' +
                    '<p class="muted">Fiado só entra quando a parcela é recebida. Sinal e restante de pedido já são vendas separadas.</p>';
                abrirJanelaImpressao('Relatório de gestão', corpo, '');
            }).catch(function (err) { alert('Erro ao imprimir o relatório: ' + err.message); });
        }
