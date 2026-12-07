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
            saidas:  'Saídas',
            fiados:  'Fiados',
            pedidos: 'Pedidos',
            caixa:   'Caixa do dia',
            ajustes: 'Ajustes'
        };

        // ---------- ESTADO ----------
        let vendasMes = [], saidasMes = [];
        let vendasHoje = [], saidasHoje = [];
        let vendasDia = [], saidasDia = [];
        let produtos = [];
        let fiados = [];
        let pedidos = [];
        var editandoPedidoId = null;
        let pagamentoSelecionado = 'pix';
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
            const savedAccent = localStorage.getItem('grafica_theme_accent') || 'azul';
            alterarFundo(savedBg);
            alterarDetalhes(savedAccent);
            document.getElementById('selectBg').value = savedBg;
            document.getElementById('selectAccent').value = savedAccent;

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

            document.getElementById('saidaCategoria').innerHTML = CATEGORIAS_SAIDA.map(function (c) {
                return '<option value="' + c.id + '">' + escapeHtml(c.nome) + '</option>';
            }).join('');

            atualizarAvisoOffline();
            montarBotoesPagamento();
            const salvo = localStorage.getItem('grafica_pagamento');
            if (salvo && FORMAS_PAGAMENTO.some(function (f) { return f.id === salvo; })) pagamentoSelecionado = salvo;
            atualizarBotoesPagamento();
            atualizarCampoCliente();

            let abaSalva = 'inicio';
            try { abaSalva = localStorage.getItem('grafica_aba') || 'inicio'; } catch (e) {}
            trocarAba(Object.prototype.hasOwnProperty.call(PAGINAS, abaSalva) ? abaSalva : 'inicio', true);

            setInterval(verificarVirada, 60000);
            document.addEventListener('visibilitychange', function () { if (!document.hidden) verificarVirada(); });
            // Esc fecha o menu no celular
            document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { fecharMenu(); fecharPainelMes(); } });

            auth.onAuthStateChanged(function (user) {
                if (user) {
                    document.getElementById('telaLogin').classList.add('hidden-app');
                    document.getElementById('telaApp').classList.remove('hidden-app');
                    document.getElementById('emailLogado').textContent = user.email || '';
                    document.getElementById('emailAjustes').textContent = 'Conectado como ' + (user.email || '');
                    iniciarEscutas();
                } else {
                    pararEscutas();
                    fecharMenu();
                    fecharPainelMes();
                    document.getElementById('telaApp').classList.add('hidden-app');
                    document.getElementById('toast').classList.add('hidden-app');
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
            if (auth.currentUser) { escutarHoje(); escutarDia(); }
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
        }

        function pararEscutas() {
            Object.keys(unsubs).forEach(cancelar);
            vendasMes = []; saidasMes = [];
            vendasHoje = []; saidasHoje = [];
            vendasDia = []; saidasDia = [];
            produtos = [];
            fiados = [];
            pedidos = [];
        }

        function escutarPedidos() {
            cancelar('pedidos');
            unsubs.pedidos = db.collection('pedidos').onSnapshot(function (snap) {
                errosMostrados.delete('pedidos');
                pedidos = snap.docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); });
                renderPedidos();
            }, tratarErro('pedidos'));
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
        function renderPedidos() {
            var alvo = document.getElementById('listaPedidos');
            if (!alvo) return;
            var ordem = { pendente: 0, pronto: 1, entregue: 2, cancelado: 3 };
            var lista = pedidos.slice().sort(function (a, b) {
                var oa = ordem[a.status] == null ? 9 : ordem[a.status];
                var ob = ordem[b.status] == null ? 9 : ordem[b.status];
                if (oa !== ob) return oa - ob;
                var ea = a.entrega || '9999', eb = b.entrega || '9999';
                if (ea !== eb) return ea < eb ? -1 : 1;
                return new Date(b.data) - new Date(a.data);
            });
            var termoBuscaP = buscaPedidosTxt.trim().toLowerCase();
            if (termoBuscaP) { lista = lista.filter(function (p) { return contemBusca((p.cliente || '') + ' ' + (p.obs || ''), termoBuscaP); }); }
            var abertos = pedidos.filter(function (p) { return p.status === 'pendente' || p.status === 'pronto'; });
            document.getElementById('resumoPedidos').textContent = abertos.length + ' aberto(s) · ' + formatarReais(somaCent(abertos));
            if (lista.length === 0) {
                alvo.innerHTML = '<div class="py-8 text-center text-subtle text-xs italic">' + (termoBuscaP ? 'Nenhum pedido encontrado para essa busca.' : 'Nenhum pedido registado.') + '</div>';
                return;
            }
            alvo.innerHTML = lista.map(function (p) {
                var botoes = '';
                if (p.status === 'pendente') botoes += '<button type="button" data-id="' + escapeHtml(p.id) + '" class="btn-pedido-pronto no-print accent-bg text-white text-xs font-bold px-3 py-1.5 rounded-lg">Pronto</button>';
                if (p.status === 'pronto') botoes += '<button type="button" data-id="' + escapeHtml(p.id) + '" class="btn-pedido-entregue no-print accent-bg text-white text-xs font-bold px-3 py-1.5 rounded-lg">Entregue</button>';
                if (p.status === 'pendente' || p.status === 'pronto') {
                    botoes += '<button type="button" data-id="' + escapeHtml(p.id) + '" class="btn-pedido-edit no-print text-subtle hover:text-blue-600 p-2" title="Editar" aria-label="Editar"><i class="fa-solid fa-pen"></i></button>';
                    botoes += '<button type="button" data-id="' + escapeHtml(p.id) + '" class="btn-pedido-cancelar no-print text-subtle hover:text-amber-600 text-xs font-bold px-2 py-1.5" title="Cancelar pedido">Cancelar</button>';
                }
                botoes += '<button type="button" data-id="' + escapeHtml(p.id) + '" class="btn-pedido-del no-print text-subtle hover:text-red-500 p-2" title="Excluir pedido" aria-label="Excluir"><i class="fa-solid fa-trash-can"></i></button>';
                return '<div class="flex items-center gap-3 py-3 border-b border-subtle">' +
                    '<div class="min-w-0 flex-1">' +
                    '<div class="font-semibold text-sm break-words">' + escapeHtml(p.cliente) + ' — ' + escapeHtml(p.obs) + '</div>' +
                    '<div class="text-[11px] text-subtle font-mono mt-0.5">' + nomeStatusPedido(p.status) + ' · Entrega: ' + escapeHtml(formatarEntrega(p.entrega)) + ' · ' + escapeHtml(nomePagamento(p.pagamento)) + ' · ' + dataCSV(p.data) + '</div>' +
                    '</div>' +
                    '<div class="font-mono font-bold text-sm whitespace-nowrap">' + formatarReais(toCentavos(p.valor)) + '</div>' +
                    '<div class="flex items-center gap-1 shrink-0">' + botoes + '</div>' +
                    '</div>';
            }).join('');
        }
        function registrarPedido(event) {
            event.preventDefault();
            const cliente = document.getElementById('pedidoCliente').value.trim();
            const obs = document.getElementById('pedidoObs').value.trim();
            const valor = parseValor(document.getElementById('pedidoValor').value);
            const entrega = document.getElementById('pedidoEntrega').value || '';
            const pagamento = document.getElementById('pedidoPagamento').value;
            if (!cliente || !obs || !isFinite(valor) || valor <= 0) {
                alert('Informe o cliente, a descrição e um valor válido (ex: 12,50).');
                return;
            }
            if (editandoPedidoId) {
                db.collection('pedidos').doc(editandoPedidoId).update({
                    cliente: cliente, obs: obs, valor: Math.round(valor * 100) / 100, entrega: entrega, pagamento: pagamento
                }).catch(function (err) { alert('Erro ao editar o pedido: ' + err.message); });
                editandoPedidoId = null;
            } else {
                db.collection('pedidos').add({
                    cliente: cliente, obs: obs, valor: Math.round(valor * 100) / 100,
                    entrega: entrega, pagamento: pagamento, status: 'pendente', vendaId: '',
                    data: new Date().toISOString(),
                    autor: (auth.currentUser && auth.currentUser.email) || ''
                }).catch(function (err) { alert('Erro ao guardar o pedido: ' + err.message); });
            }
            document.getElementById('pedidoCliente').value = '';
            document.getElementById('pedidoObs').value = '';
            document.getElementById('pedidoValor').value = '';
            document.getElementById('pedidoEntrega').value = '';
            document.getElementById('btnSalvarPedido').innerHTML = '<span>Adicionar Pedido</span>';
            document.getElementById('pedidoCliente').focus();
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
            document.getElementById('btnSalvarPedido').innerHTML = '<span>Salvar edição</span>';
            document.getElementById('pedidoForm').scrollIntoView({ behavior: 'smooth' });
            document.getElementById('pedidoCliente').focus();
        }
        function entregarPedido(id) {
            var p = pedidos.find(function (x) { return x.id === id; });
            if (!p || p.status === 'entregue') return;
            if (!confirm('Entregar o pedido de ' + p.cliente + ' e registrar a venda de ' + formatarReais(toCentavos(p.valor)) + ' como ' + nomePagamento(p.pagamento) + '?')) return;
            db.collection('vendas').add({
                valor: Math.round(Number(p.valor) * 100) / 100,
                obs: p.obs,
                pagamento: p.pagamento || 'pix',
                cliente: p.pagamento === 'fiado' ? p.cliente : '',
                quitado: false,
                data: new Date().toISOString(),
                autor: (auth.currentUser && auth.currentUser.email) || ''
            }).then(function (ref) {
                return db.collection('pedidos').doc(id).update({ status: 'entregue', vendaId: ref.id });
            }).catch(function (err) { alert('Erro ao entregar o pedido: ' + err.message); });
        }
        function avancarPedido(id, novoStatus) {
            var p = pedidos.find(function (x) { return x.id === id; });
            if (!p) return;
            if (novoStatus === 'entregue') { entregarPedido(id); return; }
            db.collection('pedidos').doc(id).update({ status: novoStatus })
                .catch(function (err) { alert('Erro ao atualizar o pedido: ' + err.message); });
        }
        function excluirPedido(id) {
            var p = pedidos.find(function (x) { return x.id === id; });
            if (!p) return;
            if (!confirm('Excluir o pedido de ' + p.cliente + ' (' + p.obs + ')?' + (p.status === 'entregue' ? ' A venda já registrada NÃO será apagada.' : ''))) return;
            db.collection('pedidos').doc(id).delete()
                .catch(function (err) { alert('Erro ao excluir o pedido: ' + err.message); });
        }

        function escutarFiados() {
            cancelar('fiados');
            unsubs.fiados = db.collection('vendas').where('pagamento', '==', 'fiado').onSnapshot(function (snap) {
                errosMostrados.delete('vendas');
                fiados = snap.docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); })
                    .filter(function (v) { return !v.quitado; });
                renderFiados();
            }, tratarErro('vendas'));
        }
        function renderFiados() {
            var alvo = document.getElementById('listaFiados');
            if (!alvo) return;
            var total = somaCent(fiados);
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
                return somaCent(porCliente[b]) - somaCent(porCliente[a]);
            });
            var termoBuscaF = buscaFiadosTxt.trim().toLowerCase();
            if (termoBuscaF) { nomes = nomes.filter(function (n) { return n.toLowerCase().indexOf(termoBuscaF) !== -1; }); }
            if (nomes.length === 0) { alvo.innerHTML = '<div class="py-8 text-center text-subtle text-xs italic">Nenhum fiado encontrado para essa busca.</div>'; return; }
            alvo.innerHTML = nomes.map(function (nome) {
                var lista = porCliente[nome].slice().sort(function (a, b) { return new Date(b.data) - new Date(a.data); });
                var itens = lista.map(function (v) {
                    return '<div class="flex items-center gap-3 py-3 border-b border-subtle">' +
                        '<div class="min-w-0 flex-1">' +
                        '<div class="font-semibold text-sm break-words">' + escapeHtml(v.obs) + '</div>' +
                        '<div class="text-[11px] text-subtle font-mono mt-0.5">' + dataCSV(v.data) + '</div>' +
                        '</div>' +
                        '<div class="font-mono font-bold text-sm whitespace-nowrap">' + formatarReais(toCentavos(v.valor)) + '</div>' +
                        '<button type="button" data-id="' + escapeHtml(v.id) + '" class="btn-fiado-pago no-print accent-bg text-white text-xs font-bold px-3 py-1.5 rounded-lg" title="Marcar como pago">Pago</button>' +
                        '</div>';
                }).join('');
                return '<div class="py-2"><div class="flex justify-between items-baseline gap-2"><span class="font-bold text-sm">' + escapeHtml(nome) + '</span><span class="font-mono font-bold text-sm">' + formatarReais(somaCent(lista)) + ' · ' + lista.length + ' venda(s)</span></div>' + itens + '</div>';
            }).join('');
        }
        function marcarFiadoPago(id) {
            var v = fiados.find(function (x) { return x.id === id; });
            if (!v) return;
            var nome = String(v.cliente || '').trim() || 'Sem cliente';
            if (!confirm('Confirmar que ' + nome + ' pagou ' + formatarReais(toCentavos(v.valor)) + ' (' + v.obs + ')? A venda continua no mês original, só sai da lista de fiados.')) return;
            db.collection('vendas').doc(id).update({ quitado: true })
                .catch(function (err) { alert('Erro ao dar baixa: ' + err.message); });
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
            unsubs.vMes = escutar('vendas', inicio, fim, function (l) { vendasMes = l; renderMes(); });
            unsubs.sMes = escutar('saidas', inicio, fim, function (l) { saidasMes = l; renderMes(); });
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
            const dataISO = inputParaData(document.getElementById('dataInput').value);
            const originalVenda = editandoVendaId ? vendasMes.find(function (x) { return x.id === editandoVendaId; }) : null;
            if (editandoVendaId) {
                db.collection('vendas').doc(editandoVendaId).update({
                    valor: Math.round(valor * 100) / 100,
                    obs: obs,
                    pagamento: pagamentoSelecionado,
                    cliente: pagamentoSelecionado === 'fiado' ? cliente : '',
                    quitado: pagamentoSelecionado === 'fiado' ? (originalVenda && originalVenda.quitado ? true : false) : false,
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

        function venderRapido(id) {
            const p = produtos.find(function (x) { return x.id === id; });
            if (!p) return;
            const q = qtd;
            const centavos = toCentavos(p.preco) * q;
            const obs = q > 1 ? (q + 'x ' + p.nome) : p.nome;
            const ref = db.collection('vendas').doc();

            ref.set({
                valor: centavos / 100,
                obs: obs,
                pagamento: pagamentoSelecionado,
                cliente: '',
                quitado: false,
                data: new Date().toISOString(),
                autor: (auth.currentUser && auth.currentUser.email) || ''
            }).catch(function (err) {
                alert('Erro ao guardar na nuvem: ' + err.message);
            });

            mostrarToast('✓ ' + obs + ' · ' + formatarReais(centavos) + ' · ' + nomePagamento(pagamentoSelecionado), function () {
                ref.delete().catch(function (err) { alert('Erro ao desfazer: ' + err.message); });
            });

            qtd = 1;
            document.getElementById('qtdValor').textContent = '1x';
        }

        // ---------- PRODUTOS RÁPIDOS ----------
        function alternarPainelProdutos() {
            document.getElementById('painelProdutos').classList.toggle('hidden-app');
        }

        function adicionarProduto(event) {
            event.preventDefault();
            const nome = document.getElementById('prodNome').value.trim();
            const preco = parseValor(document.getElementById('prodPreco').value);
            if (!nome || !isFinite(preco) || preco <= 0) {
                alert('Informe o nome e um preço válido (ex: 0,80).');
                return;
            }
            db.collection('produtos').add({
                nome: nome,
                preco: Math.round(preco * 100) / 100,
                criado: new Date().toISOString()
            }).catch(function (err) { alert('Erro ao guardar o produto: ' + err.message); });
            document.getElementById('prodNome').value = '';
            document.getElementById('prodPreco').value = '';
            document.getElementById('prodNome').focus();
        }

        function adicionarSugestoes() {
            const batch = db.batch();
            [['Impressão', 3], ['Xerox', 0.8], ['Impressão + plastificação', 5]].forEach(function (s) {
                batch.set(db.collection('produtos').doc(), { nome: s[0], preco: s[1], criado: new Date().toISOString() });
            });
            batch.commit().catch(function (err) { alert('Erro ao adicionar sugestões: ' + err.message); });
        }

        function editarProduto(id) {
            const p = produtos.find(function (x) { return x.id === id; });
            if (!p) return;
            const nome = prompt('Nome do produto:', p.nome);
            if (nome === null) return;
            const txt = prompt('Preço (R$):', Number(p.preco).toFixed(2).replace('.', ','));
            if (txt === null) return;
            const preco = parseValor(txt);
            if (!nome.trim() || !isFinite(preco) || preco <= 0) {
                alert('Nome ou preço inválido.');
                return;
            }
            db.collection('produtos').doc(id).update({ nome: nome.trim(), preco: Math.round(preco * 100) / 100 })
                .catch(function (err) { alert('Erro ao editar: ' + err.message); });
        }

        function excluirProduto(id) {
            const p = produtos.find(function (x) { return x.id === id; });
            if (!p) return;
            if (confirm('Remover o produto "' + p.nome + '" dos botões rápidos? (As vendas já registadas não mudam.)')) {
                db.collection('produtos').doc(id).delete().catch(function (err) { alert('Erro ao remover: ' + err.message); });
            }
        }

        function renderProdutos() {
            const grade = document.getElementById('gradeProdutos');
            const vazio = produtos.length === 0;
            document.getElementById('semProdutos').classList.toggle('hidden-app', !vazio);

            grade.innerHTML = produtos.map(function (p) {
                return '<button type="button" data-id="' + escapeHtml(p.id) + '" class="btn-prod input-bg border rounded-xl px-3 py-3 text-left active:scale-95 transition-transform">' +
                    '<div class="text-sm font-bold leading-tight">' + escapeHtml(p.nome) + '</div>' +
                    '<div class="text-xs font-mono font-bold accent-text mt-0.5">' + formatarReais(toCentavos(p.preco)) + '</div>' +
                    '</button>';
            }).join('');

            document.getElementById('listaProdutos').innerHTML = produtos.map(function (p) {
                return '<div class="flex items-center justify-between gap-2 py-1.5 border-b border-subtle text-sm">' +
                    '<span class="font-semibold truncate">' + escapeHtml(p.nome) + '</span>' +
                    '<span class="flex items-center gap-3 shrink-0">' +
                    '<span class="font-mono text-xs text-subtle">' + formatarReais(toCentavos(p.preco)) + '</span>' +
                    '<button type="button" data-id="' + escapeHtml(p.id) + '" class="btn-prod-edit text-subtle p-1" title="Editar"><i class="fa-solid fa-pen"></i></button>' +
                    '<button type="button" data-id="' + escapeHtml(p.id) + '" class="btn-prod-del text-subtle hover:text-red-500 p-1" title="Remover"><i class="fa-solid fa-trash-can"></i></button>' +
                    '</span></div>';
            }).join('');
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
            if (confirm('Tem certeza que deseja apagar esta ' + rotulo + '?')) {
                db.collection(colecao).doc(id).delete().catch(function (err) {
                    alert('Erro ao apagar: ' + err.message);
                });
            }
        }

        // ---------- RENDERIZAÇÃO ----------
        function renderResumoHoje() {
            const ent = somaCent(vendasHoje);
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
        function baixarBackupCompleto(btn) {
            if (btn) { btn.disabled = true; btn.textContent = 'A preparar backup...'; }
            var colecoes = ['vendas', 'saidas', 'produtos', 'pedidos'];
            var promessas = colecoes.map(function (c) { return db.collection(c).get(); });
            Promise.all(promessas).then(function (snaps) {
                var dados = { app: 'Gráfica e Papelaria Elias & Tati', exportadoEm: new Date().toISOString() };
                snaps.forEach(function (snap, i) {
                    dados[colecoes[i]] = [];
                    snap.forEach(function (doc) { var d = doc.data(); d.id = doc.id; dados[colecoes[i]].push(d); });
                });
                var blob = new Blob([JSON.stringify(dados, null, 2)], { type: 'application/json;charset=utf-8' });
                var a = document.createElement('a');
                a.href = URL.createObjectURL(blob);
                var hoje = new Date();
                a.download = 'backup-grafica-' + hoje.getFullYear() + '-' + pad(hoje.getMonth() + 1) + '-' + pad(hoje.getDate()) + '.json';
                document.body.appendChild(a);
                a.click();
                document.body.removeChild(a);
                setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
                alert('Backup completo baixado: ' + dados.vendas.length + ' venda(s), ' + dados.saidas.length + ' saída(s), ' + dados.produtos.length + ' produto(s), ' + dados.pedidos.length + ' pedido(s). Guarde o arquivo num lugar seguro.');
            }).catch(function (err) {
                alert('Erro ao baixar o backup: ' + err.message);
            }).finally(function () {
                if (btn) { btn.disabled = false; btn.innerHTML = '<i class="fa-solid fa-cloud-arrow-down"></i> Baixar backup completo (JSON)'; }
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
            var ent = somaCent(vendasMes);
            var sai = somaCent(saidasMes);
            var lucro = metadeCentavos(ent);
            var reposicao = ent - lucro;
            var saldo = ent - sai;

            document.getElementById('painelMesTitulo').textContent = 'Planilha de ' + nomeMesPainel(mes).toLowerCase();
            document.getElementById('painelMesSubtitulo').textContent = vendasMes.length + ' venda(s) · ' + saidasMes.length + ' saída(s) · lucro e reposição são metade das vendas';
            document.getElementById('painelMesResumo').innerHTML =
                metricaPainel('Entradas', ent, 'Total vendido no mês') +
                metricaPainel('Caixa de reposição', reposicao, '50% das vendas', '#4A74A7') +
                metricaPainel('Lucro', lucro, '50% das vendas', '#C724B1') +
                metricaPainel('Saídas', sai, 'Total de saídas', '#dc2626') +
                metricaPainel('Saldo do mês', saldo, 'Entradas − saídas', saldo < 0 ? '#dc2626' : '#16a34a');

            var todos = [];
            vendasMes.forEach(function (v) { todos.push({ tipo: 'Venda', data: v.data, obs: v.obs, cliente: v.cliente || '', detalhe: nomePagamento(v.pagamento), forma: '', valor: toCentavos(v.valor) }); });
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
                linhaTotal('Caixa de reposição (50% das vendas)', reposicao, '#4A74A7') +
                linhaTotal('Lucro do mês (50% das vendas)', lucro, '#C724B1') +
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
            function somarSnapshot(snap, campo) {
                snap.forEach(function (doc) {
                    var dados = doc.data();
                    var data = new Date(dados.data);
                    if (isNaN(data)) return;
                    var chave = data.getFullYear() + '-' + pad(data.getMonth() + 1);
                    if (porMes[chave]) porMes[chave][campo] += toCentavos(dados.valor);
                });
            }
            Promise.all([
                db.collection('vendas').where('data', '>=', inicioData.toISOString()).where('data', '<', fimData.toISOString()).get(),
                db.collection('saidas').where('data', '>=', inicioData.toISOString()).where('data', '<', fimData.toISOString()).get()
            ]).then(function (snaps) {
                somarSnapshot(snaps[0], 'entradas');
                somarSnapshot(snaps[1], 'saidas');
                meses.forEach(function (m) { m.lucro = metadeCentavos(m.entradas); });
                if (!painel.classList.contains('hidden-app') && mesSelecionado() === mes) renderPainelMes(mes, meses, '');
            }).catch(function (err) {
                if (!painel.classList.contains('hidden-app') && mesSelecionado() === mes) renderPainelMes(mes, null, err.message || 'Tente novamente.');
            });
        }

        function renderMes() {
            const ent = somaCent(vendasMes);
            const sai = somaCent(saidasMes);
            document.getElementById('mesEnt').textContent = formatarReais(ent);
            document.getElementById('mesSai').textContent = formatarReais(sai);
            corSaldo('mesLuc', metadeCentavos(ent));

            const porPag = {};
            vendasMes.forEach(function (v) {
                const k = v.pagamento || 'outro';
                porPag[k] = (porPag[k] || 0) + toCentavos(v.valor);
            });
            const chaves = Object.keys(porPag);
            document.getElementById('resumoPagamento').innerHTML = chaves.length === 0
                ? '<span class="text-subtle font-medium">Nenhuma entrada neste mês.</span>'
                : chaves.map(function (k) {
                    const nome = k === 'outro' ? 'Sem forma' : nomePagamento(k);
                    return '<span class="input-bg border rounded-lg px-2.5 py-1">' + escapeHtml(nome) + ': <span class="font-mono">' + formatarReais(porPag[k]) + '</span></span>';
                }).join('');

            renderEntradas();
            renderSaidas();
        }

        // Histórico em lista (cabe no celular, sem rolagem lateral)
        function itemLista(cls, titulo, detalhe, valorHtml, id, editCls) {
            var btnEditar = editCls ? '<button type="button" data-id="' + escapeHtml(id) + '" class="' + editCls + ' no-print text-subtle hover:text-blue-600 p-2" title="Editar" aria-label="Editar"><i class="fa-solid fa-pen"></i></button>' : '';
            return '<div class="flex items-center gap-3 py-3 border-b border-subtle">' +
                '<div class="min-w-0 flex-1">' +
                    '<div class="font-semibold text-sm break-words">' + titulo + '</div>' +
                    '<div class="text-[11px] text-subtle font-mono mt-0.5">' + detalhe + '</div>' +
                '</div>' +
                '<div class="font-mono font-bold text-sm whitespace-nowrap">' + valorHtml + '</div>' +
                btnEditar +
                '<button type="button" data-id="' + escapeHtml(id) + '" class="' + cls + ' no-print text-subtle hover:text-red-500 p-2 -mr-2" title="Excluir" aria-label="Excluir"><i class="fa-solid fa-trash-can"></i></button>' +
                '</div>';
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
                return itemLista('btn-excluir',
                    escapeHtml(v.obs),
                    formatarDataHora(v.data) + ' · ' + escapeHtml(nomePagamento(v.pagamento)),
                    '<span class="accent-text">' + formatarReais(toCentavos(v.valor)) + '</span>',
                    v.id, 'btn-editar-venda');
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
                const k = Object.prototype.hasOwnProperty.call(porPag, x.pagamento) ? x.pagamento : 'outro';
                if (k === 'fiado' && x.quitado) return;
                porPag[k] += toCentavos(x.valor);
            });
            const totalEnt = somaCent(v);

            let saiDin = 0, saiOutro = 0;
            s.forEach(function (x) {
                if (x.forma === 'dinheiro') saiDin += toCentavos(x.valor); else saiOutro += toCentavos(x.valor);
            });
            const totalSai = saiDin + saiOutro;
            const resultado = totalEnt - totalSai;

            let html = '<div class="text-xs font-bold uppercase tracking-wider text-subtle mb-1">Entradas por forma de pagamento</div>';
            FORMAS_PAGAMENTO.forEach(function (f) {
                html += linhaCaixa(f.nome + (f.id === 'fiado' ? ' (a receber)' : ''), formatarReais(porPag[f.id]));
            });
            if (porPag.outro > 0) html += linhaCaixa('Sem forma informada', formatarReais(porPag.outro));
            html += linhaCaixa('Total de vendas', formatarReais(totalEnt), { forte: true });
            if (porPag.fiado > 0) {
                html += '<p class="text-xs text-subtle py-1">Inclui ' + formatarReais(porPag.fiado) + ' em fiado ainda não recebido.</p>';
            }
            html += '<div class="text-xs font-bold uppercase tracking-wider text-subtle mt-4 mb-1">Saídas</div>';
            html += linhaCaixa('Pagas em dinheiro do caixa', '- ' + formatarReais(saiDin), { cor: '#dc2626' });
            html += linhaCaixa('Pagas por Pix / Cartão / Conta', '- ' + formatarReais(saiOutro), { cor: '#dc2626' });
            html += linhaCaixa('Total de saídas', '- ' + formatarReais(totalSai), { forte: true, cor: '#dc2626' });
            html += '<div class="mt-4">' + linhaCaixa('Resultado do dia (vendas − saídas)', formatarReais(resultado), { forte: true, cor: resultado < 0 ? '#dc2626' : '#16a34a' }) + '</div>';

            document.getElementById('caixaResumo').innerHTML = html;
            caixaCalc = { dinheiroEnt: porPag.dinheiro, saiDin: saiDin };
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

        // ---------- CLIQUES (botões criados dinamicamente) ----------
        document.addEventListener('click', function (e) {
            let b = e.target.closest('.btn-pedido-pronto');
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
            b = e.target.closest('.btn-editar-venda');
            if (b) { iniciarEdicaoVenda(b.dataset.id); return; }
            b = e.target.closest('.btn-editar-saida');
            if (b) { iniciarEdicaoSaida(b.dataset.id); return; }
            b = e.target.closest('.btn-excluir');
            if (b) { removerDoc('vendas', b.dataset.id); return; }
            b = e.target.closest('.btn-excluir-saida');
            if (b) { removerDoc('saidas', b.dataset.id); return; }
            b = e.target.closest('.btn-prod');
            if (b) { venderRapido(b.dataset.id); return; }
            b = e.target.closest('.btn-prod-edit');
            if (b) { editarProduto(b.dataset.id); return; }
            b = e.target.closest('.btn-prod-del');
            if (b) { excluirProduto(b.dataset.id); return; }
        });

        // ---------- TEMAS ----------
        function alterarFundo(cor) {
            document.body.classList.remove('theme-bg-branco', 'theme-bg-preto', 'theme-bg-marinho');
            document.body.classList.add('theme-bg-' + cor);
            try { localStorage.setItem('grafica_theme_bg', cor); } catch (e) {}
        }

        function alterarDetalhes(cor) {
            document.body.classList.remove('theme-accent-azul', 'theme-accent-rosa', 'theme-accent-amarelo', 'theme-accent-vinho', 'theme-accent-branco');
            document.body.classList.add('theme-accent-' + cor);
            try { localStorage.setItem('grafica_theme_accent', cor); } catch (e) {}
        }
