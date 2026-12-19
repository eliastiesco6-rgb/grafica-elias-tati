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
        // Passo 61: mesmos dados/cálculos do painel, reaproveitados na impressão.
        function dadosPlanilhaMes(mes) {
            var entradas = entradasRecebidasMes(mes);
            var ent = entradas.reduce(function (acc, e) { return acc + e.valorCent; }, 0);
            var sai = somaCent(saidasMes);
            var lucro = metadeCentavos(ent);
            var reposicao = ent - lucro;
            var saldo = ent - sai;
            var todos = [];
            entradas.forEach(function (e) { todos.push({ tipo: e.tipo, data: e.data, obs: e.obs, cliente: e.cliente || '', detalhe: e.detalhe, forma: e.forma || '', valor: e.valorCent }); });
            saidasMes.forEach(function (saida) { todos.push({ tipo: 'Saída', data: saida.data, obs: saida.obs, cliente: '', detalhe: nomeCategoria(saida.categoria), forma: saida.forma === 'dinheiro' ? 'Dinheiro do caixa' : 'Pix / Cartão / Conta', valor: -toCentavos(saida.valor) }); });
            todos.sort(function (a, b) { return new Date(a.data) - new Date(b.data); });
            return { mes: mes, entradas: entradas, ent: ent, sai: sai, lucro: lucro,
                reposicao: reposicao, saldo: saldo, todos: todos };
        }
        function renderPainelMes(mes, comparacao, erroGrafico) {
            var dados = dadosPlanilhaMes(mes);
            var entradas = dados.entradas;
            var ent = dados.ent;
            var sai = dados.sai;
            var lucro = dados.lucro;
            var reposicao = dados.reposicao;
            var saldo = dados.saldo;

            document.getElementById('painelMesTitulo').textContent = 'Planilha de ' + nomeMesPainel(mes).toLowerCase();
            document.getElementById('painelMesSubtitulo').textContent = entradas.length + ' entrada(s) recebida(s) · ' + saidasMes.length + ' saída(s) · fiado só entra quando a parcela é paga';
            document.getElementById('painelMesResumo').innerHTML =
                metricaPainel('Entradas', ent, 'Total recebido no mês') +
                metricaPainel('Caixa de reposição', reposicao, '50% do recebido', '#4A74A7') +
                metricaPainel('Lucro', lucro, '50% do recebido', '#C724B1') +
                metricaPainel('Saídas', sai, 'Total de saídas', '#dc2626') +
                metricaPainel('Saldo do mês', saldo, 'Entradas − saídas', saldo < 0 ? '#dc2626' : '#16a34a');

            var todos = dados.todos;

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
        // Passo 61: impressão da planilha do mês (A4 paisagem, sem gráfico).
        function htmlImpressaoPlanilhaMes(mes, emitidoEm) {
            var dados = dadosPlanilhaMes(mes);
            var emissao = emitidoEm && typeof emitidoEm.getDate === 'function' && !isNaN(emitidoEm) ? emitidoEm : new Date();
            var emissaoTexto = pad(emissao.getDate()) + '/' + pad(emissao.getMonth() + 1) + '/' + emissao.getFullYear() +
                ' às ' + pad(emissao.getHours()) + ':' + pad(emissao.getMinutes());
            function resumo(rotulo, valor, detalhe, cor) {
                return '<div class="resumo-item"><div class="resumo-rotulo">' + escapeHtml(rotulo) + '</div>' +
                    '<div class="resumo-valor"' + (cor ? ' style="color:' + cor + '"' : '') + '>' + formatarReais(valor) + '</div>' +
                    '<div class="resumo-detalhe">' + escapeHtml(detalhe) + '</div></div>';
            }
            var linhas = dados.todos.length === 0
                ? '<tr><td colspan="7" class="vazio">Nenhum lançamento neste mês.</td></tr>'
                : dados.todos.map(function (r) {
                    return '<tr>' +
                        '<td class="data">' + escapeHtml(dataCSV(r.data)) + '</td>' +
                        '<td class="tipo">' + escapeHtml(r.tipo) + '</td>' +
                        '<td>' + escapeHtml(r.obs || '') + '</td>' +
                        '<td>' + escapeHtml(r.cliente || '—') + '</td>' +
                        '<td>' + escapeHtml(r.detalhe || '—') + '</td>' +
                        '<td>' + escapeHtml(r.forma || '—') + '</td>' +
                        '<td class="valor" style="color:' + (r.valor < 0 ? '#b91c1c' : '#15803d') + '">' + formatarReais(r.valor) + '</td>' +
                        '</tr>';
                }).join('');
            function total(rotulo, valor, cor) {
                return '<tr><td>' + escapeHtml(rotulo) + '</td>' +
                    '<td class="valor"' + (cor ? ' style="color:' + cor + '"' : '') + '>' + formatarReais(valor) + '</td></tr>';
            }
            return '<header class="cabecalho"><div><h1>Gráfica e Papelaria Elias &amp; Tati</h1>' +
                '<div class="titulo-planilha">Planilha de ' + escapeHtml(nomeMesPainel(mes).toLowerCase()) + '</div>' +
                '<div class="muted">' + dados.entradas.length + ' entrada(s) recebida(s) · ' + saidasMes.length +
                ' saída(s) · fiado só entra quando a parcela é paga</div></div>' +
                '<div class="emissao">Emitido em<br><strong>' + escapeHtml(emissaoTexto) + '</strong></div></header>' +
                '<section class="resumo">' +
                resumo('Entradas', dados.ent, 'Total recebido no mês', '#15803d') +
                resumo('Caixa de reposição', dados.reposicao, '50% do recebido', '#4A74A7') +
                resumo('Lucro', dados.lucro, '50% do recebido', '#C724B1') +
                resumo('Saídas', dados.sai, 'Total de saídas', '#b91c1c') +
                resumo('Saldo do mês', dados.saldo, 'Entradas − saídas', dados.saldo < 0 ? '#b91c1c' : '#15803d') +
                '</section>' +
                '<table class="planilha"><thead><tr><th>Data</th><th>Tipo</th><th>Descrição</th><th>Cliente</th>' +
                '<th>Pagamento / Categoria</th><th>Forma</th><th class="valor">Valor (R$)</th></tr></thead>' +
                '<tbody>' + linhas + '</tbody></table>' +
                '<table class="totais"><tbody>' +
                total('Total de entradas', dados.ent, '#15803d') +
                total('Total de saídas', -dados.sai, '#b91c1c') +
                total('Caixa de reposição (50% do recebido)', dados.reposicao, '#4A74A7') +
                total('Lucro do mês (50% do recebido)', dados.lucro, '#C724B1') +
                total('Saldo do mês (entradas − saídas)', dados.saldo, dados.saldo < 0 ? '#b91c1c' : '#15803d') +
                '</tbody></table>' +
                '<p class="rodape">Regra do lucro: metade do valor recebido é lucro e a outra metade vai para o caixa de reposição. ' +
                'Fiado só entra nesta planilha no mês em que cada parcela for paga.</p>';
        }
        function imprimirPlanilhaMes() {
            var mes = mesSelecionado() || (new Date().getFullYear() + '-' + pad(new Date().getMonth() + 1));
            abrirJanelaImpressao('Planilha de ' + nomeMesPainel(mes).toLowerCase() + ' — Gráfica e Papelaria Elias & Tati',
                htmlImpressaoPlanilhaMes(mes, new Date()),
                '@page{size:A4 landscape;margin:10mm}' +
                'body{margin:0;font-size:11px}' +
                '.cabecalho{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;border-bottom:2px solid #111827;padding-bottom:8px;margin-bottom:10px}' +
                '.cabecalho h1{font-size:18px;margin:0}.titulo-planilha{font-size:14px;font-weight:800;margin:2px 0}' +
                '.emissao{text-align:right;font-size:11px;color:#475569;white-space:nowrap}' +
                '.resumo{display:grid;grid-template-columns:repeat(5,1fr);gap:6px;margin-bottom:12px}' +
                '.resumo-item{border:1px solid #cbd5e1;border-radius:6px;padding:7px 9px}' +
                '.resumo-rotulo{font-size:9px;font-weight:800;text-transform:uppercase;letter-spacing:.04em;color:#64748b}' +
                '.resumo-valor{font-size:15px;font-weight:800;font-family:monospace;margin:2px 0}' +
                '.resumo-detalhe{font-size:9px;color:#64748b}' +
                'table.planilha{font-size:10.5px}table.planilha thead{display:table-header-group}' +
                'table.planilha th{background:#f1f5f9;border-bottom:2px solid #94a3b8;padding:5px 6px}' +
                'table.planilha td{border-bottom:1px solid #e2e8f0;padding:4px 6px;vertical-align:top}' +
                'table.planilha tr{break-inside:avoid;page-break-inside:avoid}' +
                'td.data{white-space:nowrap}td.tipo{font-weight:700;white-space:nowrap}' +
                'td.valor,th.valor{text-align:right;font-family:monospace;font-weight:700;white-space:nowrap}' +
                'td.vazio{text-align:center;font-style:italic;color:#64748b;padding:18px}' +
                'table.totais{width:46%;margin:12px 0 0 auto;font-size:11px}' +
                'table.totais td{border-bottom:1px solid #cbd5e1;padding:5px 6px;font-weight:700}' +
                'table.totais tr:last-child td{border-bottom:2px solid #111827;font-size:12px}' +
                '.rodape{font-size:9.5px;color:#64748b;margin-top:10px}');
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

            var paginaVendas = paginarLista('vendas', lista, mesSelecionado() + '|' + termoBusca);
            alvo.innerHTML = paginaVendas.itens.map(function (v) {
                var detalheFiado = v.pagamento === 'fiado'
                    ? ' · ' + escapeHtml(v.cliente || 'Sem cliente') +
                      (taxaFiadoRegistroCent(v) > 0 ? ' · inclui taxa do fiado de ' + formatarReais(taxaFiadoRegistroCent(v)) : '') +
                      ' · ' + parcelasPagasFiado(v) + '/' + parcelasTotalFiado(v) + ' parcela(s) paga(s)' + (saldoFiadoCent(v) > 0 ? ' · falta ' + formatarReais(saldoFiadoCent(v)) : ' · quitado')
                    : (v.cliente ? ' · Cliente: ' + escapeHtml(v.cliente) : '');
                var botoesRecibo = '<button type="button" data-id="' + escapeHtml(v.id) + '" class="btn-venda-recibo no-print input-bg border text-xs font-bold px-2.5 py-1.5 rounded-lg" title="Imprimir recibo"><i class="fa-solid fa-receipt"></i> Recibo</button>' +
                    linkWhatsAppRecibo(v.cliente, textoReciboVenda(v));
                return itemLista('btn-excluir',
                    escapeHtml(v.obs),
                    formatarDataHora(v.data) + ' · ' + escapeHtml(nomePagamento(v.pagamento)) + detalheFiado,
                    '<span class="accent-text">' + formatarReais(toCentavos(v.valor)) + '</span>',
                    v.id, 'btn-editar-venda', botoesRecibo);
            }).join('') + paginaVendas.rodape;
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

            var paginaSaidas = paginarLista('saidas', lista, mesSelecionado() + '|' + termoBuscaS);
            alvo.innerHTML = paginaSaidas.itens.map(function (s) {
                return itemLista('btn-excluir-saida',
                    escapeHtml(s.obs),
                    formatarDataHora(s.data) + ' · ' + escapeHtml(nomeCategoria(s.categoria)) + ' · ' + (s.forma === 'dinheiro' ? 'do caixa' : 'Pix/Cartão/Conta'),
                    '<span style="color:#dc2626">- ' + formatarReais(toCentavos(s.valor)) + '</span>',
                    s.id, 'btn-editar-saida');
            }).join('') + paginaSaidas.rodape;
        }

